"use client";

import { Crown, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Pagination, Segmented, Skeleton } from "@/components/ui/primitives";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { cn, formatNumber } from "@/lib/utils";
import type { LeaderboardEntry, LeaderboardResponse } from "@/types/api";

type Period = LeaderboardResponse["period"];
const PERIODS: Array<{ value: Period; label: string }> = [
  { value: "daily", label: "Today" },
  { value: "weekly", label: "This week" },
  { value: "monthly", label: "This month" },
  { value: "all", label: "All-time" },
];
const PAGE_SIZE = 20;

export function Leaderboard() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const period = (PERIODS.find((p) => p.value === params.get("period"))?.value ?? "all") as Period;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { data, error, reload: load } = useApiQuery<LeaderboardResponse>(
    `/api/leaderboard?period=${period}&page=${page}&pageSize=${PAGE_SIZE}#${user?.id ?? ""}`,
  );

  const go = (p: Period, pg = 1) => router.push(`${pathname}?period=${p}${pg > 1 ? `&page=${pg}` : ""}`, { scroll: false });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageHeader
        eyebrow="Global rankings"
        title="Leaderboard"
        description="Total points from completed ranked games (Classic, Daily, Country and Continent). Practice games never count."
        actions={<Segmented value={period} options={PERIODS} onChange={(p) => go(p)} />}
      />

      {data?.me && !data.entries.some((e) => e.userId === data.me!.userId) && (
        <Card className="mb-4 border-accent/40">
          <Row entry={data.me} me />
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[3.5rem_1fr_7rem_6rem_7rem_7rem] gap-3 border-b border-white/[0.06] px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle md:grid">
          <span>Rank</span>
          <span>Player</span>
          <span className="text-right">Total points</span>
          <span className="text-right">Games</span>
          <span className="text-right">Average</span>
          <span className="text-right">Best</span>
        </div>
        {error ? (
          <ErrorState message={error} onRetry={load} className="m-6" />
        ) : !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : data.entries.length === 0 ? (
          <EmptyState
            icon={<Trophy className="size-6" />}
            title="No ranked games yet"
            description="Finish a ranked game in this period to appear here."
            action={<ButtonLink href="/play">Play a ranked game</ButtonLink>}
          />
        ) : (
          <ol className="divide-y divide-white/[0.04]">
            {data.entries.map((e) => (
              <li key={e.userId}>
                <Row entry={e} me={e.userId === user?.id} />
              </li>
            ))}
          </ol>
        )}
      </Card>
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={(p) => go(period, p)} />}
    </div>
  );
}

function Row({ entry: e, me }: { entry: LeaderboardEntry; me?: boolean }) {
  const medal = ["bg-gold/15 text-gold", "bg-silver/15 text-silver", "bg-bronze/15 text-bronze"][e.rank - 1];
  return (
    <div className={cn("grid grid-cols-[3rem_1fr_auto] items-center gap-3 px-5 py-3 md:grid-cols-[3.5rem_1fr_7rem_6rem_7rem_7rem]", me && "bg-accent/[0.08]")}>
      <span className={cn("flex size-9 items-center justify-center rounded-xl font-display font-bold tabular-nums", medal ?? "text-fg-subtle")}>
        {e.rank === 1 ? <Crown className="size-4" /> : e.rank}
      </span>
      <Link href={`/u/${encodeURIComponent(e.username)}`} className="flex min-w-0 items-center gap-3 hover:underline">
        <Avatar avatar={e.avatar} username={e.username} size="sm" />
        <span className="truncate font-medium">{e.username}</span>
        <Badge className="hidden sm:inline-flex">Lv {e.level}</Badge>
        {me && <span className="text-xs text-cyan">You</span>}
      </Link>
      <span className="text-right font-display font-bold tabular-nums">{formatNumber(e.totalPoints)}</span>
      <span className="hidden text-right tabular-nums text-fg-muted md:block">{e.gamesPlayed}</span>
      <span className="hidden text-right tabular-nums text-fg-muted md:block">{formatNumber(e.averageScore)}</span>
      <span className="hidden text-right tabular-nums text-fg-muted md:block">{formatNumber(e.bestScore)}</span>
    </div>
  );
}
