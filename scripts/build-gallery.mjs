/**
 * Adds extra photos ("gallery") to every location in scripts/data/locations.json,
 * using real, freely licensed files from Wikimedia Commons.
 *
 * For each location it asks Commons for geotagged photos near the coordinates,
 * keeps only landscape JPEGs ≥ 1280 px wide with a free licence (CC BY, CC BY-SA,
 * CC0, public domain) and an identifiable author, prefers files whose title
 * mentions the place, and stores URL, source page, attribution and licence.
 *
 *   node scripts/build-gallery.mjs            # fill locations that have no gallery yet
 *   node scripts/build-gallery.mjs --force    # rebuild every gallery
 *   node scripts/build-gallery.mjs --only "Eiffel Tower|Oia, Santorini"
 */
import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("./data/locations.json", import.meta.url);
const EXTRA = 4; // + the main photo = 5 per place
const API = "https://commons.wikimedia.org/w/api.php";
const UA = "WhereAmI-dataset-builder/1.0 (open-source geography game; Wikimedia Commons API)";

const args = process.argv.slice(2);
const force = args.includes("--force");
const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split("|").map((s) => s.trim())) : null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** GET JSON from a Wikimedia endpoint, backing off on rate limits and transient errors. */
async function getJson(url) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
    const text = await res.text();
    if (res.status === 429 || res.status >= 500 || /too many requests/i.test(text.slice(0, 200))) {
      const retryAfter = Number(res.headers.get("retry-after")) || 0;
      await sleep(Math.max(retryAfter * 1000, 3000 * 2 ** attempt));
      continue;
    }
    if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}`);
    return JSON.parse(text);
  }
  throw new Error(`${new URL(url).host} kept rate-limiting`);
}

const commons = (params) => getJson(`${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`);

const stripHtml = (s = "") =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const FREE = /^(cc[ -]by(-sa)?[ -]\d(\.\d)?([ -][a-z]{2,})?|cc0( 1\.0)?|public domain|pd\b.*)$/i;
// Titles that are usually not "a photo of the place".
const JUNK =
  /\b(collage|montage|composite|map|plan|logo|diagram|chart|sign|signage|plaque|coat of arms|flag|ticket|menu|poster|screenshot|drawing|painting|engraving|postcard|stamp|selfie|portrait|interior of (a|the) (car|bus)|toilet|wc|receipt|document)\b/i;

const QUALITY_CATS = ["Category:Featured pictures on Wikimedia Commons", "Category:Quality images", "Category:Valued images"];
// Subjects that don't help anyone recognise the place.
const OFF_TOPIC =
  /\b(satellite|from space|iss\d*|astronaut|nasa|shadows?|bird|eagle|vulture|hawk|owl|insect|butterfly|moth|beetle|spider|lizard|snake|frog|flower|orchid|mushroom|fungus|lichen|moss|leaf|leaves|seed|food|dish|meal|cake|coffee|beer|wine|car|bus|truck|train interior|airplane|aircraft|helicopter|tent|hotel room|bedroom|bathroom|people|crowd|wedding|concert|protest|police|soldier|macro|close-?up|detail|train|locomotive|railway|jet|flies|flying|formation|squadron|navy|air force|hawkeye|hiroshige|hokusai|woodcut|painting|artwork|jackal|monkey|macaque|baboon|deer|peacock|llama|alpaca|dog|cat|horse|cow|goat|festival|postcard|engraving|lithograph|woodblock|ukiyo-?e|print|fresco|mural|icon|museum|exhibition|exhibit)\b/i;

// Reviewed by hand: files that passed the filters but don't help identify the place.
const EXCLUDE = new Set([]);

const words = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 3 && !["the", "national", "park", "city", "island", "lake", "mount", "with"].includes(w));

const PHOTO_PROPS = {
  prop: "imageinfo|categories",
  clcategories: QUALITY_CATS.join("|"),
  cllimit: "max",
  iiprop: "url|size|mime|sha1|extmetadata|commonmetadata",
  iiurlwidth: "1920",
  iiextmetadatafilter: "LicenseShortName|Artist|Credit|LicenseUrl|Restrictions|AttributionRequired",
};

async function pagesFor(generatorParams) {
  const data = await commons({ action: "query", ...generatorParams, ...PHOTO_PROPS });
  return (data.query?.pages ?? []).sort((x, y) => (x.index ?? 0) - (y.index ?? 0));
}

// English Wikipedia article for dataset names that aren't an article title themselves.
const ARTICLE = {
  "Toronto Skyline & CN Tower": "CN Tower",
  "Christ the Redeemer": "Christ the Redeemer (statue)",
  "Oia, Santorini": "Oia, Greece",
};

/** Wikidata item + Commons category of the place, via its English Wikipedia article. */
async function placeIds(loc) {
  const titles = [ARTICLE[loc.name], loc.name, loc.name.replace(/\s*\(.*\)\s*/, " ").trim(), loc.name.split(",")[0]];
  for (const title of [...new Set(titles.filter(Boolean))]) {
    const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", titles: title, redirects: "1", prop: "pageprops", ppprop: "wikibase_item" })}`;
    const qid = (await getJson(url)).query?.pages?.[0]?.pageprops?.wikibase_item;
    if (!qid) continue;
    const wd = await getJson(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`);
    const category = wd.entities?.[qid]?.claims?.P373?.[0]?.mainsnak?.datavalue?.value ?? null;
    return { qid, category };
  }
  return { qid: null, category: null };
}

let minAspect = 1.2; // width / height; relaxed for tall subjects when too few landscape photos exist

function toPhoto(page) {
  const ii = page.imageinfo?.[0];
  if (!ii || ii.mime !== "image/jpeg") return null;
  if (ii.width < 1280 || ii.height < 720 || ii.width < ii.height * minAspect || ii.width > ii.height * 2.6) return null;
  const m = ii.extmetadata ?? {};
  const license = stripHtml(m.LicenseShortName?.value);
  if (!FREE.test(license)) return null;
  if (stripHtml(m.Restrictions?.value)) return null; // personality rights, trademarks, …
  const author = stripHtml(m.Artist?.value).slice(0, 200);
  if (!author || /unknown|not provided/i.test(author)) return null;
  const title = page.title.replace(/^File:/, "");
  if (JUNK.test(title) || OFF_TOPIC.test(title) || EXCLUDE.has(title)) return null;
  // Real photographs only: camera EXIF present (drops scans of prints, paintings and postcards)
  // and, when recorded, taken in 2000 or later (drops faded historical photos).
  const exif = Object.fromEntries((ii.commonmetadata ?? []).map((e) => [e.name, e.value]));
  if (!exif.Make && !exif.Model) return null;
  const year = Number(String(exif.DateTimeOriginal ?? "").slice(0, 4));
  if (year && year < 2000) return null;
  const quality = (page.categories ?? []).length;
  const imageUrl = ii.width > 1920 && ii.thumburl ? ii.thumburl : ii.url;
  const licenseUrl = stripHtml(m.LicenseUrl?.value);
  return {
    title,
    quality,
    sha1: ii.sha1,
    imageUrl,
    imageSource: ii.descriptionurl,
    imageAttribution: `${author} — ${license}${licenseUrl ? ` (${licenseUrl})` : ""}, via Wikimedia Commons`.slice(0, 600),
    license: license.slice(0, 80),
  };
}

/** The exact URL the game will request must serve an image. */
async function loads(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, { method: "HEAD", headers: { "user-agent": UA } }).catch(() => null);
    if (res?.status === 429) {
      await sleep(3000 * 2 ** attempt);
      continue;
    }
    await sleep(300);
    return !!res?.ok && (res.headers.get("content-type") ?? "").startsWith("image/");
  }
  return false;
}

// "Genus species …" file names are almost always wildlife/plant photos.
const BINOMIAL = /^[A-Z][a-z]+ [a-z]{4,} /;

async function buildFor(loc) {
  const nameWords = words(`${loc.name} ${ARTICLE[loc.name] ?? ""}`);
  const mainFile = decodeURIComponent(loc.imageSource.split("File:")[1] ?? "").replace(/_/g, " ");
  const picked = [];
  const seen = new Set([mainFile]);
  const stem = (t) => t.replace(/[\s_-]*\(?\d+\)?\.jpe?g$/i, "").toLowerCase();
  const stems = new Set();
  const perAuthor = new Set();
  const hashes = new Set();

  const take = async (pages, { strict }) => {
    const photos = pages
      .map((p) => toPhoto(p))
      .filter((ph) => ph && !seen.has(ph.title) && !BINOMIAL.test(ph.title))
      .map((ph, i) => {
        const nameHit = nameWords.some((w) => words(ph.title).includes(w));
        return { ph, nameHit, score: (ph.quality ? 0 : 1e6) + i };
      })
      // Nearby-photo fallback: photos named after the place (strict: recognised quality too).
      .filter((x) => strict === false || (x.nameHit && (strict === "relaxed" || x.ph.quality > 0)))
      .sort((x, y) => x.score - y.score);
    for (const { ph } of photos) {
      if (picked.length >= EXTRA) return;
      const author = ph.imageAttribution.split(" — ")[0];
      // One photo per photographer and no identical files: avoids near-duplicate series.
      if (stems.has(stem(ph.title)) || perAuthor.has(author) || hashes.has(ph.sha1)) continue;
      if (!(await loads(ph.imageUrl))) continue;
      picked.push(ph);
      seen.add(ph.title);
      stems.add(stem(ph.title));
      perAuthor.add(author);
      hashes.add(ph.sha1);
    }
  };

  const { qid, category } = await placeIds(loc);
  // 1. Files whose structured data says they depict this place.
  if (qid) await take(await pagesFor({ generator: "search", gsrsearch: `haswbstatement:P180=${qid} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "100" }), { strict: false });
  // 2. Files in the place's own Commons category.
  if (picked.length < EXTRA && category)
    await take(await pagesFor({ generator: "categorymembers", gcmtitle: `Category:${category}`, gcmtype: "file", gcmlimit: "200" }), { strict: false });
  // 3. Strict fallback: well-rated photos taken nearby that are named after the place.
  for (const radius of [2000, 10000]) {
    if (picked.length >= EXTRA) break;
    await take(await pagesFor({ generator: "geosearch", ggscoord: `${loc.latitude}|${loc.longitude}`, ggsradius: String(radius), ggsnamespace: "6", ggslimit: "100" }), { strict: true });
  }
  // 4. Tall subjects (towers, statues): accept squarer depicting/category photos.
  if (picked.length < EXTRA && (qid || category)) {
    minAspect = 1.0;
    if (qid) await take(await pagesFor({ generator: "search", gsrsearch: `haswbstatement:P180=${qid} filetype:bitmap`, gsrnamespace: "6", gsrlimit: "100" }), { strict: false });
    if (picked.length < EXTRA && category)
      await take(await pagesFor({ generator: "categorymembers", gcmtitle: `Category:${category}`, gcmtype: "file", gcmlimit: "200" }), { strict: false });
    minAspect = 1.2;
  }
  // 5. Last resort: any suitable nearby photo named after the place.
  if (picked.length < EXTRA)
    await take(await pagesFor({ generator: "geosearch", ggscoord: `${loc.latitude}|${loc.longitude}`, ggsradius: "3000", ggsnamespace: "6", ggslimit: "100" }), { strict: "relaxed" });
  return { qid, category, gallery: picked.map((p) => ({ imageUrl: p.imageUrl, imageSource: p.imageSource, imageAttribution: p.imageAttribution, license: p.license })) };
}

const data = JSON.parse(readFileSync(FILE, "utf8"));
let changed = 0;
for (const loc of data) {
  if (only && !only.has(loc.name)) continue;
  if (!force && Array.isArray(loc.gallery) && loc.gallery.length >= EXTRA) continue;
  try {
    const { qid, category, gallery } = await buildFor(loc);
    loc.gallery = gallery;
    changed++;
    console.log(`${gallery.length === EXTRA ? "✓" : "!"} ${loc.name}: ${gallery.length} extra photo(s)  [${qid ?? "no wikidata"} · ${category ?? "no category"}]`);
    writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
  } catch (err) {
    console.log(`✗ ${loc.name}: ${err.message}`);
  }
  await sleep(1500);
}
console.log(`done — updated ${changed} location(s)`);
