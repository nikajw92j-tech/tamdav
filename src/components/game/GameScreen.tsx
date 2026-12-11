"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CircleHelp, Clock, Map as MapIcon, MapPin, Maximize2, Minimize2, Volume2, VolumeX, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useSound } from "@/components/providers/SoundProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { GuessMap } from "@/components/map/GuessMap";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, ErrorState } from "@/components/ui/primitives";
import { LogoMark } from "@/components/ui/Logo";
import { ApiClientError, api, errorMessage } from "@/lib/client/api";
import { MODE_LABELS } from "@/lib/constants";
import type { LatLng } from "@/lib/geo";
import { cn, formatDuration } from "@/lib/utils";
import type { GameDetail, GuessResponse, RoundState } from "@/types/api";
import { AnimatedNumber } from "./AnimatedNumber";
import { PhotoGallery } from "./PhotoGallery";
import { RoundResultPanel } from "./RoundResultPanel";
import { TUTORIAL_KEY, Tutorial } from "./Tutorial";

type Phase = "loading" | "playing" | "submitting" | "revealed" | "error";

export function GameScreen() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const sound = useSound();
  const { refresh: refreshUser } = useAuth();

  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState<GameDetail | null>(null);
  const [round, setRound] = useState<RoundState | null>(null);
  const [guess, setGuess] = useState<LatLng | null>(null);
  const [reveal, setReveal] = useState<GuessResponse | null>(null);
  const [mapBig, setMapBig] = useState(false); // desktop: enlarged map
  const [mapHover, setMapHover] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false); // mobile: map sheet
  const [now, setNow] = useState(() => Date.now());
  const [tutorial, setTutorial] = useState(false);
  const [confirmQuit, setConfirmQuit] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  const resultsUrl = `/play/${id}/results`;

  const loadRound = useCallback(async () => {
    setGuess(null);
    setReveal(null);
    setSheetOpen(false);
    setMapBig(false);
    try {
      const { round } = await api<{ round: RoundState }>(`/api/games/${id}/round`);
      setRound(round);
      setPhase("playing");
    } catch (err) {
      if (err instanceof ApiClientError && (err.code === "GAME_COMPLETE" || err.code === "GAME_NOT_ACTIVE")) {
        router.replace(resultsUrl);
        return;
      }
      setError(errorMessage(err));
      setPhase("error");
    }
  }, [id, router, resultsUrl]);

  const init = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const { game } = await api<{ game: GameDetail }>(`/api/games/${id}`);
      setGame(game);
      if (game.status !== "active") {
        router.replace(game.roundsCompleted > 0 ? resultsUrl : "/dashboard");
        return;
      }
      await loadRound();
    } catch (err) {
      setError(errorMessage(err));
      setPhase("error");
    }
  }, [id, loadRound, router, resultsUrl]);

  // Initial load on mount; the tutorial flag lives in localStorage, which only exists after hydration.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetches the game from the API
    void init();
    if (!localStorage.getItem(TUTORIAL_KEY)) setTutorial(true);
  }, [init]);

  // Round timer (display only — the server records the real time taken).
  useEffect(() => {
    if (phase !== "playing") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const placeGuess = useCallback(
    (p: LatLng) => {
      if (phase !== "playing") return;
      setGuess(p);
      sound.play("pin");
    },
    [phase, sound],
  );

  const submit = useCallback(async () => {
    if (!round || phase !== "playing" || submitting.current) return;
    if (!guess) {
      toast.error("Place your marker first", "Click on the map where you think this photo was taken.");
      setSheetOpen(true);
      return;
    }
    submitting.current = true;
    setPhase("submitting");
    sound.play("guess");
    try {
      const data = await api<GuessResponse>(`/api/games/${id}/guess`, {
        json: { roundNumber: round.roundNumber, lat: guess.lat, lng: guess.lng },
      });
      setReveal(data);
      setGame((g) => (g ? { ...g, ...data.game, rounds: [...g.rounds, data.result] } : g));
      setPhase("revealed");
      setSheetOpen(false);
      setTimeout(() => sound.play(data.result.score >= 3500 ? "reveal-good" : data.result.score >= 1500 ? "reveal-ok" : "reveal-bad"), 450);
      data.newAchievements.forEach((a, i) =>
        setTimeout(() => {
          sound.play("achievement");
          toast.show({ kind: "achievement", title: a.name, description: `${a.description} +${a.xpReward} XP` }, 6000);
        }, 1400 + i * 900),
      );
      if (data.level.after > data.level.before) {
        setTimeout(() => toast.show({ kind: "success", title: `Level up! You're now level ${data.level.after}` }, 5000), 1000);
      }
      void refreshUser();
    } catch (err) {
      if (err instanceof ApiClientError && (err.code === "ALREADY_GUESSED" || err.code === "ROUND_MISMATCH")) {
        toast.info("This round was already submitted", "Syncing with the server…");
        await init();
      } else if (err instanceof ApiClientError && err.code === "GAME_EXPIRED") {
        toast.error("This game has expired", "Games expire after 24 hours of inactivity.");
        router.replace(game && game.roundsCompleted > 0 ? resultsUrl : "/play");
      } else {
        toast.error("Couldn't submit your guess", errorMessage(err));
        setPhase("playing");
      }
    } finally {
      submitting.current = false;
    }
  }, [round, phase, guess, id, toast, sound, refreshUser, init, router, resultsUrl, game]);

  const next = useCallback(async () => {
    if (!reveal) return;
    sound.play("click");
    if (reveal.isGameOver) {
      router.push(resultsUrl);
      return;
    }
    setBusy(true);
    await loadRound();
    setBusy(false);
  }, [reveal, router, resultsUrl, loadRound, sound]);

  const finish = useCallback(async () => {
    setBusy(true);
    try {
      const { game: g } = await api<{ game: GameDetail & { newAchievements: GuessResponse["newAchievements"] } }>(`/api/games/${id}/finish`, {
        method: "POST",
      });
      g.newAchievements?.forEach((a) => toast.show({ kind: "achievement", title: a.name, description: a.description }, 6000));
      router.push(g.roundsCompleted > 0 ? resultsUrl : "/play");
    } catch (err) {
      toast.error("Couldn't end the game", errorMessage(err));
      setBusy(false);
      setConfirmQuit(false);
    }
  }, [id, router, resultsUrl, toast]);

  // Keyboard shortcuts: Space / Enter to guess or continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tutorial || confirmQuit) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (e.code === "Space" || e.code === "Enter") {
        if (phase === "playing" && guess) {
          e.preventDefault();
          void submit();
        } else if (phase === "revealed" && !busy) {
          e.preventDefault();
          void next();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, guess, submit, next, busy, tutorial, confirmQuit]);

  if (phase === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
        <ErrorState message={error ?? "Something went wrong."} onRetry={init} className="max-w-md" />
        <ButtonLink href="/play" variant="ghost">
          Back to game modes
        </ButtonLink>
      </div>
    );
  }

  const isPractice = game?.mode === "practice";
  const revealed = phase === "revealed" && reveal;
  const totalRounds = round?.totalRounds ?? game?.totalRounds ?? null;
  const roundNumber = revealed ? reveal.result.roundNumber : round?.roundNumber ?? 1;
  const totalScore = revealed ? reveal.game.totalScore : game?.totalScore ?? 0;
  const elapsed = round ? now - new Date(round.startedAt).getTime() : 0;
  const mapExpanded = mapBig || mapHover;

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink-950 text-fg">
      {/* Photo */}
      <div className="absolute inset-0">
        {round ? (
          <PhotoGallery
            key={`${round.gameId}:${round.roundNumber}`}
            urls={round.imageUrls?.length ? round.imageUrls : [round.imageUrl]}
            alt={`Round ${round.roundNumber} location photo`}
          />
        ) : (
          <div className="skeleton size-full !rounded-none" />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/60 to-transparent" />
      </div>

      {/* HUD */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setConfirmQuit(true)}
            className="flex items-center gap-2 rounded-2xl border border-white/10 bg-ink-950/70 py-1.5 pl-1.5 pr-3 backdrop-blur transition hover:bg-ink-900"
            aria-label="Quit game"
          >
            <LogoMark className="size-7" />
            <X className="size-4 text-fg-muted" />
          </button>
          {game && (
            <Badge tone="cyan" className="hidden sm:inline-flex">
              {MODE_LABELS[game.mode]}
              {game.filter.continent ? ` · ${game.filter.continent}` : ""}
              {game.filter.country ? ` · ${game.filter.country}` : ""}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded-2xl border border-white/10 bg-ink-950/70 p-1.5 backdrop-blur">
          <HudStat label="Round" value={totalRounds ? `${roundNumber} / ${totalRounds}` : `${roundNumber}`} />
          <span className="h-8 w-px bg-white/10" />
          <HudStat label="Score" value={<AnimatedNumber value={totalScore} duration={0.8} />} />
          <span className="hidden h-8 w-px bg-white/10 sm:block" />
          <HudStat
            className="hidden sm:block"
            label="Time"
            value={
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5 text-fg-subtle" />
                {formatDuration(revealed && reveal.result.timeTakenMs !== null ? reveal.result.timeTakenMs : elapsed)}
              </span>
            }
          />
        </div>

        <div className="flex items-center gap-1.5">
          <IconButton label={sound.enabled ? "Mute sound effects" : "Unmute sound effects"} onClick={sound.toggle}>
            {sound.enabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </IconButton>
          <IconButton label="How to play" onClick={() => setTutorial(true)}>
            <CircleHelp className="size-4" />
          </IconButton>
        </div>
      </header>

      {/* Desktop guess map */}
      <AnimatePresence>
        {!revealed && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-6 right-6 z-30 hidden flex-col items-stretch gap-2 md:flex"
            onMouseEnter={() => setMapHover(true)}
            onMouseLeave={() => setMapHover(false)}
          >
            <div
              className={cn(
                "relative overflow-hidden rounded-2xl border border-white/15 shadow-2xl shadow-black/60 transition-all duration-300 ease-out",
                mapExpanded ? "h-[min(62vh,520px)] w-[min(52vw,760px)]" : "h-[270px] w-[400px]",
              )}
            >
              <GuessMap guess={guess} onGuess={placeGuess} interactive={phase === "playing"} />
              <button
                onClick={() => setMapBig((b) => !b)}
                className="absolute right-2 top-2 z-[500] rounded-lg border border-white/10 bg-ink-950/80 p-1.5 text-fg-muted backdrop-blur hover:text-fg"
                aria-label={mapBig ? "Shrink map" : "Keep map enlarged"}
                title={mapBig ? "Shrink map" : "Keep map enlarged"}
              >
                {mapBig ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            </div>
            <Button
              size="lg"
              onClick={submit}
              disabled={!guess || phase !== "playing"}
              loading={phase === "submitting"}
              icon={<MapPin className="size-4" />}
            >
              {guess ? "MAKE YOUR GUESS" : "PLACE YOUR MARKER ON THE MAP"}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile controls */}
      {!revealed && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex gap-2 p-3 md:hidden">
          <Button variant="secondary" size="lg" className="flex-1 bg-ink-950/80 backdrop-blur" onClick={() => setSheetOpen(true)} icon={<MapIcon className="size-4" />}>
            {guess ? "Adjust guess" : "Open map"}
          </Button>
          <Button size="lg" className="flex-1" onClick={submit} disabled={!guess || phase !== "playing"} loading={phase === "submitting"}>
            GUESS
          </Button>
        </div>
      )}
      <AnimatePresence>
        {sheetOpen && !revealed && (
          <motion.div
            className="absolute inset-0 z-40 flex flex-col justify-end bg-black/50 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.target === e.currentTarget && setSheetOpen(false)}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="flex h-[78vh] flex-col overflow-hidden rounded-t-3xl border-t border-white/10 bg-ink-900"
            >
              <div className="flex items-center justify-between px-4 py-3">
                <p className="text-sm font-medium">{guess ? "Marker placed — tap to move it" : "Tap the map to place your marker"}</p>
                <button onClick={() => setSheetOpen(false)} className="rounded-lg p-1.5 text-fg-muted" aria-label="Close map">
                  <X className="size-5" />
                </button>
              </div>
              <div className="relative flex-1">
                <GuessMap guess={guess} onGuess={placeGuess} interactive={phase === "playing"} />
              </div>
              <div className="p-3">
                <Button size="lg" className="w-full" onClick={submit} disabled={!guess || phase !== "playing"} loading={phase === "submitting"} icon={<MapPin className="size-4" />}>
                  MAKE YOUR GUESS
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Round result: full-screen map + result card */}
      <AnimatePresence>
        {revealed && (
          <motion.div
            key={`reveal-${reveal.result.roundNumber}`}
            className="absolute inset-0 z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            <GuessMap
              interactive={false}
              pairs={[
                {
                  guess: reveal.result.guess,
                  actual: { lat: reveal.result.location.latitude, lng: reveal.result.location.longitude },
                },
              ]}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[600] flex justify-center sm:px-6">
              <RoundResultPanel
                data={reveal}
                totalRounds={totalRounds}
                onNext={next}
                loadingNext={busy}
                onFinishPractice={isPractice ? finish : undefined}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Tutorial open={tutorial} onClose={() => setTutorial(false)} />
      <ConfirmDialog
        open={confirmQuit}
        title={isPractice ? "End practice session?" : "Quit this game?"}
        description={
          isPractice
            ? "Your practice rounds will be saved to your history. Practice never affects the leaderboard."
            : game?.mode === "daily"
              ? "Quitting forfeits today's official daily attempt. Your completed rounds are kept, but the game won't be ranked."
              : "The game will be marked as abandoned and won't count towards the leaderboard."
        }
        confirmLabel={isPractice ? "End session" : "Quit game"}
        tone={isPractice ? "primary" : "danger"}
        loading={busy}
        onConfirm={finish}
        onCancel={() => setConfirmQuit(false)}
      />
    </div>
  );
}

function HudStat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-16 px-2.5 text-center", className)}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">{label}</p>
      <p className="font-display text-sm font-bold tabular-nums sm:text-base">{value}</p>
    </div>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-xl border border-white/10 bg-ink-950/70 p-2.5 text-fg-muted backdrop-blur transition hover:bg-ink-900 hover:text-fg"
    >
      {children}
    </button>
  );
}
