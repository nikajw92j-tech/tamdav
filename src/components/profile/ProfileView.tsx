"use client";

import { motion } from "framer-motion";
import { Award, CalendarDays, Crosshair, Globe, Medal, Pencil, Swords, Target, Trophy } from "lucide-react";
import { useState } from "react";
import { CategoryBarChart, ScoreHistoryChart } from "@/components/charts/Charts";
import { useAuth } from "@/components/providers/AuthProvider";
import { AchievementBadge } from "@/components/shared/AchievementBadge";
import { GameRow } from "@/components/shared/GameRow";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, EmptyState, ErrorState, ProgressBar, Skeleton, StatCard } from "@/components/ui/primitives";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { MODE_LABELS } from "@/lib/constants";
import { formatDate, formatNumber } from "@/lib/utils";
import { levelProgress } from "@/lib/xp";
import type { ProfileResponse } from "@/types/api";
import { EditProfileModal } from "./EditProfileModal";

export function ProfileView({ username }: { username?: string }) {
  const { user: me, setUser } = useAuth();
  const own = !username;
  const endpoint = own ? "/api/users/profile" : `/api/users/${encodeURIComponent(username)}`;
  const { data, error, reload: load, mutate } = useApiQuery<ProfileResponse>(endpoint);
  const [editing, setEditing] = useState(false);

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (!data) return <ProfileSkeleton />;

  const { user, stats, recentGames, achievements, rank } = data;
  const lvl = levelProgress(user.xp);
  const unlocked = achievements.filter((a) => a.unlockedAt).length;
  const isMe = own || me?.id === user.id;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-accent/15 blur-3xl" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-5">
              <Avatar avatar={user.avatar} username={user.username} size="xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate font-display text-3xl font-bold tracking-tight">{user.username}</h1>
                  {user.role === "admin" && <Badge tone="cyan">Admin</Badge>}
                </div>
                {user.bio && <p className="mt-1 max-w-lg text-fg-muted">{user.bio}</p>}
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-subtle">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4" /> Joined {formatDate(user.createdAt, { month: "long", year: "numeric" })}
                  </span>
                  {user.homeCountry && (
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="size-4" /> {user.homeCountry}
                    </span>
                  )}
                  {rank && (
                    <span className="inline-flex items-center gap-1.5">
                      <Trophy className="size-4" /> Rank #{rank}
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <div className="w-full md:w-72">
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-semibold">Level {lvl.level}</span>
                  <span className="tabular-nums text-fg-subtle">
                    {formatNumber(lvl.currentLevelXp)} / {formatNumber(lvl.nextLevelXp)} XP
                  </span>
                </div>
                <ProgressBar value={lvl.percent} />
                <p className="mt-1 text-xs text-fg-subtle">{formatNumber(user.xp)} XP total</p>
              </div>
              {own && (
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)} icon={<Pencil className="size-4" />}>
                  Edit profile
                </Button>
              )}
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Games played" value={stats.gamesPlayed} icon={<Swords className="size-4" />} hint={`${stats.competitiveGames} ranked`} />
        <StatCard label="Rounds completed" value={stats.roundsCompleted} icon={<Target className="size-4" />} hint={`${stats.perfectGuesses} within 1 km`} />
        <StatCard label="Total points" value={stats.totalPoints} icon={<Trophy className="size-4" />} hint="Ranked games" />
        <StatCard label="Average score" value={stats.averageScore} icon={<Crosshair className="size-4" />} hint="Per ranked game" />
        <StatCard label="Best game" value={stats.bestGameScore} icon={<Medal className="size-4" />} hint="of 25,000" />
        <StatCard label="Best daily" value={stats.bestDailyScore} icon={<CalendarDays className="size-4" />} hint="Daily Challenge" />
        <StatCard label="Favorite continent" value={stats.favoriteContinent ?? "—"} icon={<Globe className="size-4" />} hint="Most played" />
        <StatCard label="Achievements" value={`${unlocked}/${achievements.length}`} icon={<Award className="size-4" />} hint="Unlocked" />
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Score history</h2>
          <p className="mb-4 text-sm text-fg-subtle">Last {stats.scoreHistory.length} ranked games</p>
          {stats.scoreHistory.length < 2 ? (
            <EmptyState title="Not enough games yet" description="Play at least two ranked games to see your trend." className="py-8" />
          ) : (
            <ScoreHistoryChart data={stats.scoreHistory} />
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Average round score by continent</h2>
          <p className="mb-4 text-sm text-fg-subtle">Where you shine — and where to practice</p>
          {stats.continentBreakdown.length === 0 ? (
            <EmptyState title="No rounds yet" className="py-8" />
          ) : (
            <CategoryBarChart
              valueLabel="Avg. score"
              max={5000}
              data={stats.continentBreakdown.map((c) => ({ name: c.continent, value: c.averageScore, hint: `${c.rounds} rounds` }))}
            />
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="mb-2 px-3 font-display text-lg font-semibold">Recent games</h2>
          {recentGames.length === 0 ? (
            <EmptyState
              icon={<Swords className="size-6" />}
              title="No finished games"
              action={isMe ? <ButtonLink href="/play">Play now</ButtonLink> : undefined}
            />
          ) : isMe ? (
            <div className="divide-y divide-white/[0.04]">
              {recentGames.map((g) => (
                <GameRow key={g.id} game={g} />
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.04]">
              {recentGames.map((g) => (
                <li key={g.id} className="flex items-center justify-between px-3 py-3">
                  <div>
                    <p className="font-medium">{MODE_LABELS[g.mode]}</p>
                    <p className="text-xs text-fg-subtle">{formatDate(g.completedAt)}</p>
                  </div>
                  <p className="font-display text-lg font-bold tabular-nums">{formatNumber(g.totalScore)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Achievements</h2>
            <span className="text-sm text-fg-subtle">
              {unlocked}/{achievements.length}
            </span>
          </div>
          <div className="grid gap-3">
            {achievements.map((a) => (
              <AchievementBadge key={a.key} a={a} />
            ))}
          </div>
        </Card>
      </div>

      {own && (
        <EditProfileModal
          open={editing}
          user={user}
          onClose={() => setEditing(false)}
          onSaved={(u) => {
            mutate((d) => ({ ...d, user: { ...d.user, ...u } }));
            setUser(u);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <Skeleton className="h-40 !rounded-3xl" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-28 !rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-72 !rounded-3xl" />
    </div>
  );
}
