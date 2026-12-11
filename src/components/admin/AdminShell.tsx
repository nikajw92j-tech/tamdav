"use client";

import { ChartLine, LayoutDashboard, MapPinned, ShieldAlert, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/locations", label: "Locations", icon: MapPinned },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: ChartLine },
];

/**
 * Client-side gate for the admin UI. This only hides the interface — every
 * /api/admin/* route independently verifies the admin role on the server.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="mt-8 h-96 w-full !rounded-3xl" />
      </div>
    );
  }
  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-28 text-center">
        <ShieldAlert className="size-12 text-danger" />
        <h1 className="mt-5 font-display text-2xl font-bold">Administrators only</h1>
        <p className="mt-2 text-fg-muted">You don&apos;t have permission to view the admin dashboard.</p>
        <ButtonLink href="/dashboard" className="mt-6">
          Back to dashboard
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="label !text-cyan">Admin</p>
          <h1 className="font-display text-3xl font-bold tracking-tight">Control center</h1>
        </div>
        <nav className="flex gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-ink-900/80 p-1" aria-label="Admin sections">
          {TABS.map((t) => {
            const active = t.href === "/admin" ? pathname === "/admin" : pathname.startsWith(t.href);
            return (
              <Link
                key={t.href}
                href={t.href}
                className={cn(
                  "flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-medium transition",
                  active ? "bg-accent text-white" : "text-fg-muted hover:text-fg",
                )}
              >
                <t.icon className="size-4" />
                {t.label}
              </Link>
            );
          })}
        </nav>
      </div>
      {children}
    </div>
  );
}
