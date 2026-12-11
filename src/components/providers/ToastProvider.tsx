"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Award, CircleCheck, Info, OctagonAlert, X } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Kind = "success" | "error" | "info" | "achievement";
interface Toast {
  id: number;
  kind: Kind;
  title: string;
  description?: string;
}

interface ToastApi {
  show: (t: Omit<Toast, "id">, durationMs?: number) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
let nextId = 1;

const ICONS = { success: CircleCheck, error: OctagonAlert, info: Info, achievement: Award };
const TONES: Record<Kind, string> = {
  success: "text-success",
  error: "text-danger",
  info: "text-cyan",
  achievement: "text-gold",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (t: Omit<Toast, "id">, durationMs = 4500) => {
      const id = nextId++;
      setToasts((list) => [...list.slice(-3), { ...t, id }]);
      setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss],
  );
  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (title, description) => show({ kind: "success", title, description }),
      error: (title, description) => show({ kind: "error", title, description }, 6000),
      info: (title, description) => show({ kind: "info", title, description }),
    }),
    [show],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[1000] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-6 sm:top-auto sm:items-end"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const Icon = ICONS[t.kind];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                className={cn(
                  "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-ink-800/95 p-4 shadow-2xl shadow-black/40 backdrop-blur",
                  t.kind === "achievement" ? "border-gold/40" : "border-white/10",
                )}
                role={t.kind === "error" ? "alert" : "status"}
              >
                <Icon className={cn("mt-0.5 size-5 shrink-0", TONES[t.kind])} />
                <div className="min-w-0 flex-1">
                  {t.kind === "achievement" && <p className="label !text-gold">Achievement unlocked</p>}
                  <p className="font-medium text-fg">{t.title}</p>
                  {t.description && <p className="mt-0.5 text-sm text-fg-muted">{t.description}</p>}
                </div>
                <button
                  onClick={() => dismiss(t.id)}
                  className="rounded-md p-1 text-fg-subtle transition hover:bg-white/5 hover:text-fg"
                  aria-label="Dismiss notification"
                >
                  <X className="size-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
