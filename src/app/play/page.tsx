import type { Metadata } from "next";
import { Suspense } from "react";
import { ModeSelect } from "@/components/play/ModeSelect";

export const metadata: Metadata = { title: "Choose a game mode" };

export default function PlayPage() {
  return (
    <Suspense>
      <ModeSelect />
    </Suspense>
  );
}
