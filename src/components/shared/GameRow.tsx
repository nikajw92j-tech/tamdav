import { ChevronRight, Play } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/primitives";
import { MODE_LABELS } from "@/lib/constants";
import { formatNumber, timeAgo } from "@/lib/utils";
import type { GameSummary } from "@/types/api";

export function GameRow({ game }: { game: GameSummary }) {
  const active = game.status === "active";
  const href = active ? `/play/${game.id}` : `/play/${game.id}/results`;
  const max = game.maxScore || (game.totalRounds ?? 0) * 5000;
  return (
    <Link href={href} className="group flex items-center gap-4 rounded-2xl px-3 py-3 transition hover:bg-white/[0.04]">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium">{MODE_LABELS[game.mode]}</p>
          {game.filter.continent && <Badge>{game.filter.continent}</Badge>}
          {game.filter.countryCode && <Badge>{game.filter.countryCode}</Badge>}
          {active && <Badge tone="cyan">In progress</Badge>}
        </div>
        <p className="mt-0.5 text-xs text-fg-subtle">
          {timeAgo(game.completedAt ?? game.createdAt)} · {game.roundsCompleted}
          {game.totalRounds ? `/${game.totalRounds}` : ""} rounds
        </p>
      </div>
      <div className="text-right">
        <p className="font-display text-lg font-bold tabular-nums">{formatNumber(game.totalScore)}</p>
        {max > 0 && <p className="text-[11px] text-fg-subtle">{game.accuracy}% accuracy</p>}
      </div>
      {active ? (
        <Play className="size-4 text-cyan" />
      ) : (
        <ChevronRight className="size-4 text-fg-subtle transition group-hover:translate-x-0.5 group-hover:text-fg" />
      )}
    </Link>
  );
}
