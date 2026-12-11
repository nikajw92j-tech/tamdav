import "server-only";
import dataset from "../../scripts/data/locations.json";
import { thumbUrl } from "./utils";

type Entry = (typeof dataset)[number];

/**
 * Marketing imagery is taken from the verified seed dataset, so every photo
 * shown on the landing/auth pages carries its real source and attribution.
 */
export function showcase(name: string, width: 500 | 960 | 1280 = 1280) {
  const e = dataset.find((d: Entry) => d.name === name);
  if (!e) throw new Error(`Showcase location "${name}" is not in the dataset`);
  return {
    name: e.name,
    country: e.country,
    continent: e.continent,
    category: e.category,
    imageUrl: thumbUrl(e.imageUrl, width),
    imageSource: e.imageSource,
    imageAttribution: e.imageAttribution,
  };
}

export type Showcase = ReturnType<typeof showcase>;
