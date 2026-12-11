import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

const SOCIAL = [
  {
    label: "GitHub",
    href: "https://github.com",
    path: "M12 .5a11.5 11.5 0 0 0-3.64 22.42c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z",
  },
  {
    label: "X",
    href: "https://x.com",
    path: "M18.9 2H22l-6.77 7.74L23.2 22h-6.24l-4.89-6.39L6.48 22H3.36l7.24-8.28L2.8 2h6.4l4.42 5.84L18.9 2Zm-1.1 18.13h1.73L7.27 3.78H5.42L17.8 20.13Z",
  },
  {
    label: "Discord",
    href: "https://discord.com",
    path: "M20.32 4.37A19.8 19.8 0 0 0 15.4 2.8l-.24.48a18.3 18.3 0 0 1 4.37 1.37 16.4 16.4 0 0 0-15.06 0A18.3 18.3 0 0 1 8.84 3.28L8.6 2.8a19.8 19.8 0 0 0-4.92 1.57C.56 9.04-.28 13.6.14 18.1a19.9 19.9 0 0 0 6.03 3.04l.48-.65a13 13 0 0 1-2.04-.98l.5-.38a14.2 14.2 0 0 0 13.78 0l.5.38c-.65.38-1.33.71-2.04.98l.48.65a19.9 19.9 0 0 0 6.03-3.04c.5-5.2-.84-9.72-3.54-13.73ZM8.02 15.33c-1.18 0-2.15-1.08-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.34-.95 2.42-2.15 2.42Zm7.96 0c-1.18 0-2.15-1.08-2.15-2.42s.95-2.42 2.15-2.42 2.17 1.09 2.15 2.42c0 1.34-.95 2.42-2.15 2.42Z",
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-white/[0.06] bg-ink-950/60">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-fg-muted">
            A geography guessing game built on real, openly licensed photographs from around the world.
          </p>
          <div className="mt-5 flex gap-2">
            {SOCIAL.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.label}
                className="rounded-xl border border-white/10 p-2.5 text-fg-muted transition hover:border-accent/40 hover:text-fg"
              >
                <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
                  <path d={s.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>
        <FooterCol title="Play" links={[["Game modes", "/play"], ["Daily Challenge", "/daily"], ["Practice", "/play?mode=practice"], ["Leaderboard", "/leaderboard"]]} />
        <FooterCol title="Account" links={[["Dashboard", "/dashboard"], ["Profile", "/profile"], ["Sign in", "/login"], ["Create account", "/register"]]} />
        <FooterCol title="About" links={[["How to play", "/how-to-play"], ["Scoring", "/how-to-play#scoring"], ["Photo credits", "/how-to-play#credits"]]} />
      </div>
      <div className="border-t border-white/[0.06]">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-fg-subtle sm:flex-row sm:justify-between sm:px-6">
          <p>© WHERE AM I? All rights reserved.</p>
          <p>
            Photos via Wikimedia Commons under their respective licenses · Map data © OpenStreetMap contributors
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <div>
      <p className="label mb-3">{title}</p>
      <ul className="space-y-2">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="text-sm text-fg-muted transition hover:text-fg">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
