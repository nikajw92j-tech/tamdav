import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultsScreen } from "@/components/game/ResultsScreen";

export const metadata: Metadata = { title: "Game results" };

export default function ResultsPage() {
  return (
    <Suspense>
      <ResultsScreen />
    </Suspense>
  );
}
