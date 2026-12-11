import type { Metadata } from "next";
import { Suspense } from "react";
import { GameScreen } from "@/components/game/GameScreen";

export const metadata: Metadata = { title: "Playing" };

export default function PlayGamePage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-ink-950" />}>
      <GameScreen />
    </Suspense>
  );
}
