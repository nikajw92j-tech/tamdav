import type { Metadata } from "next";
import { CalendarDays, Dumbbell, Earth, Flag, Keyboard, MapPin, Shield, Swords } from "lucide-react";
import { StartPlayingButton } from "@/components/landing/LandingIslands";
import { Card, PageHeader } from "@/components/ui/primitives";
import { ACHIEVEMENT_DEFINITIONS } from "@/server/achievementDefinitions";

export const metadata: Metadata = { title: "How to play" };

const SCORE_EXAMPLES = [0, 10, 100, 250, 500, 1000, 2000, 5000];

export default function HowToPlayPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <PageHeader
        eyebrow="About WHERE AM I?"
        title="How to play"
        description="WHERE AM I? drops you into a real photograph somewhere on Earth. Your job: figure out where it was taken."
      />

      <div className="space-y-12">
        <section className="grid gap-4 sm:grid-cols-3">
          {[
            ["1. Study", "Look for clues: architecture, vegetation, terrain, coastline, the light. Zoom and drag to inspect details."],
            ["2. Guess", "Open the map and click to drop your marker. Move it as often as you like, then press MAKE YOUR GUESS."],
            ["3. Score", "The server measures the great-circle distance and awards up to 5,000 points. Five rounds make a game."],
          ].map(([t, d]) => (
            <Card key={t} className="p-6">
              <p className="font-display text-lg font-semibold">{t}</p>
              <p className="mt-2 text-sm text-fg-muted">{d}</p>
            </Card>
          ))}
        </section>

        <section id="scoring" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-bold">Scoring</h2>
          <p className="mt-3 text-fg-muted">
            Distance is computed with the Haversine formula on the server. Your round score is
          </p>
          <pre className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-ink-900 p-4 font-mono text-sm text-cyan">
            score = round(5000 × e^(−distanceKm / 2000))
          </pre>
          <div className="mt-5 overflow-hidden rounded-2xl border border-white/[0.06]">
            <table className="w-full text-sm">
              <thead className="bg-white/[0.03] text-left text-xs uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Distance</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Points</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {SCORE_EXAMPLES.map((d) => {
                  const s = Math.round(5000 * Math.exp(-d / 2000));
                  return (
                    <tr key={d}>
                      <td className="px-4 py-2 tabular-nums">{d.toLocaleString("en-US")} km</td>
                      <td className="px-4 py-2 text-right font-semibold tabular-nums">{s.toLocaleString("en-US")}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-fg-muted">{((s / 5000) * 100).toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-fg-subtle">
            A standard game has 5 rounds, so the maximum is 25,000 points. Scores are calculated and stored by the server only — the
            game never trusts a score sent from your browser.
          </p>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">Game modes</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {[
              [Swords, "Classic", "5 random locations from anywhere. Ranked."],
              [CalendarDays, "Daily Challenge", "A fixed set of 5 places, identical for every player, refreshed at 00:00 UTC. One official attempt per day — quitting uses up your attempt. Ranked on the daily board."],
              [Earth, "Continent Challenge", "Choose Europe, Asia, Africa, North America, South America or Oceania. Ranked."],
              [Flag, "Country Challenge", "Every location comes from the country you pick (countries need at least 3 locations; games have up to 5 rounds). Ranked."],
              [Dumbbell, "Practice", "Unlimited rounds, optionally focused on one continent. Saved to your history, never ranked."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Swords;
              return (
                <Card key={t as string} className="flex gap-4 p-5">
                  <I className="mt-0.5 size-5 shrink-0 text-cyan" />
                  <div>
                    <p className="font-semibold">{t as string}</p>
                    <p className="mt-1 text-sm text-fg-muted">{d as string}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl font-bold">XP, levels & achievements</h2>
          <p className="mt-3 text-fg-muted">
            Every round earns 1 XP per 50 points (up to 100 XP), and finishing a full ranked game adds a 100 XP bonus. Levels get
            progressively harder to reach. Achievements are checked by the server after each round:
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {ACHIEVEMENT_DEFINITIONS.map((a) => (
              <li key={a.key} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-sm">
                <span className="font-semibold">{a.name}</span> <span className="text-fg-subtle">· +{a.xpReward} XP</span>
                <p className="text-fg-muted">{a.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
            <Keyboard className="size-5 text-cyan" /> Controls
          </h2>
          <ul className="mt-4 space-y-2 text-fg-muted">
            <li><b className="text-fg">← / →</b> or the arrows and thumbnails — switch between the photos of the place (up to 5)</li>
            <li><b className="text-fg">Mouse wheel / + −</b> — zoom the photo · <b className="text-fg">drag</b> — pan when zoomed · <b className="text-fg">double-click</b> — quick zoom</li>
            <li><b className="text-fg">Click the map</b> — place or move your marker (hover the map to enlarge it on desktop)</li>
            <li><b className="text-fg">Space / Enter</b> — make your guess, then continue to the next round</li>
          </ul>
        </section>

        <section>
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
            <Shield className="size-5 text-cyan" /> Fair play
          </h2>
          <p className="mt-3 text-fg-muted">
            The answer never leaves the server before you guess — even the photo is streamed through our server so its file name
            can&apos;t give the location away. Each round accepts exactly one guess, and leaderboards are built only from games
            stored in the database.
          </p>
        </section>

        <section id="credits" className="scroll-mt-24">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
            <MapPin className="size-5 text-cyan" /> Photo & map credits
          </h2>
          <p className="mt-3 text-fg-muted">
            All location photographs come from{" "}
            <a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer" className="text-cyan hover:underline">
              Wikimedia Commons
            </a>{" "}
            and are used under their individual free licenses (CC BY, CC BY-SA, CC0, public domain and similar). The author, license
            and a link to the original file are shown after every round. Map tiles © Esri; map data © Esri, HERE, Garmin and OpenStreetMap contributors.
          </p>
        </section>

        <div className="flex justify-center pt-4">
          <StartPlayingButton />
        </div>
      </div>
    </div>
  );
}
