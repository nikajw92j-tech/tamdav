"use client";

import { ImageOff, Minus, Plus, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MAX_SCALE = 4;

/**
 * Full-bleed photo viewer with wheel / button zoom, drag-to-pan and
 * double-click zoom. Shows a placeholder while loading and an error state.
 */
export function ImageViewer({
  src,
  alt,
  onLoaded,
  className,
}: {
  src: string;
  alt: string;
  onLoaded?: () => void;
  className?: string;
}) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  // Reset when the round (src) changes.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- new photo: reset viewer state
    setStatus("loading");
    setView({ scale: 1, x: 0, y: 0 });
    setAttempt(0);
  }, [src]);

  const clamp = useCallback((scale: number, x: number, y: number) => {
    const el = box.current;
    if (!el) return { scale, x, y };
    const maxX = ((scale - 1) * el.clientWidth) / 2;
    const maxY = ((scale - 1) * el.clientHeight) / 2;
    return { scale, x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  }, []);

  const zoomBy = useCallback(
    (factor: number) =>
      setView((v) => {
        const scale = Math.max(1, Math.min(MAX_SCALE, v.scale * factor));
        return clamp(scale, v.x * (scale / v.scale), v.y * (scale / v.scale));
      }),
    [clamp],
  );

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomBy]);

  const url = attempt ? `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}` : src;

  return (
    <div
      ref={box}
      className={cn("relative size-full touch-none overflow-hidden bg-ink-950", view.scale > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in", className)}
      onPointerDown={(e) => {
        if (view.scale <= 1) return;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y };
        setDragging(true);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        setView((v) => clamp(v.scale, d.x + e.clientX - d.px, d.y + e.clientY - d.py));
      }}
      onPointerUp={() => {
        drag.current = null;
        setDragging(false);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
      onDoubleClick={() => (view.scale > 1 ? setView({ scale: 1, x: 0, y: 0 }) : zoomBy(2))}
    >
      {status !== "error" && (
        // eslint-disable-next-line @next/next/no-img-element -- authenticated, proxied image; next/image optimisation would expose the source
        <img
          key={url}
          src={url}
          alt={alt}
          draggable={false}
          onLoad={() => {
            setStatus("loaded");
            onLoaded?.();
          }}
          onError={() => setStatus("error")}
          className={cn(
            "absolute inset-0 size-full select-none object-cover transition-opacity duration-700",
            status === "loaded" ? "opacity-100" : "opacity-0",
          )}
          style={{
            transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
            transition: dragging ? "opacity 0.7s" : "opacity 0.7s, transform 0.18s ease-out",
          }}
        />
      )}

      {status === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink-950">
          <div className="relative size-16">
            <span className="absolute inset-0 animate-pulse-ring rounded-full border-2 border-cyan/60" />
            <span className="absolute inset-3 rounded-full bg-gradient-to-br from-accent to-cyan" />
          </div>
          <p className="label">Loading location…</p>
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950 text-center">
          <ImageOff className="size-10 text-fg-subtle" />
          <p className="text-sm text-fg-muted">This photo couldn&apos;t be loaded.</p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setStatus("loading");
              setAttempt((a) => a + 1);
            }}
            className="rounded-xl border border-white/10 px-4 py-2 text-sm text-fg hover:bg-white/5"
          >
            Retry
          </button>
        </div>
      )}

      {status === "loaded" && (
        <div className="absolute left-4 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-1.5 sm:flex" onPointerDown={(e) => e.stopPropagation()}>
          <ViewerButton label="Zoom in" onClick={() => zoomBy(1.4)} disabled={view.scale >= MAX_SCALE}>
            <Plus className="size-4" />
          </ViewerButton>
          <ViewerButton label="Zoom out" onClick={() => zoomBy(1 / 1.4)} disabled={view.scale <= 1}>
            <Minus className="size-4" />
          </ViewerButton>
          <ViewerButton label="Reset view" onClick={() => setView({ scale: 1, x: 0, y: 0 })} disabled={view.scale === 1}>
            <RotateCcw className="size-4" />
          </ViewerButton>
        </div>
      )}
    </div>
  );
}

function ViewerButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      disabled={disabled}
      aria-label={label}
      className="rounded-xl border border-white/10 bg-ink-950/70 p-2.5 text-fg backdrop-blur transition hover:bg-ink-800 disabled:opacity-40"
    >
      {children}
    </button>
  );
}
