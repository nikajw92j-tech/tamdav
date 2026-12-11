import { CalendarDays, Camera, Dumbbell, Earth, Flag, MapPin, Swords, Trophy } from "lucide-react";
import Link from "next/link";
import {
  FeaturedDestinations,
  GlobalStatsStrip,
  LeaderboardPreview,
  ModeCardLink,
  PreviewMap,
  StartPlayingButton,
} from "@/components/landing/LandingIslands";
import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/primitives";
import { showcase } from "@/lib/showcase";

const HERO = showcase("Oia, Santorini");
const COLLAGE = [showcase("Machu Picchu", 960), showcase("Mount Fuji", 960), showcase("Chefchaouen", 960)];
const PREVIEW = showcase("Machu Picchu", 1280);

const STEPS = [
  { icon: Camera, title: "Explore the photo", text: "You're dropped into a real photograph somewhere on Earth. Zoom in and read the clues." },
  { icon: MapPin, title: "Pin your guess", text: "Open the interactive world map and drop your marker where you think you are." },
  { icon: Trophy, title: "Score & climb", text: "The closer you get, the more points you earn — up to 5,000 per round." },
];

const MODES = [
  { href: "/play?mode=classic", icon: Swords, title: "Classic", text: "Five random places anywhere in the world.", tag: "Ranked" },
  { href: "/daily", icon: CalendarDays, title: "Daily Challenge", text: "Same five places for everyone. One attempt a day.", tag: "Ranked" },
  { href: "/play?mode=continent", icon: Earth, title: "Continent Challenge", text: "Master one continent at a time.", tag: "Ranked" },
  { href: "/play?mode=country", icon: Flag, title: "Country Challenge", text: "Go deep on a single country.", tag: "Ranked" },
  { href: "/play?mode=practice", icon: Dumbbell, title: "Practice", text: "Unlimited rounds to learn at your pace.", tag: "Unranked" },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons image with attribution */}
          <img src={HERO.imageUrl} alt="" className="size-full object-cover opacity-45" referrerPolicy="no-referrer" />
          <div className="absolute inset-0 bg-gradient-to-b from-ink-950/60 via-ink-950/70 to-ink-950" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/40 to-transparent" />
        </div>
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-24 pt-20 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-32 lg:pt-28">
          <div>
            <Badge tone="cyan">Geography guessing game</Badge>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              THE WORLD IS
              <br />
              <span className="text-gradient">YOUR GAME.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-fg-muted">
              Explore incredible places, test your geography knowledge, and discover how close you can get.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <StartPlayingButton />
              <ButtonLink href="/how-to-play" variant="secondary" size="xl">
                HOW TO PLAY
              </ButtonLink>
            </div>
          </div>
          <div className="relative hidden h-[440px] lg:block">
            {COLLAGE.map((c, i) => (
              <figure
                key={c.name}
                className={[
                  "absolute overflow-hidden rounded-3xl border border-white/15 shadow-2xl shadow-black/60",
                  ["right-0 top-0 h-60 w-80 rotate-3", "left-0 top-24 h-56 w-72 -rotate-3", "bottom-0 right-10 h-52 w-72 rotate-1"][i],
                ].join(" ")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons image with attribution */}
                <img src={c.imageUrl} alt={`${c.name}, ${c.country}`} className="size-full object-cover" referrerPolicy="no-referrer" />
                <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-8 text-sm font-medium">
                  {i === 0 ? "Where am I?" : c.name}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-28 px-4 sm:px-6">
        {/* Stats */}
        <section aria-label="Global player statistics">
          <GlobalStatsStrip />
        </section>

        {/* Game preview */}
        <section className="grid items-center gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="label !text-cyan">Game preview</p>
            <h2 className="mt-3 font-display text-4xl font-bold tracking-tight">Look closely. Think globally.</h2>
            <p className="mt-4 text-fg-muted">
              Every round is a real photograph — no hints, no labels. After you guess, the map reveals exactly how far off you were and
              the score you earned. Can you tell the Andes from the Alps?
            </p>
            <ul className="mt-6 space-y-2 text-sm text-fg-muted">
              <li>• Full-screen photo with zoom and pan</li>
              <li>• Interactive world map with precise pin placement</li>
              <li>• Server-verified distance and scoring</li>
            </ul>
          </div>
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 shadow-2xl shadow-black/50">
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons image with attribution */}
            <img src={PREVIEW.imageUrl} alt={`${PREVIEW.name}, ${PREVIEW.country}`} className="aspect-[16/10] w-full object-cover" referrerPolicy="no-referrer" />
            <div className="absolute bottom-4 right-4 h-44 w-64 overflow-hidden rounded-2xl border border-white/20 shadow-xl sm:h-52 sm:w-80">
              <PreviewMap />
            </div>
            <div className="absolute left-4 top-4 rounded-2xl border border-white/10 bg-ink-950/75 px-4 py-2 backdrop-blur">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-fg-subtle">Round 3 / 5</p>
              <p className="font-display text-lg font-bold tabular-nums">4,172 pts</p>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section>
          <p className="label text-center !text-cyan">How it works</p>
          <h2 className="mt-3 text-center font-display text-4xl font-bold tracking-tight">Three steps around the world</h2>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="card relative p-7">
                <span className="absolute right-6 top-5 font-display text-5xl font-bold text-white/[0.05]">0{i + 1}</span>
                <div className="inline-flex rounded-2xl bg-gradient-to-br from-accent/25 to-cyan/10 p-3 text-cyan">
                  <s.icon className="size-6" />
                </div>
                <h3 className="mt-5 font-display text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-fg-muted">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Featured destinations */}
        <section>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="label !text-cyan">Featured destinations</p>
              <h2 className="mt-3 font-display text-4xl font-bold tracking-tight">Places waiting to be found</h2>
            </div>
            <p className="max-w-sm text-sm text-fg-muted">Every location is a real, openly licensed photograph with verified coordinates.</p>
          </div>
          <div className="mt-10">
            <FeaturedDestinations />
          </div>
        </section>

        {/* Modes */}
        <section>
          <p className="label !text-cyan">Game modes</p>
          <h2 className="mt-3 font-display text-4xl font-bold tracking-tight">Play your way</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {MODES.map((m) => (
              <ModeCardLink key={m.title} href={m.href}>
                <div className="flex items-start justify-between">
                  <m.icon className="size-6 text-cyan" />
                  <Badge tone={m.tag === "Ranked" ? "accent" : "neutral"}>{m.tag}</Badge>
                </div>
                <h3 className="mt-5 font-display text-lg font-semibold">{m.title}</h3>
                <p className="mt-1 text-sm text-fg-muted">{m.text}</p>
              </ModeCardLink>
            ))}
          </div>
        </section>

        {/* Leaderboard preview + CTA */}
        <section className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-accent/20 via-ink-850 to-ink-900 p-10">
            <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
            <div className="relative">
              <h2 className="font-display text-4xl font-bold tracking-tight">Ready to prove it?</h2>
              <p className="mt-4 max-w-md text-fg-muted">
                Create a free account, take today&apos;s Daily Challenge and see where you land among explorers worldwide.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <StartPlayingButton />
                <ButtonLink href="/daily" variant="secondary" size="xl">
                  DAILY CHALLENGE
                </ButtonLink>
              </div>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
              <h2 className="font-display text-lg font-semibold">Top explorers</h2>
              <Link href="/leaderboard" className="text-sm text-cyan hover:underline">
                Full leaderboard
              </Link>
            </div>
            <LeaderboardPreview />
          </div>
        </section>

        <p className="text-center text-[11px] text-fg-subtle">
          Hero &amp; preview photos via Wikimedia Commons:{" "}
          {[HERO, ...COLLAGE].map((p, i) => (
            <span key={p.name}>
              {i > 0 && " · "}
              <a href={p.imageSource} target="_blank" rel="noopener noreferrer" className="hover:text-fg-muted">
                {p.name} — {p.imageAttribution.replace(/ \(https?:[^)]*\)/, "")}
              </a>
            </span>
          ))}
        </p>
      </div>
    </>
  );
}
