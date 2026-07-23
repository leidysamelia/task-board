"use client";

import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { apiFetch } from "@/lib/http";
import type { AdminUser, AuthUser } from "@/lib/types";
import { Avatar } from "@/components/Avatar";
import { RoleChip, ROLE_LABEL_KEY } from "./RoleChip";
import { UserFormModal, type UserFormValues } from "./UserFormModal";

export function UsersView({ currentUser }: { currentUser: AuthUser }) {
  const t = useT();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [formState, setFormState] = useState<
    { mode: "create" } | { mode: "edit"; user: AdminUser } | null
  >(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [usersRes, rolesRes] = await Promise.all([
          apiFetch("/api/users"),
          apiFetch("/api/roles"),
        ]);
        if (!usersRes.ok || !rolesRes.ok) throw new Error("failed");
        const usersData = await usersRes.json();
        const rolesData = await rolesRes.json();
        if (cancelled) return;
        setUsers(usersData.users);
        setRoles(rolesData.roles);
      } catch {
        if (!cancelled) setLoadError(t("users.loadFailed"));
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
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (
        needle &&
        !u.name.toLowerCase().includes(needle) &&
        !u.email.toLowerCase().includes(needle)
      ) {
        return false;
      }
      return true;
    });
  }, [users, query, roleFilter]);

  async function handleCreate(values: UserFormValues) {
    const res = await apiFetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!res.ok) throw new Error("failed");
    const data = await res.json();
    setUsers((prev) => [...prev, data.user]);
    setFormState(null);
  }

  async function handleEdit(id: string, values: UserFormValues) {
    const res = await apiFetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: values.name,
        email: values.email,
        role: values.role,
      }),
    });
    if (!res.ok) throw new Error("failed");
    const data = await res.json();
    setUsers((prev) => prev.map((u) => (u.id === id ? data.user : u)));
    setFormState(null);
  }

  async function toggleStatus(user: AdminUser) {
    setActionError(null);
    const res = await apiFetch(`/api/users/${user.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !user.isActive }),
    });
    if (!res.ok) {
      setActionError(t("users.conflictError"));
      return;
    }
    const data = await res.json();
    setUsers((prev) => prev.map((u) => (u.id === user.id ? data.user : u)));
  }

  async function handleDelete(id: string) {
    setActionError(null);
    const res = await apiFetch(`/api/users/${id}`, { method: "DELETE" });
    setConfirmingDeleteId(null);
    if (!res.ok) {
      setActionError(t("users.conflictError"));
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== id));
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-[17px] font-semibold">{t("users.title")}</h1>
        <button
          type="button"
          onClick={() => setFormState({ mode: "create" })}
          className="rounded-md px-3 py-1.5 text-[13px] font-medium"
          style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
        >
          {t("users.addUser")}
        </button>
      </div>

      <div className="flex items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("users.searchPlaceholder")}
          className="flex-1 rounded-md border px-2.5 py-1.5 text-[13px] outline-none"
          style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-md border px-2.5 py-1.5 text-[13px]"
          style={{ borderColor: "var(--border)", background: "var(--surface-2)" }}
        >
          <option value="">{t("users.allRoles")}</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {t(ROLE_LABEL_KEY[r] ?? "users.roleUser")}
            </option>
          ))}
        </select>
      </div>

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
                {t("users.colName")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("users.colEmail")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("users.colRole")}
              </th>
              <th className="px-3 py-2 font-medium" style={{ color: "var(--muted)" }}>
                {t("users.colStatus")}
              </th>
              <th
                className="px-3 py-2 text-right font-medium"
                style={{ color: "var(--muted)" }}
              >
                {t("users.colActions")}
              </th>
            </tr>
          </thead>
          <tbody>
            {!loading && filtered.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-3 py-6 text-center"
                  style={{ color: "var(--muted)" }}
                >
                  {t("users.empty")}
                </td>
              </tr>
            )}
            {filtered.map((u) => {
              const isSelf = u.id === currentUser.id;
              const confirming = confirmingDeleteId === u.id;
              return (
                <tr key={u.id} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={u.name} size={20} />
                      <span>{u.name}</span>
                      {isSelf && (
                        <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                          {t("users.you")}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2" style={{ color: "var(--muted)" }}>
                    {u.email}
                  </td>
                  <td className="px-3 py-2">
                    <RoleChip role={u.role} />
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
                      style={
                        u.isActive
                          ? { color: "var(--status-done)", background: "var(--status-done-bg)" }
                          : { color: "var(--danger)", background: "var(--danger-soft)" }
                      }
                    >
                      {u.isActive ? t("users.active") : t("users.inactive")}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center justify-end gap-2">
                      {confirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDelete(u.id)}
                            className="rounded-md px-2 py-1 text-[12px] font-medium"
                            style={{ background: "var(--danger)", color: "#fff" }}
                          >
                            {t("users.delete")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingDeleteId(null)}
                            className="text-[12px]"
                            style={{ color: "var(--muted)" }}
                          >
                            {t("users.cancel")}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setFormState({ mode: "edit", user: u })}
                            className="rounded-md px-2 py-1 text-[12px] hover:opacity-80"
                            style={{ border: "1px solid var(--border)", color: "var(--text)" }}
                          >
                            {t("users.edit")}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => toggleStatus(u)}
                            className="rounded-md px-2 py-1 text-[12px] hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40"
                            style={{ border: "1px solid var(--border)", color: "var(--text)" }}
                          >
                            {u.isActive ? t("users.deactivate") : t("users.activate")}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => setConfirmingDeleteId(u.id)}
                            className="rounded-md px-2 py-1 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-40"
                            style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
                          >
                            {t("users.delete")}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {formState?.mode === "create" && (
        <UserFormModal
          mode="create"
          roles={roles}
          onClose={() => setFormState(null)}
          onSubmit={handleCreate}
        />
      )}
      {formState?.mode === "edit" && (
        <UserFormModal
          mode="edit"
          roles={roles}
          initial={formState.user}
          onClose={() => setFormState(null)}
          onSubmit={(values) => handleEdit(formState.user.id, values)}
        />
      )}
    </div>
  );
}
