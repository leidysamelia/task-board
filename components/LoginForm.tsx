"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";

export function LoginForm() {
  const t = useT();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError(t("auth.invalidCredentials"));
        setSubmitting(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(t("auth.invalidCredentials"));
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-sm flex-col gap-3 rounded-xl border p-6"
      style={{
        borderColor: "var(--border)",
        background: "var(--surface)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <h1 className="text-[15px] font-semibold">{t("auth.loginTitle")}</h1>

      {error && (
        <div
          className="rounded-md px-3 py-2 text-[13px]"
          style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
          role="alert"
        >
          {error}
        </div>
      )}

      <label className="flex flex-col gap-1 text-[13px]" style={{ color: "var(--muted)" }}>
        {t("auth.email")}
        <input
          type="email"
          required
          autoFocus
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-md border px-2.5 py-1.5 text-[13px]"
          style={{ borderColor: "var(--border)", background: "var(--surface-2)", color: "var(--text)" }}
        />
      </label>

      <label className="flex flex-col gap-1 text-[13px]" style={{ color: "var(--muted)" }}>
        {t("auth.password")}
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-md border px-2.5 py-1.5 text-[13px]"
          style={{ borderColor: "var(--border)", background: "var(--surface-2)", color: "var(--text)" }}
        />
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="mt-1 rounded-md px-3 py-1.5 text-[13px] font-medium"
        style={{
          background: "var(--accent)",
          color: "var(--accent-fg)",
          opacity: submitting ? 0.7 : 1,
        }}
      >
        {submitting ? t("auth.submitting") : t("auth.submit")}
      </button>
    </form>
  );
}
