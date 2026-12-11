"use client";

import { useParams } from "next/navigation";
import { ProfileView } from "./ProfileView";

export function PublicProfile() {
  const { username } = useParams<{ username: string }>();
  return <ProfileView username={decodeURIComponent(username)} />;
}
