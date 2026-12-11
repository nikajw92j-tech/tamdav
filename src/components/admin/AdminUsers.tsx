"use client";

import { Ban, ChartBar, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, ErrorState, Pagination, Skeleton, StatCard } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { cn, formatDate, formatNumber, timeAgo } from "@/lib/utils";
import type { AdminUser, Paginated, ProfileResponse } from "@/types/api";

const PAGE_SIZE = 20;

export function AdminUsers() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ user: AdminUser; action: "suspend" | "unsuspend" | "promote" | "demote" } | null>(null);
  const [viewing, setViewing] = useState<AdminUser | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (query) params.set("q", query);
  const { data, error, reload: load } = useApiQuery<Paginated<AdminUser>>(`/api/admin/users?${params}`);

  const apply = async () => {
    if (!confirm) return;
    const { user, action } = confirm;
    setBusy(user.id);
    const body =
      action === "suspend" ? { suspended: true } : action === "unsuspend" ? { suspended: false } : { role: action === "promote" ? "admin" : "user" };
    try {
      await api(`/api/admin/users/${user.id}`, { method: "PATCH", json: body });
      toast.success("User updated", user.username);
      setConfirm(null);
      load();
    } catch (err) {
      toast.error("Update failed", errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const copy: Record<string, { title: string; desc: string; label: string; tone: "danger" | "primary" }> = {
    suspend: { title: "Suspend this account?", desc: "The player is signed out everywhere, can't sign in and disappears from leaderboards until unsuspended.", label: "Suspend", tone: "danger" },
    unsuspend: { title: "Restore this account?", desc: "The player will be able to sign in and appear on leaderboards again.", label: "Restore", tone: "primary" },
    promote: { title: "Make this user an administrator?", desc: "Admins can manage locations and all user accounts.", label: "Make admin", tone: "danger" },
    demote: { title: "Remove administrator role?", desc: "The user will lose access to the admin dashboard.", label: "Remove admin", tone: "danger" },
  };

  return (
    <div>
      <label className="relative mb-4 block max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search username or email"
          aria-label="Search users"
          className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-3 text-sm placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none"
        />
      </label>

      <Card className="overflow-hidden">
        {error ? (
          <ErrorState message={error} onRetry={load} className="m-6" />
        ) : !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={<Users className="size-6" />} title="No users found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-white/[0.06] bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-3 py-3 font-semibold">Role</th>
                  <th className="px-3 py-3 text-right font-semibold">Games</th>
                  <th className="px-3 py-3 text-right font-semibold">Points</th>
                  <th className="px-3 py-3 text-right font-semibold">Level</th>
                  <th className="px-3 py-3 font-semibold">Joined / active</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {data.items.map((u) => {
                  const self = u.id === me?.id;
                  return (
                    <tr key={u.id} className={cn(u.suspended && "bg-danger/[0.04]")}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar avatar={u.avatar} username={u.username} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {u.username} {self && <span className="text-xs text-cyan">(you)</span>}
                            </p>
                            <p className="truncate text-xs text-fg-subtle">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1">
                          <Badge tone={u.role === "admin" ? "cyan" : "neutral"}>{u.role}</Badge>
                          {u.suspended && <Badge tone="danger">Suspended</Badge>}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{u.gamesPlayed}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{formatNumber(u.totalPoints)}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{u.level}</td>
                      <td className="px-3 py-3 text-xs text-fg-muted">
                        <p>{formatDate(u.createdAt)}</p>
                        <p className="text-fg-subtle">active {timeAgo(u.lastActiveAt)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setViewing(u)} aria-label={`View ${u.username}'s statistics`}>
                            <ChartBar className="size-4" />
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={self || busy === u.id}
                            onClick={() => setConfirm({ user: u, action: u.role === "admin" ? "demote" : "promote" })}
                          >
                            {u.role === "admin" ? "Remove admin" : "Make admin"}
                          </Button>
                          <Button
                            variant={u.suspended ? "secondary" : "ghost"}
                            size="sm"
                            disabled={self || busy === u.id}
                            onClick={() => setConfirm({ user: u, action: u.suspended ? "unsuspend" : "suspend" })}
                            icon={<Ban className="size-4" />}
                            className={u.suspended ? "" : "hover:!text-danger"}
                          >
                            {u.suspended ? "Restore" : "Suspend"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}

      <ConfirmDialog
        open={!!confirm}
        title={confirm ? copy[confirm.action]!.title : ""}
        description={confirm ? `${confirm.user.username}: ${copy[confirm.action]!.desc}` : ""}
        confirmLabel={confirm ? copy[confirm.action]!.label : ""}
        tone={confirm ? copy[confirm.action]!.tone : "danger"}
        loading={!!confirm && busy === confirm.user.id}
        onConfirm={apply}
        onCancel={() => setConfirm(null)}
      />
      <UserStatsModal user={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

function UserStatsModal({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  const { data, error } = useApiQuery<ProfileResponse>(user ? `/api/admin/users/${user.id}` : null);

  return (
    <Modal open={!!user} onClose={onClose} title={user ? `${user.username} · statistics` : ""} description={user?.email} size="lg">
      {error ? (
        <ErrorState message={error} />
      ) : !data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24 !rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Games" value={data.stats.gamesPlayed} />
            <StatCard label="Rounds" value={data.stats.roundsCompleted} />
            <StatCard label="Total points" value={data.stats.totalPoints} />
            <StatCard label="Average" value={data.stats.averageScore} />
            <StatCard label="Best game" value={data.stats.bestGameScore} />
            <StatCard label="Rank" value={data.rank ? `#${data.rank}` : "—"} />
          </div>
          <div>
            <p className="label mb-2">Recent games</p>
            {data.recentGames.length === 0 ? (
              <p className="text-sm text-fg-muted">No completed games.</p>
            ) : (
              <ul className="divide-y divide-white/[0.04] text-sm">
                {data.recentGames.slice(0, 8).map((g) => (
                  <li key={g.id} className="flex justify-between py-2">
                    <span>
                      {g.mode} · <span className="text-fg-subtle">{formatDate(g.completedAt)}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{formatNumber(g.totalScore)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
