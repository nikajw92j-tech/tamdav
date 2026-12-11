"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { ImageViewer } from "./ImageViewer";

/**
 * Several photos of the same place: the current one fills the screen, with
 * previous/next arrows, a thumbnail strip and ← / → keyboard shortcuts.
 * Remount it (key) for each round so it starts on the first photo.
 */
export function PhotoGallery({ urls, alt, className }: { urls: string[]; alt: string; className?: string }) {
  const [index, setIndex] = useState(0);
  const count = urls.length;
  const go = (delta: number) => setIndex((i) => (i + delta + count) % count);

  useEffect(() => {
    if (count < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable) return;
      // Leave arrow keys alone while the pointer/focus is inside the map.
      if ((e.target as HTMLElement)?.closest?.(".leaflet-container")) return;
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % count);
      else if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count]);

  return (
    <div className={cn("relative size-full", className)}>
      <ImageViewer src={urls[index]} alt={`${alt} (photo ${index + 1} of ${count})`} />

      {count > 1 && (
        <>
          <ArrowButton side="left" label="Previous photo" onClick={() => go(-1)} />
          <ArrowButton side="right" label="Next photo" onClick={() => go(1)} />

          <div
            className="absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-white/10 bg-ink-950/70 p-1.5 backdrop-blur md:bottom-6"
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            {urls.map((u, i) => (
              <button
                key={u}
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${count}`}
                aria-current={i === index}
                className={cn(
                  "relative h-10 w-14 overflow-hidden rounded-lg border-2 transition sm:h-12 sm:w-[4.5rem]",
                  i === index ? "border-accent" : "border-transparent opacity-60 hover:opacity-100",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- authenticated, proxied thumbnail */}
                <img src={`${u}&size=small`} alt="" draggable={false} loading="lazy" className="size-full object-cover" />
              </button>
            ))}
            <span className="px-2 font-display text-xs font-semibold tabular-nums text-fg-muted">
              {index + 1}/{count}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

function ArrowButton({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      aria-label={label}
      title={`${label} (${side === "left" ? "←" : "→"})`}
      className={cn(
        "absolute top-1/2 z-10 -translate-y-1/2 rounded-full border border-white/10 bg-ink-950/60 p-2.5 text-fg backdrop-blur transition hover:bg-ink-800 sm:p-3",
        side === "left" ? "left-3 sm:left-20" : "right-3 sm:right-6",
      )}
    >
      <Icon className="size-5" />
    </button>
  );
}
