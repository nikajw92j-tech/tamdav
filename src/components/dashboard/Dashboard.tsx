"use client";

import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, Dumbbell, Medal, Play, Swords, Target, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { AchievementBadge } from "@/components/shared/AchievementBadge";
import { Countdown } from "@/components/shared/Countdown";
import { GameRow } from "@/components/shared/GameRow";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, EmptyState, ErrorState, ProgressBar, Skeleton, StatCard } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { formatNumber } from "@/lib/utils";
import { levelProgress } from "@/lib/xp";
import type { DailyInfo, GameSummary, Paginated, ProfileResponse } from "@/types/api";

async function loadDashboard() {
  const [profile, daily, games] = await Promise.all([
    api<ProfileResponse>("/api/users/profile"),
    api<DailyInfo>("/api/daily-challenge"),
    api<Paginated<GameSummary>>("/api/games?pageSize=10"),
  ]);
  return { profile, daily, active: games.items.filter((x) => x.status === "active" && x.mode !== "daily") };
}

export function Dashboard() {
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload: load } = useApiQuery("dashboard", loadDashboard);
  const [starting, setStarting] = useState<string | null>(null);

  const quickStart = async (mode: "classic" | "practice") => {
    setStarting(mode);
    try {
      const { game } = await api<{ game: GameSummary }>("/api/games", { json: { mode } });
      router.push(`/play/${game.id}`);
    } catch (err) {
      toast.error("Couldn't start the game", errorMessage(err));
      setStarting(null);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (!data) return <DashboardSkeleton />;
  const { profile, daily, active } = data;

  const { user, stats, recentGames, achievements, rank } = profile;
  const lvl = levelProgress(user.xp);
  const nextAchievements = achievements.filter((a) => !a.unlockedAt).sort((a, b) => b.progress / b.target - a.progress / a.target).slice(0, 3);
  const unlockedCount = achievements.filter((a) => a.unlockedAt).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Welcome */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <Avatar avatar={user.avatar} username={user.username} size="lg" />
          <div>
            <p className="label !text-cyan">Welcome back</p>
            <h1 className="font-display text-3xl font-bold tracking-tight">{user.username}</h1>
            <div className="mt-2 flex items-center gap-3">
              <Badge tone="accent">Level {lvl.level}</Badge>
              <ProgressBar value={lvl.percent} className="w-40" />
              <span className="text-xs text-fg-subtle tabular-nums">
                {formatNumber(lvl.currentLevelXp)} / {formatNumber(lvl.nextLevelXp)} XP
              </span>
            </div>
          </div>
        </div>
        <ButtonLink href="/play" size="lg" icon={<Play className="size-4" />}>
          START PLAYING
        </ButtonLink>
      </motion.div>

      {/* Resume */}
      {active.length > 0 && (
        <Card className="mt-8 flex flex-col gap-3 border-cyan/30 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">You have an unfinished game</p>
            <p className="text-sm text-fg-muted">
              Round {active[0]!.roundsCompleted + 1}
              {active[0]!.totalRounds ? ` of ${active[0]!.totalRounds}` : ""} · {formatNumber(active[0]!.totalScore)} points so far
            </p>
          </div>
          <ButtonLink href={`/play/${active[0]!.id}`} variant="outline">
            Resume game <ArrowRight className="size-4" />
          </ButtonLink>
        </Card>
      )}

      {/* Quick play */}
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <QuickCard
          icon={<Swords className="size-6" />}
          title="Classic"
          text="5 rounds · anywhere in the world"
          action={
            <Button onClick={() => quickStart("classic")} loading={starting === "classic"} disabled={!!starting}>
              Play now
            </Button>
          }
        />
        <QuickCard
          icon={<CalendarDays className="size-6" />}
          title="Daily Challenge"
          highlight
          text={
            daily.attempt?.status === "completed"
              ? `Done today · ${formatNumber(daily.attempt.totalScore)} pts`
              : daily.attempt?.status === "active"
                ? "In progress — finish your run"
                : `${daily.players} player${daily.players === 1 ? "" : "s"} today`
          }
          action={
            <div className="flex items-center gap-3">
              <span className="text-xs text-fg-subtle">
                New in <Countdown to={daily.nextResetAt} className="font-mono text-fg-muted" />
              </span>
              <ButtonLink href={daily.attempt?.status === "active" ? `/play/${daily.attempt.gameId}` : "/daily"} variant="secondary">
                {daily.attempt?.status === "completed" ? "View" : daily.attempt?.status === "active" ? "Resume" : "Play"}
              </ButtonLink>
            </div>
          }
        />
        <QuickCard
          icon={<Dumbbell className="size-6" />}
          title="Practice"
          text="Unlimited rounds · no ranking"
          action={
            <Button variant="secondary" onClick={() => quickStart("practice")} loading={starting === "practice"} disabled={!!starting}>
              Practice
            </Button>
          }
        />
      </div>

      {/* Stats */}
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Global rank" value={rank ? `#${rank}` : "Unranked"} icon={<Trophy className="size-4" />} hint={rank ? "All-time leaderboard" : "Finish a ranked game"} />
        <StatCard label="Games played" value={stats.gamesPlayed} icon={<Swords className="size-4" />} hint={`${formatNumber(stats.roundsCompleted)} rounds`} />
        <StatCard label="Best game" value={stats.bestGameScore} icon={<Medal className="size-4" />} hint="out of 25,000" />
        <StatCard label="Average score" value={stats.averageScore} icon={<Target className="size-4" />} hint={`${formatNumber(stats.averageRoundScore)} per round`} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="mb-2 flex items-center justify-between px-3">
            <h2 className="font-display text-lg font-semibold">Recent games</h2>
            <Link href="/profile" className="text-sm text-cyan hover:underline">
              Full history
            </Link>
          </div>
          {recentGames.length === 0 ? (
            <EmptyState icon={<Swords className="size-6" />} title="No games yet" description="Your finished games will show up here." action={<ButtonLink href="/play">Play your first game</ButtonLink>} />
          ) : (
            <div className="divide-y divide-white/[0.04]">
              {recentGames.slice(0, 6).map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </div>
          )}
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Achievements</h2>
            <span className="text-sm text-fg-subtle">
              {unlockedCount}/{achievements.length} unlocked
            </span>
          </div>
          <div className="space-y-3">
            {(nextAchievements.length ? nextAchievements : achievements.slice(0, 3)).map((a) => (
              <AchievementBadge key={a.key} a={a} />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function QuickCard({ icon, title, text, action, highlight }: { icon: React.ReactNode; title: string; text: string; action: React.ReactNode; highlight?: boolean }) {
  return (
    <Card className={`flex flex-col justify-between gap-5 p-5 ${highlight ? "border-accent/40 bg-gradient-to-br from-accent/[0.12] to-transparent" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-white/[0.05] p-2.5 text-cyan">{icon}</div>
        <div>
          <p className="font-display text-lg font-semibold">{title}</p>
          <p className="text-sm text-fg-muted">{text}</p>
        </div>
      </div>
      <div className="flex justify-end">{action}</div>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 !rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-8 w-48" />
        </div>
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36 !rounded-3xl" />
        ))}
      </div>
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 !rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
