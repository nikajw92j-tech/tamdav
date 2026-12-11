"use client";

import { motion } from "framer-motion";
import { ArrowRight, Crown, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GuessMap } from "@/components/map/GuessMap";
import { useAuth } from "@/components/providers/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/primitives";
import { api } from "@/lib/client/api";
import { cn, formatNumber, thumbUrl } from "@/lib/utils";
import type { GlobalStats, LeaderboardResponse } from "@/types/api";

/** START PLAYING: straight into the game for signed-in players, otherwise to sign-in. */
export function StartPlayingButton({ className }: { className?: string }) {
  const { user, loading } = useAuth();
  const href = loading ? "/play" : user ? "/play" : "/login?next=/play";
  return (
    <ButtonLink href={href} size="xl" className={className} icon={<Play className="size-5" />}>
      START PLAYING
    </ButtonLink>
  );
}

export function PreviewMap() {
  // A real map showing how a revealed round looks: guess in Cusco vs. Machu Picchu.
  return (
    <GuessMap
      interactive={false}
      pairs={[{ guess: { lat: -13.53, lng: -71.97 }, actual: { lat: -13.1633, lng: -72.5456 } }]}
    />
  );
}

export function GlobalStatsStrip() {
  const [stats, setStats] = useState<GlobalStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<GlobalStats>("/api/stats").then(setStats, () => setFailed(true));
  }, []);
  if (failed) return null;
  const items: Array<[string, number | undefined]> = [
    ["Explorers", stats?.players],
    ["Games played", stats?.gamesPlayed],
    ["Guesses made", stats?.roundsPlayed],
    ["Locations", stats?.locations],
    ["Countries", stats?.countries],
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-white/[0.06] bg-white/[0.06] sm:grid-cols-5">
      {items.map(([label, value]) => (
        <div key={label} className="bg-ink-900 px-6 py-7 text-center">
          {value === undefined ? (
            <Skeleton className="mx-auto h-9 w-20" />
          ) : (
            <p className="font-display text-3xl font-bold tabular-nums text-fg">{formatNumber(value)}</p>
          )}
          <p className="label mt-1">{label}</p>
        </div>
      ))}
    </div>
  );
}

export function LeaderboardPreview() {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<LeaderboardResponse>("/api/leaderboard?period=all&pageSize=5").then(setData, () => setFailed(true));
  }, []);
  if (failed) return <p className="p-6 text-sm text-fg-muted">The leaderboard is unavailable right now.</p>;
  if (!data)
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  if (!data.entries.length)
    return (
      <div className="p-8 text-center">
        <p className="font-display text-lg font-semibold">The podium is empty</p>
        <p className="mt-1 text-sm text-fg-muted">Finish a ranked game and claim the #1 spot.</p>
      </div>
    );
  return (
    <ol className="divide-y divide-white/[0.04]">
      {data.entries.map((e) => (
        <li key={e.userId} className="flex items-center gap-4 px-5 py-3.5">
          <span className={cn("w-6 text-center font-display font-bold", ["text-gold", "text-silver", "text-bronze"][e.rank - 1] ?? "text-fg-subtle")}>
            {e.rank === 1 ? <Crown className="mx-auto size-4" /> : e.rank}
          </span>
          <Avatar avatar={e.avatar} username={e.username} size="sm" />
          <Link href={`/u/${encodeURIComponent(e.username)}`} className="flex-1 truncate font-medium hover:underline">
            {e.username}
          </Link>
          <span className="text-xs text-fg-subtle">{e.gamesPlayed} games</span>
          <span className="w-24 text-right font-display font-bold tabular-nums">{formatNumber(e.totalPoints)}</span>
        </li>
      ))}
    </ol>
  );
}

interface Featured {
  id: string;
  name: string;
  country: string;
  continent: string;
  category: string;
  imageUrl: string;
  imageSource: string;
  imageAttribution: string;
}

export function FeaturedDestinations() {
  const [items, setItems] = useState<Featured[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api<{ featured: Featured[] }>("/api/locations?featured=1").then((d) => setItems(d.featured), () => setFailed(true));
  }, []);
  if (failed) return <p className="text-sm text-fg-muted">Destinations are unavailable right now.</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {(items ?? Array.from({ length: 6 }, () => null)).map((l, i) =>
        l ? (
          <motion.a
            key={l.id}
            href={l.imageSource}
            target="_blank"
            rel="noopener noreferrer"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
            className="group relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10"
            title={`Photo: ${l.imageAttribution}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons image with attribution */}
            <img src={thumbUrl(l.imageUrl, 960)} alt={`${l.name}, ${l.country}`} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover transition duration-700 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950/95 via-ink-950/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5">
              <p className="label !text-cyan">{l.continent} · {l.category}</p>
              <p className="mt-1 font-display text-xl font-semibold">{l.name}</p>
              <p className="text-sm text-fg-muted">{l.country}</p>
              <p className="mt-2 line-clamp-1 text-[10px] text-fg-subtle">Photo: {l.imageAttribution}</p>
            </div>
          </motion.a>
        ) : (
          <Skeleton key={i} className="aspect-[4/3] !rounded-3xl" />
        ),
      )}
    </div>
  );
}

export function ModeCardLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("card card-hover group flex flex-col p-6", className)}>
      {children}
      <span className="mt-auto inline-flex items-center gap-1 pt-5 text-sm font-medium text-cyan">
        Play <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
