import { ExternalLink } from "lucide-react";
import type { RevealedLocation } from "@/types/api";

/** All photos of a place with their author, licence and source link (licence requirement). */
export function photoCredits(loc: RevealedLocation) {
  return [{ imageSource: loc.imageSource, imageAttribution: loc.imageAttribution }, ...(loc.gallery ?? [])];
}

export function PhotoCreditList({ loc, className }: { loc: RevealedLocation; className?: string }) {
  const photos = photoCredits(loc);
  return (
    <ol className={className}>
      {photos.map((p, i) => (
        <li key={p.imageSource} className="flex min-w-0 items-baseline gap-1.5">
          {photos.length > 1 && <span className="shrink-0 tabular-nums text-fg-subtle/70">{i + 1}.</span>}
          <a href={p.imageSource} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 hover:text-fg-muted">
            <span className="truncate" title={p.imageAttribution}>
              {p.imageAttribution}
            </span>
            <ExternalLink className="size-3 shrink-0" />
          </a>
        </li>
      ))}
    </ol>
  );
}
