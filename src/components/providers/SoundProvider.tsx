"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Sound = "pin" | "guess" | "reveal-good" | "reveal-ok" | "reveal-bad" | "achievement" | "click";

interface SoundApi {
  enabled: boolean;
  toggle: () => void;
  play: (s: Sound) => void;
}

const SoundContext = createContext<SoundApi | null>(null);
const STORAGE_KEY = "wai:sound";

/** Small synthesized sound effects (Web Audio API) — no audio files needed. */
export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate the saved preference once on mount
    if (stored !== null) setEnabled(stored === "on");
  }, []);

  const toggle = useCallback(() => {
    setEnabled((e) => {
      localStorage.setItem(STORAGE_KEY, e ? "off" : "on");
      return !e;
    });
  }, []);

  const tone = useCallback((freq: number, start: number, duration: number, type: OscillatorType = "sine", gain = 0.08) => {
    const ctx = ctxRef.current!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
    g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + duration + 0.05);
  }, []);

  const play = useCallback(
    (s: Sound) => {
      if (!enabled || typeof window === "undefined") return;
      try {
        ctxRef.current ??= new AudioContext();
        if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
        switch (s) {
          case "click":
            tone(660, 0, 0.06, "triangle", 0.04);
            break;
          case "pin":
            tone(880, 0, 0.08, "triangle", 0.06);
            tone(1320, 0.05, 0.1, "sine", 0.04);
            break;
          case "guess":
            tone(440, 0, 0.12, "sine");
            tone(660, 0.08, 0.16, "sine");
            break;
          case "reveal-good":
            [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3, "sine", 0.07));
            break;
          case "reveal-ok":
            [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.25, "sine", 0.06));
            break;
          case "reveal-bad":
            tone(330, 0, 0.25, "sine", 0.06);
            tone(262, 0.15, 0.35, "sine", 0.05);
            break;
          case "achievement":
            [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.35, "triangle", 0.05));
            break;
        }
      } catch {
        /* audio not available */
      }
    },
    [enabled, tone],
  );

  const value = useMemo(() => ({ enabled, toggle, play }), [enabled, toggle, play]);
  return <SoundContext value={value}>{children}</SoundContext>;
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error("useSound must be used inside SoundProvider");
  return ctx;
}
