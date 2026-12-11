"use client";

import { useEffect, useState } from "react";

/** Live HH:MM:SS countdown to a target time. Calls `onDone` once when it reaches zero. */
export function Countdown({ to, onDone, className }: { to: string; onDone?: () => void; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start ticking on the client only
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = now === null ? null : Math.max(0, new Date(to).getTime() - now);
  useEffect(() => {
    if (left === 0) onDone?.();
  }, [left, onDone]);

  if (left === null) return <span className={className}>--:--:--</span>;
  const s = Math.floor(left / 1000);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return (
    <span className={className} suppressHydrationWarning>
      {pad(Math.floor(s / 3600))}:{pad(Math.floor((s % 3600) / 60))}:{pad(s % 60)}
    </span>
  );
}
