import type { Metadata } from "next";
import { DailyChallenge } from "@/components/daily/DailyChallenge";

export const metadata: Metadata = { title: "Daily Challenge" };

export default function DailyPage() {
  return <DailyChallenge />;
}
