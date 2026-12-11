"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { api, errorMessage, fieldErrors } from "@/lib/client/api";
import { registerSchema } from "@/lib/validation";
import { safeNext } from "@/lib/utils";
import type { MeResponse } from "@/types/api";

type Form = { username: string; email: string; password: string; confirmPassword: string };

export function RegisterForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"), "/play");
  const { user, loading, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState<Form>({ username: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) router.replace(next);
  }, [loading, user, next, router]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    // Same Zod schema as the server, for instant feedback. The server validates again.
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        errs[key] ??= issue.message;
      }
      setErrors(errs);
      return;
    }
    setSubmitting(true);
    try {
      const { user } = await api<{ user: MeResponse["user"] }>("/api/auth/register", { json: form });
      setUser(user);
      toast.success("Account created", "Welcome to WHERE AM I? Let's find out how well you know the world.");
      router.replace(next);
      router.refresh();
    } catch (err) {
      const fe = fieldErrors(err);
      const msg = errorMessage(err);
      if (msg.includes("username")) fe.username = msg;
      else if (msg.includes("email")) fe.email = msg;
      setErrors(fe);
      if (!Object.keys(fe).length) setFormError(msg);
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {formError && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger" role="alert">
          {formError}
        </div>
      )}
      <Field label="Username" name="username" autoComplete="username" value={form.username} onChange={set("username")} error={errors.username} hint="3–20 characters: letters, numbers, . _ -" autoFocus />
      <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} error={errors.email} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} error={errors.password} hint="At least 8 characters, including a letter and a number." />
      <Field label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} error={errors.confirmPassword} />
      <Button type="submit" size="lg" className="mt-2 w-full" loading={submitting}>
        CREATE ACCOUNT
      </Button>
      <p className="text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <Link href={`/login${next !== "/play" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-cyan hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
