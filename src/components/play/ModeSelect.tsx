"use client";

import { motion } from "framer-motion";
import { ArrowRight, CalendarDays, Dumbbell, Earth, Flag, Globe, Search, Swords } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Badge, Card, ErrorState, PageHeader, Skeleton } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { CONTINENTS, MIN_ROUNDS_PER_GAME, type Continent } from "@/lib/constants";
import { cn, flagEmoji } from "@/lib/utils";
import type { GameSummary, LocationCatalog } from "@/types/api";

type Mode = "classic" | "practice" | "country" | "continent";

const MODES: Array<{ id: Mode; title: string; blurb: string; icon: typeof Globe; tag: string }> = [
  { id: "classic", title: "Classic", blurb: "Five random places anywhere on Earth. Up to 25,000 points.", icon: Swords, tag: "Ranked" },
  { id: "continent", title: "Continent Challenge", blurb: "Five rounds within one continent of your choice.", icon: Earth, tag: "Ranked" },
  { id: "country", title: "Country Challenge", blurb: "Every location comes from the country you pick.", icon: Flag, tag: "Ranked" },
  { id: "practice", title: "Practice", blurb: "Unlimited rounds, no pressure, no leaderboard impact.", icon: Dumbbell, tag: "Unranked" },
];

export function ModeSelect() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const initial = (params.get("mode") as Mode) || "classic";
  const [mode, setMode] = useState<Mode>(MODES.some((m) => m.id === initial) ? initial : "classic");
  const { data: catalog, error, reload: load } = useApiQuery<LocationCatalog>("/api/locations");
  const [continent, setContinent] = useState<Continent | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [starting, setStarting] = useState(false);


  const countries = useMemo(
    () =>
      (catalog?.countries ?? [])
        .filter((c) => c.count >= MIN_ROUNDS_PER_GAME)
        .filter((c) => !query || c.country.toLowerCase().includes(query.toLowerCase())),
    [catalog, query],
  );

  const ready =
    mode === "classic" || mode === "practice" || (mode === "continent" && !!continent) || (mode === "country" && !!country);

  const start = async () => {
    if (!ready) return;
    setStarting(true);
    try {
      const body =
        mode === "country"
          ? { mode, countryCode: country }
          : mode === "continent"
            ? { mode, continent }
            : mode === "practice" && continent
              ? { mode, continent }
              : { mode };
      const { game } = await api<{ game: GameSummary }>("/api/games", { json: body });
      router.push(`/play/${game.id}`);
    } catch (err) {
      toast.error("Couldn't start the game", errorMessage(err));
      setStarting(false);
    }
  };

  const continentCount = (c: string) => catalog?.continents.find((x) => x.continent === c)?.count ?? 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <PageHeader eyebrow="New game" title="Choose your adventure" description="Pick a mode, choose a region if you like, and start exploring." />

      <Link href="/daily" className="card card-hover mb-6 flex items-center gap-4 p-5">
        <div className="rounded-2xl bg-gradient-to-br from-accent to-cyan p-3 text-white">
          <CalendarDays className="size-6" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold">Daily Challenge</p>
          <p className="text-sm text-fg-muted">The same five places for everyone today. One official attempt.</p>
        </div>
        <ArrowRight className="size-5 text-fg-subtle" />
      </Link>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Game mode">
        {MODES.map((m, i) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <motion.button
              key={m.id}
              role="radio"
              aria-checked={active}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              onClick={() => setMode(m.id)}
              className={cn(
                "card relative p-5 text-left transition",
                active ? "border-accent/70 bg-accent/[0.08] shadow-[0_0_0_1px_rgba(47,123,255,0.4)]" : "card-hover",
              )}
            >
              <div className="flex items-start justify-between">
                <Icon className={cn("size-6", active ? "text-cyan" : "text-fg-subtle")} />
                <Badge tone={m.tag === "Ranked" ? "accent" : "neutral"}>{m.tag}</Badge>
              </div>
              <p className="mt-4 font-display text-lg font-semibold">{m.title}</p>
              <p className="mt-1 text-sm text-fg-muted">{m.blurb}</p>
            </motion.button>
          );
        })}
      </div>

      <Card className="mt-6 p-6">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !catalog ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            {(mode === "continent" || mode === "practice") && (
              <div>
                <p className="label mb-3">{mode === "practice" ? "Focus on a continent (optional)" : "Choose a continent"}</p>
                <div className="flex flex-wrap gap-2">
                  {mode === "practice" && (
                    <Chip active={!continent} onClick={() => setContinent(null)}>
                      Whole world
                    </Chip>
                  )}
                  {CONTINENTS.map((c) => {
                    const n = continentCount(c);
                    const disabled = n < (mode === "continent" ? MIN_ROUNDS_PER_GAME : 1);
                    return (
                      <Chip key={c} active={continent === c} disabled={disabled} onClick={() => setContinent(c)}>
                        {c} <span className="text-fg-subtle">· {n}</span>
                      </Chip>
                    );
                  })}
                </div>
              </div>
            )}

            {mode === "country" && (
              <div>
                <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="label">Choose a country</p>
                  <label className="relative block sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search countries"
                      aria-label="Search countries"
                      className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-3 text-sm placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none"
                    />
                  </label>
                </div>
                {countries.length === 0 ? (
                  <p className="text-sm text-fg-muted">No countries match. Countries need at least {MIN_ROUNDS_PER_GAME} locations to be playable.</p>
                ) : (
                  <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-4">
                    {countries.map((c) => (
                      <Chip key={c.countryCode} active={country === c.countryCode} onClick={() => setCountry(c.countryCode)} className="justify-between">
                        <span>
                          <span aria-hidden>{flagEmoji(c.countryCode)}</span> {c.country}
                        </span>
                        <span className="text-fg-subtle">{Math.min(5, c.count)} rounds</span>
                      </Chip>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === "classic" && (
              <div className="flex items-center gap-3 text-sm text-fg-muted">
                <Globe className="size-5 text-cyan" />
                {catalog.total} verified locations across {catalog.countries.length} countries and {catalog.continents.filter((c) => c.count > 0).length} continents.
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse items-stretch gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-fg-subtle">
                {mode === "practice"
                  ? "Practice rounds are saved to your history but never affect rankings."
                  : "Ranked games count towards the global leaderboard."}
              </p>
              <Button size="xl" onClick={start} disabled={!ready} loading={starting}>
                START GAME <ArrowRight className="size-5" />
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

function Chip({
  active,
  disabled,
  onClick,
  children,
  className,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40",
        active ? "border-accent/70 bg-accent/15 text-fg" : "border-white/10 text-fg-muted hover:border-white/20 hover:text-fg",
        className,
      )}
    >
      {children}
    </button>
  );
}
