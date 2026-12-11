"use client";

import { ActivityChart, CategoryBarChart } from "@/components/charts/Charts";
import { Card, EmptyState, ErrorState, StatCard } from "@/components/ui/primitives";
import { formatNumber } from "@/lib/utils";
import { GridSkeleton, useAnalytics } from "./AdminOverview";

export function AdminAnalyticsView() {
  const { data, error, load } = useAnalytics();
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <GridSkeleton />;
  const completion = data.totals.games ? Math.round((data.totals.completedGames / data.totals.games) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Games played" value={data.totals.games} />
        <StatCard label="Completion rate" value={`${completion}%`} hint="Completed / started" />
        <StatCard label="Average ranked score" value={data.totals.averageGameScore} hint="per completed game" />
        <StatCard label="Rounds played" value={data.totals.rounds} />
      </div>

      <Card className="p-5">
        <h2 className="font-display text-lg font-semibold">Daily activity</h2>
        <p className="mb-4 text-sm text-fg-subtle">Games started and rounds played per UTC day, last 14 days</p>
        <ActivityChart data={data.dailyActivity} />
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer text-fg-subtle hover:text-fg-muted">Show as table</summary>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-fg-subtle">
              <tr>
                <th className="py-1.5">Date</th>
                <th className="py-1.5 text-right">Games</th>
                <th className="py-1.5 text-right">Rounds</th>
                <th className="py-1.5 text-right">Players</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.04] tabular-nums">
              {data.dailyActivity.map((d) => (
                <tr key={d.date}>
                  <td className="py-1.5">{d.date}</td>
                  <td className="py-1.5 text-right">{d.games}</td>
                  <td className="py-1.5 text-right">{d.rounds}</td>
                  <td className="py-1.5 text-right">{d.players}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="p-5 pb-3">
            <h2 className="font-display text-lg font-semibold">Most difficult locations</h2>
            <p className="text-sm text-fg-subtle">Lowest average round score</p>
          </div>
          {data.hardestLocations.length === 0 ? (
            <EmptyState title="No rounds played yet" className="py-8" />
          ) : (
            <table className="w-full text-sm">
              <thead className="border-y border-white/[0.06] bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-5 py-2.5 font-semibold">Location</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Plays</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Avg. score</th>
                  <th className="px-5 py-2.5 text-right font-semibold">Avg. miss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {data.hardestLocations.map((l) => (
                  <tr key={l.id}>
                    <td className="px-5 py-2.5">
                      <p className="font-medium">{l.name}</p>
                      <p className="text-xs text-fg-subtle">{l.country}</p>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-fg-muted">{l.plays}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatNumber(l.averageScore)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-fg-muted">{formatNumber(l.averageDistanceKm)} km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-display text-lg font-semibold">Most popular countries</h2>
          <p className="mb-4 text-sm text-fg-subtle">Rounds played per country</p>
          {data.popularCountries.length === 0 ? (
            <EmptyState title="No rounds played yet" className="py-8" />
          ) : (
            <CategoryBarChart valueLabel="Rounds" data={data.popularCountries.map((c) => ({ name: c.country, value: c.rounds }))} />
          )}
        </Card>
      </div>
    </div>
  );
}
