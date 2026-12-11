"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Camera, MapPin, Trophy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export const TUTORIAL_KEY = "wai:tutorial:v1";

const STEPS = [
  {
    icon: Camera,
    title: "Study the photos",
    body: "You've been dropped somewhere on Earth. Flip through up to 5 photos of the place with the arrows or ← / →, and look for clues: architecture, vegetation, landscape, road signs, the sky. Scroll or use + / − to zoom and drag to look closer.",
  },
  {
    icon: MapPin,
    title: "Place your guess",
    body: "Open the map, zoom in and click where you think the photo was taken. You can move your marker as often as you like before confirming with MAKE YOUR GUESS.",
  },
  {
    icon: Trophy,
    title: "Score points",
    body: "The closer you are, the more you score — up to 5,000 points per round. You only get one guess per round, so take your time. Five rounds make a game.",
  },
];

export function Tutorial({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const finish = () => {
    localStorage.setItem(TUTORIAL_KEY, "done");
    setStep(0);
    onClose();
  };
  const s = STEPS[step]!;
  const Icon = s.icon;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[950] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="How to play"
        >
          <motion.div
            initial={{ scale: 0.95, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-ink-850 p-7 shadow-2xl"
          >
            <p className="label !text-cyan">
              How to play · {step + 1} / {STEPS.length}
            </p>
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }}>
                <div className="mt-5 inline-flex rounded-2xl bg-gradient-to-br from-accent/25 to-cyan/15 p-4 text-cyan">
                  <Icon className="size-7" />
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold">{s.title}</h2>
                <p className="mt-2 leading-relaxed text-fg-muted">{s.body}</p>
              </motion.div>
            </AnimatePresence>
            <div className="mt-7 flex items-center justify-between">
              <div className="flex gap-1.5">
                {STEPS.map((_, i) => (
                  <span key={i} className={cn("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-cyan" : "w-1.5 bg-white/20")} />
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={finish}>
                  Skip
                </Button>
                {step < STEPS.length - 1 ? (
                  <Button size="sm" onClick={() => setStep(step + 1)}>
                    Next
                  </Button>
                ) : (
                  <Button size="sm" onClick={finish}>
                    Let&apos;s play
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
