import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicProfile } from "@/components/profile/PublicProfile";

export const metadata: Metadata = { title: "Player profile" };

export default function PublicProfilePage() {
  return (
    <Suspense>
      <PublicProfile />
    </Suspense>
  );
}
