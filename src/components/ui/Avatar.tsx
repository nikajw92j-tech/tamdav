"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Gradient presets for generated avatars. */
export const AVATAR_GRADIENTS: Record<string, string> = {
  aurora: "from-[#2f7bff] to-[#22d3ee]",
  ocean: "from-[#0ea5e9] to-[#1e3a8a]",
  ember: "from-[#f97316] to-[#e11d48]",
  forest: "from-[#10b981] to-[#065f46]",
  dusk: "from-[#8b5cf6] to-[#1e1b4b]",
  glacier: "from-[#a5f3fc] to-[#3b82f6]",
  sunset: "from-[#fbbf24] to-[#db2777]",
  orbit: "from-[#64748b] to-[#0f172a]",
};

const SIZES = { xs: "size-6 text-[10px]", sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-16 text-xl", xl: "size-24 text-3xl" };

export function Avatar({
  avatar,
  username,
  size = "md",
  className,
}: {
  avatar?: string | null;
  username: string;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const initials = username.replace(/[^A-Za-z0-9]/g, "").slice(0, 2).toUpperCase() || "?";
  const isUrl = !!avatar && avatar.startsWith("https://") && !broken;
  const preset = avatar?.startsWith("preset:") ? avatar.slice(7) : "aurora";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-display font-bold text-white ring-1 ring-white/15",
        !isUrl && "bg-gradient-to-br",
        !isUrl && (AVATAR_GRADIENTS[preset] ?? AVATAR_GRADIENTS.aurora),
        SIZES[size],
        className,
      )}
      aria-label={`${username}'s avatar`}
      role="img"
    >
      {isUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary user-provided https URL
        <img src={avatar!} alt="" className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        initials
      )}
    </span>
  );
}
