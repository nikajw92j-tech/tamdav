import Link from "next/link";
import { cn } from "@/lib/utils";

/** The WHERE AM I? mark: a location pin inside a meridian ring. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <defs>
        <linearGradient id="wai-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7bff" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="url(#wai-g)" strokeWidth="1.5" opacity=".55" />
      <ellipse cx="16" cy="16" rx="6.5" ry="14.5" fill="none" stroke="url(#wai-g)" strokeWidth="1.2" opacity=".35" />
      <path d="M1.5 16h29" stroke="url(#wai-g)" strokeWidth="1.2" opacity=".35" />
      <path
        d="M16 6.5c-3.6 0-6.5 2.8-6.5 6.4 0 4.6 5.4 10.4 6 11a.7.7 0 0 0 1 0c.6-.6 6-6.4 6-11 0-3.6-2.9-6.4-6.5-6.4Z"
        fill="url(#wai-g)"
      />
      <circle cx="16" cy="12.9" r="2.4" fill="#070b15" />
    </svg>
  );
}

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="WHERE AM I? home">
      <LogoMark className="transition-transform duration-300 group-hover:rotate-12" />
      <span className="font-display text-[15px] font-bold tracking-[0.08em] text-fg">
        WHERE AM <span className="text-gradient">I?</span>
      </span>
    </Link>
  );
}
