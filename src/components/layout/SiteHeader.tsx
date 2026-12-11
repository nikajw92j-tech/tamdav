"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, LayoutDashboard, LogOut, Menu, Shield, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Avatar } from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { levelFromXp } from "@/lib/xp";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/play", label: "Play" },
  { href: "/daily", label: "Daily Challenge" },
  { href: "/leaderboard", label: "Leaderboard" },
  { href: "/how-to-play", label: "How to Play" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- close menus on navigation
  useEffect(() => { setMobileOpen(false); setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const signOut = async () => {
    await logout();
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <Logo href={user ? "/dashboard" : "/"} />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition",
                isActive(n.href) ? "bg-white/[0.06] text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              {n.label}
            </Link>
          ))}
          {user?.role === "admin" && (
            <Link
              href="/admin"
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition",
                isActive("/admin") ? "bg-white/[0.06] text-fg" : "text-fg-muted hover:text-fg",
              )}
            >
              Admin
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {loading ? (
            <div className="skeleton h-9 w-28" />
          ) : user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-3 transition hover:border-white/20"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar avatar={user.avatar} username={user.username} size="sm" />
                <span className="hidden text-sm font-medium sm:block">{user.username}</span>
                <span className="hidden rounded-md bg-accent/15 px-1.5 text-[11px] font-bold text-[#8db6ff] sm:block">
                  Lv {levelFromXp(user.xp)}
                </span>
                <ChevronDown className="size-4 text-fg-subtle" />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    role="menu"
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-white/10 bg-ink-850 p-1.5 shadow-2xl"
                  >
                    <MenuLink href="/dashboard" icon={<LayoutDashboard className="size-4" />}>Dashboard</MenuLink>
                    <MenuLink href="/profile" icon={<UserRound className="size-4" />}>Profile</MenuLink>
                    {user.role === "admin" && <MenuLink href="/admin" icon={<Shield className="size-4" />}>Admin dashboard</MenuLink>}
                    <div className="my-1 h-px bg-white/[0.06]" />
                    <button
                      onClick={signOut}
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-fg-muted transition hover:bg-white/[0.05] hover:text-fg"
                    >
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                Sign in
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Get started
              </ButtonLink>
            </>
          )}
          <button
            className="rounded-lg p-2 text-fg-muted hover:bg-white/5 hover:text-fg md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-white/[0.06] md:hidden"
            aria-label="Mobile"
          >
            <div className="flex flex-col gap-1 px-4 py-3">
              {[...NAV, ...(user?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []), ...(!user ? [{ href: "/login", label: "Sign in" }] : [])].map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn("rounded-xl px-3 py-2.5 text-sm font-medium", isActive(n.href) ? "bg-white/[0.06] text-fg" : "text-fg-muted")}
                >
                  {n.label}
                </Link>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      role="menuitem"
      className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-fg-muted transition hover:bg-white/[0.05] hover:text-fg"
    >
      {icon}
      {children}
    </Link>
  );
}
