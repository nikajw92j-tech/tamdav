"use client";

import { MapPinned, Pencil, Plus, Search, Trash } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Modal";
import { Badge, Card, EmptyState, ErrorState, Pagination, Skeleton } from "@/components/ui/primitives";
import { api, errorMessage } from "@/lib/client/api";
import { useApiQuery } from "@/lib/client/useApiQuery";
import { CONTINENTS } from "@/lib/constants";
import { cn, flagEmoji, formatNumber, thumbUrl } from "@/lib/utils";
import type { AdminLocation, Paginated } from "@/types/api";
import { LocationForm } from "./LocationForm";

const PAGE_SIZE = 15;

export function AdminLocations() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [continent, setContinent] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminLocation | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<AdminLocation | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Debounce the search box.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (query) params.set("q", query);
  if (continent) params.set("continent", continent);
  if (status) params.set("status", status);
  const { data, error, reload: load } = useApiQuery<Paginated<AdminLocation>>(`/api/admin/locations?${params}`);

  const toggleActive = async (l: AdminLocation) => {
    setBusy(l.id);
    try {
      await api(`/api/admin/locations/${l.id}`, { method: "PATCH", json: { isActive: !l.isActive } });
      toast.success(l.isActive ? "Location deactivated" : "Location activated", l.name);
      load();
    } catch (err) {
      toast.error("Update failed", errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(deleting.id);
    try {
      const res = await api<{ deleted: boolean; deactivated: boolean }>(`/api/admin/locations/${deleting.id}`, { method: "DELETE" });
      toast.success(
        res.deleted ? "Location deleted" : "Location deactivated",
        res.deactivated ? "It has been played before, so it was deactivated to keep game history intact." : deleting.name,
      );
      setDeleting(null);
      load();
    } catch (err) {
      toast.error("Delete failed", errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap gap-2">
          <label className="relative min-w-56 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search name or country"
              aria-label="Search locations"
              className="h-10 w-full rounded-xl border border-white/10 bg-ink-900 pl-9 pr-3 text-sm placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none"
            />
          </label>
          <select
            value={continent}
            onChange={(e) => {
              setContinent(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by continent"
            className="h-10 rounded-xl border border-white/10 bg-ink-900 px-3 text-sm"
          >
            <option value="">All continents</option>
            {CONTINENTS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="h-10 rounded-xl border border-white/10 bg-ink-900 px-3 text-sm"
          >
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setFormOpen(true);
          }}
          icon={<Plus className="size-4" />}
        >
          Add location
        </Button>
      </div>

      <Card className="overflow-hidden">
        {error ? (
          <ErrorState message={error} onRetry={load} className="m-6" />
        ) : !data ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : data.items.length === 0 ? (
          <EmptyState icon={<MapPinned className="size-6" />} title="No locations found" description="Try a different search, or add a new location." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-white/[0.06] bg-white/[0.02] text-left text-[11px] uppercase tracking-wider text-fg-subtle">
                <tr>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-3 py-3 font-semibold">Region</th>
                  <th className="px-3 py-3 font-semibold">Category</th>
                  <th className="px-3 py-3 text-right font-semibold">Plays</th>
                  <th className="px-3 py-3 text-right font-semibold">Avg. score</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {data.items.map((l) => (
                  <tr key={l.id} className={cn(!l.isActive && "opacity-60")}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                        <img src={thumbUrl(l.imageUrl)} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" loading="lazy" referrerPolicy="no-referrer" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.name}</p>
                          <p className="text-xs tabular-nums text-fg-subtle">
                            {l.latitude.toFixed(3)}, {l.longitude.toFixed(3)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p>
                        {flagEmoji(l.countryCode)} {l.country}
                      </p>
                      <p className="text-xs text-fg-subtle">{l.continent}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p>{l.category}</p>
                      <p className="text-xs capitalize text-fg-subtle">{l.difficulty}</p>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{l.timesPlayed}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{l.averageScore === null ? "—" : formatNumber(l.averageScore)}</td>
                    <td className="px-3 py-3">
                      <button
                        onClick={() => toggleActive(l)}
                        disabled={busy === l.id}
                        className="disabled:opacity-50"
                        aria-label={l.isActive ? `Deactivate ${l.name}` : `Activate ${l.name}`}
                        title="Click to toggle"
                      >
                        <Badge tone={l.isActive ? "success" : "neutral"}>{l.isActive ? "Active" : "Inactive"}</Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(l);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit ${l.name}`}
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleting(l)} aria-label={`Delete ${l.name}`} className="hover:!text-danger">
                          <Trash className="size-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}

      <LocationForm
        open={formOpen}
        location={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void load();
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title={`Delete ${deleting?.name ?? "location"}?`}
        description={
          deleting && deleting.timesPlayed > 0
            ? "This location has been played, so it will be deactivated instead of deleted to preserve game history."
            : "This permanently removes the location. This can't be undone."
        }
        confirmLabel={deleting && deleting.timesPlayed > 0 ? "Deactivate" : "Delete"}
        loading={!!deleting && busy === deleting.id}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
