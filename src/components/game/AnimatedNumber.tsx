"use client";

import { animate, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { formatNumber } from "@/lib/utils";

/** Counts up from `from` to `value`. */
export function AnimatedNumber({
  value,
  from = 0,
  duration = 1.4,
  delay = 0,
  format = formatNumber,
  className,
}: {
  value: number;
  from?: number;
  duration?: number;
  delay?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : from);
  const prev = useRef(from);

  useEffect(() => {
    if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no animation when reduced motion is requested
      setDisplay(value);
      return;
    }
    const controls = animate(prev.current, value, {
      duration,
      delay,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(v),
    });
    prev.current = value;
    return () => controls.stop();
  }, [value, duration, delay, reduce]);

  return <span className={className}>{format(display)}</span>;
}
