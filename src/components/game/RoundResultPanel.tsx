"use client";

import { motion } from "framer-motion";
import { ArrowRight, ExternalLink, Flag, Ruler, Target } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Badge, ProgressBar } from "@/components/ui/primitives";
import { formatDistance } from "@/lib/geo";
import { flagEmoji, formatNumber } from "@/lib/utils";
import type { GuessResponse } from "@/types/api";
import { AnimatedNumber } from "./AnimatedNumber";
import { scoreTier } from "./scoreTier";
import { PhotoCreditList, photoCredits } from "./PhotoCredits";

export function RoundResultPanel({
  data,
  totalRounds,
  onNext,
  onFinishPractice,
  loadingNext,
}: {
  data: GuessResponse;
  totalRounds: number | null;
  onNext: () => void;
  onFinishPractice?: () => void;
  loadingNext?: boolean;
}) {
  const { result, game, isGameOver, xpGained } = data;
  const tier = scoreTier(result.score);
  const loc = result.location;
  const prevTotal = game.totalScore - result.score;

  return (
    <motion.section
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", damping: 24, stiffness: 220, delay: 0.15 }}
      className="pointer-events-auto mx-auto w-full max-w-3xl rounded-t-3xl border border-white/10 bg-ink-900/95 p-5 shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:mb-6 sm:rounded-3xl sm:p-7"
      aria-label={`Round ${result.roundNumber} result`}
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="label">
            Round {result.roundNumber}
            {totalRounds ? ` of ${totalRounds}` : ""} · The answer
          </p>
          <h2 className="mt-1.5 truncate font-display text-2xl font-bold sm:text-3xl">{loc.name}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-fg-muted">
            <span aria-hidden>{flagEmoji(loc.countryCode)}</span>
            {loc.country} · {loc.continent}
            <Badge tone="neutral">{loc.category}</Badge>
          </p>
          {loc.description && <p className="mt-2 max-w-md text-sm text-fg-subtle">{loc.description}</p>}
        </div>
        <div className="shrink-0 sm:text-right">
          <p className={`text-sm font-semibold ${tier.tone}`}>{tier.label}</p>
          <p className="font-display text-5xl font-bold tabular-nums tracking-tight">
            <AnimatedNumber value={result.score} duration={1.6} delay={0.3} />
          </p>
          <p className="text-xs text-fg-subtle">of 5,000 points</p>
        </div>
      </div>

      <ProgressBar value={(result.score / 5000) * 100} className="mt-5" />

      <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
        <Metric icon={<Ruler className="size-4" />} label="Distance" value={formatDistance(result.distanceKm)} />
        <Metric icon={<Target className="size-4" />} label="Accuracy" value={`${result.accuracy}%`} />
        <Metric
          icon={<Flag className="size-4" />}
          label="Total"
          value={<AnimatedNumber value={game.totalScore} from={prevTotal} delay={0.6} />}
        />
      </dl>

      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <details className="group min-w-0 max-w-full text-[11px] text-fg-subtle">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 hover:text-fg-muted">
            <ExternalLink className="size-3 shrink-0" />
            <span className="truncate">
              {photoCredits(loc).length > 1 ? `Photo credits (${photoCredits(loc).length})` : `Photo: ${loc.imageAttribution}`}
            </span>
          </summary>
          <PhotoCreditList loc={loc} className="mt-1.5 max-h-28 space-y-0.5 overflow-y-auto pl-4" />
        </details>
        <div className="flex shrink-0 items-center gap-2">
          {xpGained > 0 && <Badge tone="accent">+{formatNumber(xpGained)} XP</Badge>}
          {onFinishPractice && (
            <Button variant="secondary" size="lg" onClick={onFinishPractice}>
              Finish practice
            </Button>
          )}
          <Button size="lg" onClick={onNext} loading={loadingNext} autoFocus className="min-w-44">
            {isGameOver ? "VIEW RESULTS" : "NEXT ROUND"} <ArrowRight className="size-4" />
          </Button>
        </div>
      </div>
    </motion.section>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-3">
      <dt className="flex items-center gap-1.5 text-xs text-fg-subtle">
        {icon}
        {label}
      </dt>
      <dd className="mt-1 font-display text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
