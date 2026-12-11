"use client";

import { Activity, Gamepad2, Globe, MapPinned, Target, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { ActivityChart, CategoryBarChart } from "@/components/charts/Charts";
import { Card, ErrorState, Skeleton, StatCard } from "@/components/ui/primitives";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { MODE_LABELS } from "@/lib/constants";
import { formatNumber } from "@/lib/utils";
import type { AdminAnalytics } from "@/types/api";

export function useAnalytics() {
  const { data, error, reload: load } = useApiQuery<AdminAnalytics>("/api/admin/analytics");
  return { data, error, load };
}

export function AdminOverview() {
  const { data, error, load } = useAnalytics();
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <GridSkeleton />;
  const t = data.totals;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total users" value={t.users} icon={<Users className="size-4" />} />
        <StatCard label="Locations" value={t.locations} icon={<MapPinned className="size-4" />} hint={`${t.activeLocations} active`} />
        <StatCard label="Total games" value={t.games} icon={<Gamepad2 className="size-4" />} hint={`${formatNumber(t.completedGames)} completed`} />
        <StatCard label="Rounds played" value={t.rounds} icon={<Target className="size-4" />} />
        <StatCard label="Daily active players" value={t.dailyActivePlayers} icon={<Activity className="size-4" />} hint="Guessed in last 24h" />
        <StatCard label="Avg. ranked game" value={t.averageGameScore} icon={<Trophy className="size-4" />} hint="of 25,000" />
        <StatCard label="Countries played" value={data.popularCountries.length} icon={<Globe className="size-4" />} hint="Top 10 tracked" />
        <StatCard label="Modes used" value={data.modes.length} icon={<Gamepad2 className="size-4" />} hint="of 5" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Activity · last 14 days</h2>
          <p className="mb-4 text-sm text-fg-subtle">UTC days</p>
          <ActivityChart data={data.dailyActivity} />
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Most popular game modes</h2>
          <p className="mb-4 text-sm text-fg-subtle">Games started per mode</p>
          {data.modes.length === 0 ? (
            <p className="py-10 text-center text-sm text-fg-muted">No games yet.</p>
          ) : (
            <CategoryBarChart valueLabel="Games" data={data.modes.map((m) => ({ name: MODE_LABELS[m.mode], value: m.games }))} />
          )}
        </Card>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["/admin/locations", "Manage locations", "Add, edit, activate or retire photos."],
          ["/admin/users", "Manage users", "Search players, change roles, suspend accounts."],
          ["/admin/analytics", "Game analytics", "Difficult locations, countries and activity."],
        ].map(([href, t, d]) => (
          <Link key={href} href={href} className="card card-hover p-5">
            <p className="font-semibold">{t}</p>
            <p className="mt-1 text-sm text-fg-muted">{d}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-28 !rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-80 !rounded-3xl" />
    </div>
  );
}
