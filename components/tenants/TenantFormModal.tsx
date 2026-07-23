"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n/context";

export type TenantFormValues = { name: string; slug?: string };

export function TenantFormModal({
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  mode: "create" | "edit";
  initial?: { name: string; slug: string };
  onClose: () => void;
  onSubmit: (values: TenantFormValues) => Promise<void>;
}) {
  const t = useT();
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    if (!trimmedName) return;
    if (mode === "create" && !trimmedSlug) return;

    setSubmitting(true);
    try {
      await onSubmit({
        name: trimmedName,
        ...(mode === "create" ? { slug: trimmedSlug } : {}),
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
            {mode === "create" ? t("tenants.newTenantTitle") : t("tenants.editTenantTitle")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("tenants.close")}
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
              {t("tenants.name")}
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg)" }}
            />
          </div>

          {mode === "create" && (
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.slug")}
              </label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                required
                pattern="^[a-z0-9]+(-[a-z0-9]+)*$"
                className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
                style={{ borderColor: "var(--border)", background: "var(--bg)" }}
              />
              <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                {t("tenants.slugHint")}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-2.5 py-1.5 text-[12px]"
              style={{ color: "var(--muted)" }}
            >
              {t("tenants.cancel")}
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
              {t("tenants.save")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
