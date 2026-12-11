import { Award, CalendarCheck, Compass, Crosshair, Globe, GraduationCap, Lock, Plane, Repeat, Target } from "lucide-react";
import { ProgressBar } from "@/components/ui/primitives";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { AchievementInfo } from "@/types/api";

const ICONS: Record<string, typeof Award> = {
  compass: Compass,
  crosshair: Crosshair,
  target: Target,
  globe: Globe,
  repeat: Repeat,
  "graduation-cap": GraduationCap,
  "calendar-check": CalendarCheck,
  plane: Plane,
};

export function AchievementBadge({ a, compact }: { a: AchievementInfo; compact?: boolean }) {
  const Icon = ICONS[a.icon] ?? Award;
  const unlocked = !!a.unlockedAt;
  const pct = (a.progress / a.target) * 100;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4 transition",
        unlocked ? "border-gold/30 bg-gold/[0.06]" : "border-white/[0.06] bg-white/[0.02]",
      )}
    >
      <div
        className={cn(
          "relative rounded-xl p-2.5",
          unlocked ? "bg-gradient-to-br from-gold/30 to-gold/5 text-gold" : "bg-white/[0.04] text-fg-subtle",
        )}
      >
        <Icon className="size-5" />
        {!unlocked && <Lock className="absolute -bottom-1 -right-1 size-3.5 rounded-full bg-ink-850 p-0.5 text-fg-subtle" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={cn("truncate font-medium", unlocked ? "text-fg" : "text-fg-muted")}>{a.name}</p>
          <span className="shrink-0 text-[11px] font-semibold text-fg-subtle">+{a.xpReward} XP</span>
        </div>
        <p className="mt-0.5 text-xs text-fg-subtle">{a.description}</p>
        {!compact &&
          (unlocked ? (
            <p className="mt-2 text-[11px] text-gold">Unlocked {formatDate(a.unlockedAt)}</p>
          ) : (
            <div className="mt-2.5 flex items-center gap-2">
              <ProgressBar value={pct} className="h-1.5 flex-1" tone="gold" />
              <span className="text-[11px] tabular-nums text-fg-subtle">
                {formatNumber(a.progress)}/{formatNumber(a.target)}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
