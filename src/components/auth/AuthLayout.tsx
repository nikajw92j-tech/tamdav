import type { ReactNode } from "react";
import { showcase } from "@/lib/showcase";

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const photo = showcase("Moraine Lake");
  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">
        <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
        <p className="mt-2 text-fg-muted">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
      <div className="relative hidden h-[560px] overflow-hidden rounded-[2rem] border border-white/10 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element -- remote Commons image with attribution below */}
        <img src={photo.imageUrl} alt={`${photo.name}, ${photo.country}`} className="size-full object-cover" referrerPolicy="no-referrer" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-8">
          <p className="label !text-cyan">Can you tell where this is?</p>
          <p className="mt-2 font-display text-2xl font-semibold">Every photo is a real place. Every guess counts.</p>
          <a href={photo.imageSource} target="_blank" rel="noopener noreferrer" className="mt-4 block text-[11px] text-fg-subtle hover:text-fg-muted">
            Photo: {photo.name}, {photo.country} — {photo.imageAttribution}
          </a>
        </div>
      </div>
    </div>
  );
}
