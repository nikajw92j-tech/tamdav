"use client";

import { motion } from "framer-motion";
import { Check, Copy, LayoutDashboard, RotateCcw, Trophy } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { GuessMap } from "@/components/map/GuessMap";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Badge, Card, ErrorState, ProgressBar, Skeleton } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { MODE_LABELS } from "@/lib/constants";
import { formatDistance } from "@/lib/geo";
import { cn, flagEmoji, formatDate, formatNumber, thumbUrl } from "@/lib/utils";
import type { GameDetail, GameSummary } from "@/types/api";
import { AnimatedNumber } from "./AnimatedNumber";
import { scoreTier } from "./scoreTier";
import { PhotoCreditList } from "./PhotoCredits";

export function ResultsScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload: load } = useApiQuery<{ game: GameDetail; dailyRank: number | null }>(`/api/games/${id}/results`);
  const [selected, setSelected] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);


  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (!data) return <ResultsSkeleton />;

  const { game, dailyRank } = data;
  const max = game.maxScore || (game.totalRounds ?? game.roundsCompleted) * 5000;
  const pairs = game.rounds
    .filter((r) => selected === null || r.roundNumber === selected)
    .map((r) => ({
      guess: r.guess,
      actual: { lat: r.location.latitude, lng: r.location.longitude },
      label: String(r.roundNumber),
    }));
  const best = [...game.rounds].sort((a, b) => b.score - a.score)[0];

  const playAgain = async () => {
    if (game.mode === "daily") {
      router.push("/daily");
      return;
    }
    setStarting(true);
    try {
      const body =
        game.mode === "country"
          ? { mode: "country", countryCode: game.filter.countryCode }
          : game.mode === "continent"
            ? { mode: "continent", continent: game.filter.continent }
            : game.mode === "practice"
              ? { mode: "practice", ...(game.filter.continent ? { continent: game.filter.continent } : {}) }
              : { mode: "classic" };
      const { game: g } = await api<{ game: GameSummary }>("/api/games", { json: body });
      router.push(`/play/${g.id}`);
    } catch (err) {
      toast.error("Couldn't start a new game", errorMessage(err));
      setStarting(false);
    }
  };

  const share = async () => {
    const blocks = game.rounds.map((r) => (r.score >= 4000 ? "🟩" : r.score >= 2000 ? "🟨" : "🟥")).join("");
    const text = `WHERE AM I? — ${MODE_LABELS[game.mode]}${game.dailyDate ? ` ${game.dailyDate}` : ""}\n${blocks} ${formatNumber(game.totalScore)} / ${formatNumber(max)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        {/* Summary */}
        <Card className="relative overflow-hidden p-7">
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/20 blur-3xl" />
          <div className="relative">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="cyan">{MODE_LABELS[game.mode]}</Badge>
              {game.filter.continent && <Badge>{game.filter.continent}</Badge>}
              {game.filter.country && <Badge>{game.filter.country}</Badge>}
              {game.status === "abandoned" && <Badge tone="warning">Abandoned</Badge>}
              {!game.competitive && <Badge>Unranked</Badge>}
            </div>
            <p className="label mt-6">Final score</p>
            <p className="font-display text-6xl font-bold tabular-nums tracking-tight sm:text-7xl">
              <AnimatedNumber value={game.totalScore} duration={2} />
            </p>
            <p className="mt-1 text-fg-muted">
              out of {formatNumber(max)} · {game.roundsCompleted} round{game.roundsCompleted === 1 ? "" : "s"}
            </p>
            <ProgressBar value={game.accuracy} className="mt-5 h-2.5" />

            <dl className="mt-6 grid grid-cols-3 gap-3">
              <SummaryStat label="Accuracy" value={`${game.accuracy}%`} />
              <SummaryStat label="XP earned" value={`+${formatNumber(game.xpEarned)}`} />
              <SummaryStat label={dailyRank ? "Daily rank" : "Best round"} value={dailyRank ? `#${dailyRank}` : best ? formatNumber(best.score) : "—"} />
            </dl>

            <div className="mt-7 flex flex-wrap gap-2">
              <Button onClick={playAgain} loading={starting} icon={<RotateCcw className="size-4" />}>
                {game.mode === "daily" ? "Daily leaderboard" : "Play again"}
              </Button>
              <Button variant="secondary" onClick={share} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
                {copied ? "Copied" : "Share result"}
              </Button>
              <ButtonLink href="/dashboard" variant="ghost" icon={<LayoutDashboard className="size-4" />}>
                Dashboard
              </ButtonLink>
              {game.competitive && (
                <ButtonLink href="/leaderboard" variant="ghost" icon={<Trophy className="size-4" />}>
                  Leaderboard
                </ButtonLink>
              )}
            </div>
            <p className="mt-5 text-xs text-fg-subtle">Played {formatDate(game.completedAt ?? game.createdAt, { dateStyle: "medium", timeStyle: "short" })}</p>
          </div>
        </Card>

        {/* Map of all rounds */}
        <Card className="relative h-[420px] overflow-hidden p-0 lg:h-auto lg:min-h-[480px]">
          {game.rounds.length > 0 ? (
            <GuessMap interactive={false} pairs={pairs} />
          ) : (
            <div className="flex size-full items-center justify-center text-sm text-fg-muted">No rounds were played.</div>
          )}
          {selected !== null && (
            <button
              onClick={() => setSelected(null)}
              className="absolute left-3 top-3 z-[500] rounded-lg border border-white/10 bg-ink-950/80 px-3 py-1.5 text-xs font-medium backdrop-blur"
            >
              Show all rounds
            </button>
          )}
        </Card>
      </motion.div>

      {/* Round breakdown */}
      <h2 className="mb-4 mt-12 font-display text-xl font-semibold">Round breakdown</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {game.rounds.map((r, i) => {
          const tier = scoreTier(r.score);
          return (
            <motion.button
              key={r.roundNumber}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + i * 0.06 }}
              onClick={() => setSelected(selected === r.roundNumber ? null : r.roundNumber)}
              className={cn("card card-hover overflow-hidden text-left", selected === r.roundNumber && "border-accent/60")}
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-ink-800">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons thumbnail with attribution */}
                <img src={thumbUrl(r.location.imageUrl)} alt={r.location.name} className="size-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                <span className="absolute left-2 top-2 rounded-lg bg-ink-950/80 px-2 py-0.5 text-xs font-bold backdrop-blur">#{r.roundNumber}</span>
              </div>
              <div className="p-4">
                <p className="truncate font-medium">{r.location.name}</p>
                <p className="truncate text-xs text-fg-muted">
                  {flagEmoji(r.location.countryCode)} {r.location.country}
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className={cn("font-display text-xl font-bold tabular-nums", tier.tone)}>{formatNumber(r.score)}</p>
                    <p className="text-[11px] text-fg-subtle">{formatDistance(r.distanceKm)} away</p>
                  </div>
                  <span className="text-xs text-fg-subtle">{r.accuracy}%</span>
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {game.rounds.length > 0 && (
        <section id="credits" className="mt-10">
          <p className="label mb-2">Photo credits</p>
          <ul className="space-y-2 text-xs text-fg-subtle">
            {game.rounds.map((r) => (
              <li key={r.roundNumber}>
                <span className="text-fg-muted">
                  #{r.roundNumber} {r.location.name}
                </span>
                <PhotoCreditList loc={r.location} className="mt-0.5 space-y-0.5 pl-4" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
      <dt className="text-[11px] text-fg-subtle">{label}</dt>
      <dd className="mt-0.5 font-display text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function ResultsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_1.35fr]">
        <Skeleton className="h-[420px] !rounded-3xl" />
        <Skeleton className="h-[420px] !rounded-3xl" />
      </div>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-60 !rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
