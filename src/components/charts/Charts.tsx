"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatNumber } from "@/lib/utils";

// Categorical palette validated for the dark chart surface (#0a1020) with the
// dataviz palette validator: lightness band, chroma, CVD and contrast all pass.
export const SERIES = ["#2f7bff", "#0aa5b8"] as const;
const GRID = "rgba(255,255,255,0.06)";
const AXIS = { fill: "#64748f", fontSize: 11 };

function TooltipBox({ title, rows }: { title: string; rows: Array<{ label: string; value: string; color?: string }> }) {
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-medium text-fg">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="flex items-center gap-2 text-fg-muted">
          {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
          {r.label}: <span className="font-semibold tabular-nums text-fg">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

/** Single series over time: game scores. */
export function ScoreHistoryChart({ data }: { data: Array<{ date: string; score: number }> }) {
  const rows = data.map((d, i) => ({ ...d, n: i + 1 }));
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
        <defs>
          <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.35} />
            <stop offset="100%" stopColor={SERIES[0]} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="n" tick={AXIS} tickLine={false} axisLine={false} label={{ value: "Game", position: "insideBottomRight", offset: -2, ...AXIS }} />
        <YAxis domain={[0, 25000]} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${v / 1000}k`} />
        <Tooltip
          cursor={{ stroke: "rgba(255,255,255,0.25)", strokeWidth: 1 }}
          content={({ active, payload }) =>
            active && payload?.[0] ? (
              <TooltipBox
                title={new Date((payload[0].payload as { date: string }).date).toLocaleDateString("en-US", { dateStyle: "medium" })}
                rows={[{ label: "Score", value: formatNumber(payload[0].value as number) }]}
              />
            ) : null
          }
        />
        <Area type="monotone" dataKey="score" stroke={SERIES[0]} strokeWidth={2} fill="url(#scoreFill)" activeDot={{ r: 5, stroke: "#0a1020", strokeWidth: 2 }} dot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Horizontal bars for one measure across categories (one hue; the axis carries identity). */
export function CategoryBarChart({
  data,
  valueLabel,
  max,
  height,
}: {
  data: Array<{ name: string; value: number; hint?: string }>;
  valueLabel: string;
  max?: number;
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height ?? Math.max(120, data.length * 38 + 20)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, bottom: 0, left: 0 }} barCategoryGap={8}>
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis type="number" domain={[0, max ?? "auto"]} tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => formatNumber(v)} />
        <YAxis type="category" dataKey="name" width={110} tick={{ ...AXIS, fill: "#94a3c0" }} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={{ fill: "rgba(255,255,255,0.04)" }}
          content={({ active, payload }) =>
            active && payload?.[0] ? (
              <TooltipBox
                title={(payload[0].payload as { name: string }).name}
                rows={[
                  { label: valueLabel, value: formatNumber(payload[0].value as number) },
                  ...((payload[0].payload as { hint?: string }).hint ? [{ label: "Detail", value: (payload[0].payload as { hint: string }).hint }] : []),
                ]}
              />
            ) : null
          }
        />
        <Bar dataKey="value" fill={SERIES[0]} radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Two count series over the same days (one shared axis, legend + tooltip). */
export function ActivityChart({ data }: { data: Array<{ date: string; games: number; rounds: number }> }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(d: string) => d.slice(5)} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 12, color: "#94a3c0" }} />
        <Tooltip
          cursor={{ stroke: "rgba(255,255,255,0.25)", strokeWidth: 1 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TooltipBox
                title={String(label)}
                rows={payload.map((p) => ({ label: String(p.name), value: formatNumber(p.value as number), color: p.color }))}
              />
            ) : null
          }
        />
        <Line type="monotone" dataKey="games" name="Games started" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#0a1020" }} activeDot={{ r: 5 }} />
        <Line type="monotone" dataKey="rounds" name="Rounds played" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "#0a1020" }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
