"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const inputBase =
  "w-full rounded-xl border bg-ink-900/80 px-3.5 text-sm text-fg placeholder:text-fg-subtle transition focus:outline-none focus:ring-2 disabled:opacity-60";

export function inputClasses(error?: string) {
  return cn(
    inputBase,
    "h-11",
    error ? "border-danger/60 focus:ring-danger/30" : "border-white/10 focus:border-accent/60 focus:ring-accent/25",
  );
}

interface FieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

export function Field({ label, error, hint, className, type, ...rest }: FieldProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className={cn(inputClasses(error), isPassword && "pr-11")}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-fg-subtle hover:text-fg"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-xs text-fg-subtle">{hint}</p>
      )}
    </div>
  );
}

export function TextArea({ label, error, className, ...rest }: Omit<ComponentProps<"textarea">, "id"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <textarea
        id={id}
        className={cn(inputBase, "min-h-24 py-2.5", error ? "border-danger/60 focus:ring-danger/30" : "border-white/10 focus:border-accent/60 focus:ring-accent/25")}
        {...rest}
      />
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  );
}

export function SelectField({
  label,
  error,
  className,
  children,
  ...rest
}: Omit<ComponentProps<"select">, "id"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      <select id={id} className={cn(inputClasses(error), "appearance-none bg-ink-900")} {...rest}>
        {children}
      </select>
      {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  );
}
