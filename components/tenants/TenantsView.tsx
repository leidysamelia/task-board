"use client";

import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { apiFetch } from "@/lib/http";
import type { AdminTenant } from "@/lib/types";
import { TenantFormModal, type TenantFormValues } from "./TenantFormModal";
import { TenantMembersModal } from "./TenantMembersModal";

export function TenantsView() {
  const t = useT();

  const [tenants, setTenants] = useState<AdminTenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [formState, setFormState] = useState<
    { mode: "create" } | { mode: "edit"; tenant: AdminTenant } | null
  >(null);
  const [membersTenant, setMembersTenant] = useState<AdminTenant | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch("/api/tenants");
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (cancelled) return;
        setTenants(data.tenants);
      } catch {
        if (!cancelled) setLoadError(t("tenants.loadFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return tenants;
    return tenants.filter(
      (tn) => tn.name.toLowerCase().includes(needle) || tn.slug.toLowerCase().includes(needle)
    );
  }, [tenants, query]);

  async function handleCreate(values: TenantFormValues) {
    const res = await apiFetch("/api/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) throw new Error("failed");
    const data = await res.json();
    setTenants((prev) => [...prev, data.tenant]);
    setFormState(null);
  }

  async function handleEdit(id: string, values: TenantFormValues) {
    const res = await apiFetch(`/api/tenants/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: values.name }),
    });
    if (!res.ok) throw new Error("failed");
    const data = await res.json();
    setTenants((prev) => prev.map((tn) => (tn.id === id ? data.tenant : tn)));
    setFormState(null);
  }

  async function toggleStatus(tenant: AdminTenant) {
    setActionError(null);
    const res = await apiFetch(`/api/tenants/${tenant.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !tenant.isActive }),
    });
    if (!res.ok) {
      setActionError(t("tenants.conflictError"));
      return;
    }
    const data = await res.json();
    setTenants((prev) => prev.map((tn) => (tn.id === tenant.id ? data.tenant : tn)));
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[17px] font-semibold">{t("tenants.title")}</h1>
        <button
          type="button"
          onClick={() => setFormState({ mode: "create" })}
          className="rounded-md px-3 py-1.5 text-[13px] font-medium"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
        >
          {t("tenants.addTenant")}
        </button>
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("tenants.searchPlaceholder")}
        className="rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
        style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
      />

      {loadError && (
        <div
          className="rounded-md px-3 py-2 text-[13px]"
          style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
          role="alert"
        >
          {loadError}
        </div>
      )}
      {actionError && (
        <div
          className="rounded-md px-3 py-2 text-[13px]"
          style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
          role="alert"
        >
          {actionError}
        </div>
      )}

      <div
        className="overflow-x-auto rounded-xl border"
        style={{ borderColor: "var(--border)" }}
      >
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr style={{ background: "var(--surface-2)" }}>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.colName")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.colSlug")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.colStatus")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.colMembers")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("tenants.colBoards")}
              </th>
              <th
                className="px-3 py-2 text-right font-medium"
                style={{ color: "var(--muted)" }}
              >
                {t("tenants.colActions")}
              </th>
            </tr>
          </thead>
          <tbody>
            {!loading && filtered.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-6 text-center"
                  style={{ color: "var(--muted)" }}
                >
                  {t("tenants.empty")}
                </td>
              </tr>
            )}
            {filtered.map((tn) => (
              <tr key={tn.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                <td className="px-3 py-2">{tn.name}</td>
                <td className="px-3 py-2" style={{ color: "var(--muted)" }}>
                  {tn.slug}
                </td>
                <td className="px-3 py-2">
                  <span
                    className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                    style={
                      tn.isActive
                        ? { color: "var(--status-done)", background: "var(--status-done-bg)" }
                        : { color: "var(--danger)", background: "var(--danger-soft)" }
                    }
                  >
                    {tn.isActive ? t("tenants.active") : t("tenants.inactive")}
                  </span>
                </td>
                <td className="px-3 py-2">{tn._count.memberships}</td>
                <td className="px-3 py-2">{tn._count.boards}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setMembersTenant(tn)}
                      className="rounded-md px-2 py-1 text-[12px] hover:opacity-80"
                      style={{ border: "1px solid var(--border)", color: "var(--text)" }}
                    >
                      {t("tenants.manageMembers")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormState({ mode: "edit", tenant: tn })}
                      className="rounded-md px-2 py-1 text-[12px] hover:opacity-80"
                      style={{ border: "1px solid var(--border)", color: "var(--text)" }}
                    >
                      {t("tenants.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(tn)}
                      className="rounded-md px-2 py-1 text-[12px] hover:opacity-80"
                      style={{ border: "1px solid var(--border)", color: "var(--text)" }}
                    >
                      {tn.isActive ? t("tenants.deactivate") : t("tenants.activate")}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {formState?.mode === "create" && (
        <TenantFormModal
          mode="create"
          onClose={() => setFormState(null)}
          onSubmit={handleCreate}
        />
      )}
      {formState?.mode === "edit" && (
        <TenantFormModal
          mode="edit"
          initial={formState.tenant}
          onClose={() => setFormState(null)}
          onSubmit={(values) => handleEdit(formState.tenant.id, values)}
        />
      )}
      {membersTenant && (
        <TenantMembersModal tenant={membersTenant} onClose={() => setMembersTenant(null)} />
      )}
    </div>
  );
}
