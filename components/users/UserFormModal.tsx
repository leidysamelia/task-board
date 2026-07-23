"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n/context";
import { ROLE_LABEL_KEY } from "./RoleChip";

export type UserFormValues = {
  name: string;
  email: string;
  password?: string;
  role: string;
};

export function UserFormModal({
  mode,
  roles,
  initial,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  roles: string[];
  initial?: { name: string; email: string; role: string };
  onClose: () => void;
  onSubmit: (values: UserFormValues) => Promise<void>;
}) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [password, setPassword] = useState("");
  // Defaults to the least-privileged role available, never the first entry
  // in the list — accidentally leaving the selector untouched must not
  // create a new admin.
  const [role, setRole] = useState(
    initial?.role ?? (roles.includes("USER") ? "USER" : (roles[0] ?? "USER"))
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) return;
    if (mode === "create" && password.length < 8) {
      setError(t("errors.saveFailed"));
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        name: trimmedName,
        email: trimmedEmail,
        ...(mode === "create" ? { password } : {}),
        role,
      });
    } catch {
      setError(t("errors.saveFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: "rgba(0,0,0,0.4)" }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-md flex-col gap-4 rounded-xl border p-5"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-card-active)",
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">
            {mode === "create" ? t("users.newUserTitle") : t("users.editUserTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("users.close")}
            className="rounded-md px-1.5 py-1 text-sm hover:opacity-70"
            style={{ color: "var(--muted)" }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {error && (
            <div
              className="rounded-md px-3 py-2 text-[13px]"
              style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
              {t("users.name")}
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
              {t("users.colEmail")}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </div>

          {mode === "create" && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
                {t("users.password")}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
                style={{ borderColor: "var(--border)", background: "var(--bg)" }}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
              {t("users.role")}
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="rounded-md border px-2.5 py-1.5 text-[13px]"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {t(ROLE_LABEL_KEY[r] ?? "users.roleUser")}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-2.5 py-1.5 text-[12px]"
              style={{ color: "var(--muted)" }}
            >
              {t("users.cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md px-3 py-1.5 text-[12px] font-medium"
              style={{
                background: "var(--accent)",
                color: "var(--accent-fg)",
                opacity: submitting ? 0.7 : 1,
              }}
            >
              {t("users.save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
