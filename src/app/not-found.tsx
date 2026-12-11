import { Compass } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="relative mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-6 py-24 text-center">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(circle,black,transparent_70%)]" />
      <div className="relative">
        <div className="mx-auto inline-flex rounded-3xl bg-gradient-to-br from-accent/25 to-cyan/10 p-5 text-cyan">
          <Compass className="size-10" />
        </div>
        <p className="label mt-8 !text-cyan">Error 404 · 0 points</p>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight sm:text-5xl">You&apos;re way off the map.</h1>
        <p className="mt-4 text-fg-muted">
          The page you&apos;re looking for doesn&apos;t exist — or it moved somewhere we can&apos;t guess either.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/" size="lg">
            Back to home
          </ButtonLink>
          <ButtonLink href="/play" variant="secondary" size="lg">
            Play a game
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
