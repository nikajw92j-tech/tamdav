"use client";

import { motion } from "framer-motion";
import { CalendarDays, Clock, Globe, Lock, Play, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Countdown } from "@/components/shared/Countdown";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { DailyInfo, GameSummary } from "@/types/api";

const MEDALS = ["text-gold", "text-silver", "text-bronze"];

export function DailyChallenge() {
  const router = useRouter();
  const toast = useToast();
  const { user, loading: authLoading } = useAuth();
  const [starting, setStarting] = useState(false);

  const { data: info, error, reload: load } = useApiQuery<DailyInfo>(authLoading ? null : `/api/daily-challenge#${user?.id ?? ""}`);

  const start = async () => {
    setStarting(true);
    try {
      const { game } = await api<{ game: GameSummary }>("/api/daily-challenge", { method: "POST" });
      router.push(`/play/${game.id}`);
    } catch (err) {
      toast.error("Couldn't start the daily challenge", errorMessage(err));
      setStarting(false);
      load();
    }
  };

  const attempt = info?.attempt;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-ink-800 via-ink-850 to-ink-900 p-8 sm:p-10"
      >
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-accent/25 blur-3xl" />
        <div className="relative grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-center">
          <div>
            <Badge tone="cyan">
              <CalendarDays className="size-3" /> Daily Challenge
            </Badge>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight sm:text-5xl">
              {info ? formatDate(`${info.date}T12:00:00Z`, { weekday: "long", month: "long", day: "numeric" }) : "Today's challenge"}
            </h1>
            <p className="mt-3 max-w-lg text-fg-muted">
              Five locations, the same for every player in the world. You get one official attempt per day — make it count.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {!info || authLoading ? (
                <Skeleton className="h-14 w-56" />
              ) : !user ? (
                <ButtonLink href="/login?next=/daily" size="xl" icon={<Lock className="size-5" />}>
                  SIGN IN TO PLAY
                </ButtonLink>
              ) : attempt?.status === "completed" || attempt?.status === "abandoned" ? (
                <ButtonLink href={`/play/${attempt.gameId}/results`} size="xl" variant="secondary">
                  {attempt.status === "completed" ? `Your score: ${formatNumber(attempt.totalScore)}` : "View your attempt"}
                </ButtonLink>
              ) : attempt?.status === "active" ? (
                <ButtonLink href={`/play/${attempt.gameId}`} size="xl" icon={<Play className="size-5" />}>
                  RESUME · ROUND {attempt.roundsCompleted + 1}
                </ButtonLink>
              ) : (
                <Button size="xl" onClick={start} loading={starting} icon={<Play className="size-5" />}>
                  START TODAY&apos;S CHALLENGE
                </Button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <InfoTile icon={<Clock className="size-4" />} label="Next challenge in" value={info ? <Countdown to={info.nextResetAt} onDone={load} className="font-mono" /> : "—"} />
            <InfoTile icon={<Users className="size-4" />} label="Players today" value={info ? formatNumber(info.players) : "—"} />
            <InfoTile icon={<Globe className="size-4" />} label="Rounds" value={info ? info.rounds : "—"} />
            <InfoTile icon={<Trophy className="size-4" />} label="Max score" value="25,000" />
          </div>
        </div>
      </motion.section>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Today&apos;s leaderboard</h2>
            <p className="text-sm text-fg-subtle">Resets at 00:00 UTC. Ties are broken by who finished first.</p>
          </div>
          <Link href="/leaderboard?period=daily" className="text-sm text-cyan hover:underline">
            All boards
          </Link>
        </div>
        <Card className="overflow-hidden">
          {error ? (
            <ErrorState message={error} onRetry={load} className="m-6" />
          ) : !info ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : info.leaderboard.length === 0 ? (
            <EmptyState icon={<Trophy className="size-6" />} title="No finishers yet today" description="Be the first to complete today's challenge and claim the top spot." />
          ) : (
            <ol className="divide-y divide-white/[0.04]">
              {info.leaderboard.map((e) => (
                <li key={e.userId} className={cn("flex items-center gap-4 px-5 py-3", e.userId === user?.id && "bg-accent/[0.08]")}>
                  <span className={cn("w-8 text-center font-display text-lg font-bold tabular-nums", MEDALS[e.rank - 1] ?? "text-fg-subtle")}>{e.rank}</span>
                  <Avatar avatar={e.avatar} username={e.username} size="sm" />
                  <Link href={`/u/${encodeURIComponent(e.username)}`} className="min-w-0 flex-1 truncate font-medium hover:underline">
                    {e.username}
                    {e.userId === user?.id && <span className="ml-2 text-xs text-cyan">You</span>}
                  </Link>
                  <span className="hidden text-xs text-fg-subtle sm:block">{formatDate(e.completedAt, { timeStyle: "short" })} UTC</span>
                  <span className="font-display text-lg font-bold tabular-nums">{formatNumber(e.totalScore)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </section>
    </div>
  );
}

function InfoTile({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-950/50 p-4 backdrop-blur">
      <p className="flex items-center gap-1.5 text-xs text-fg-subtle">
        {icon}
        {label}
      </p>
      <p className="mt-1 font-display text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
