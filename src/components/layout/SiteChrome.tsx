"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { SiteHeader } from "./SiteHeader";

/** Hides the site header/footer on the immersive gameplay screen. */
export function SiteChrome({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const pathname = usePathname();
  const immersive = /^\/play\/[^/]+\/?$/.test(pathname);
  if (immersive) return <>{children}</>;
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      {footer}
    </>
  );
}
