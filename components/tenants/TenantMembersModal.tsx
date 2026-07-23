"use client";

import { useCallback, useEffect, useState } from "react";
import { useT } from "@/lib/i18n/context";
import { apiFetch } from "@/lib/http";
import type { AdminTenant, AdminUser, TenantMember } from "@/lib/types";

export function TenantMembersModal({
  tenant,
  onClose,
}: {
  tenant: AdminTenant;
  onClose: () => void;
}) {
  const t = useT();
  const [members, setMembers] = useState<TenantMember[]>([]);
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedRole, setSelectedRole] = useState<"owner" | "member">("member");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [membersRes, usersRes] = await Promise.all([
        apiFetch(`/api/tenants/${tenant.id}/members`),
        apiFetch("/api/users"),
      ]);
      if (!membersRes.ok || !usersRes.ok) throw new Error("failed");
      const membersData = await membersRes.json();
      const usersData = await usersRes.json();
      setMembers(membersData.members);
      setAllUsers(usersData.users);
    } catch {
      setError(t("tenants.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [tenant.id, t]);

  useEffect(() => {
    // `load` is intentionally reusable — it's also called after
    // add/remove/role-change mutations below, not just on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const availableUsers = allUsers.filter(
    (u) => !members.some((m) => m.userId === u.id)
  );

  async function handleAdd() {
    if (!selectedUserId) return;
    setError(null);
    const res = await apiFetch(`/api/tenants/${tenant.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: selectedUserId, role: selectedRole }),
    });
    if (!res.ok) {
      setError(t("tenants.conflictError"));
      return;
    }
    setSelectedUserId("");
    await load();
  }

  async function handleRoleChange(userId: string, role: "owner" | "member") {
    setError(null);
    const res = await apiFetch(`/api/tenants/${tenant.id}/members/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      setError(t("tenants.conflictError"));
      return;
    }
    await load();
  }

  async function handleRemove(userId: string) {
    setError(null);
    const res = await apiFetch(`/api/tenants/${tenant.id}/members/${userId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      setError(t("tenants.conflictError"));
      return;
    }
    await load();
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
        className="flex w-full max-w-lg flex-col gap-4 rounded-xl border p-5"
        style={{
          background: "var(--surface)",
          borderColor: "var(--border)",
          boxShadow: "var(--shadow-card-active)",
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">
            {t("tenants.membersTitle", { name: tenant.name })}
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

        {error && (
          <div
            className="rounded-md px-3 py-2 text-[13px]"
            style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
            role="alert"
          >
            {error}
          </div>
        )}

        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {!loading && members.length === 0 && (
            <p className="text-[13px]" style={{ color: "var(--muted)" }}>
              {t("tenants.noMembers")}
            </p>
          )}
          {members.map((m) => (
            <div
              key={m.userId}
              className="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5"
              style={{ borderColor: "var(--border)" }}
            >
              <div className="flex flex-col">
                <span className="text-[13px]">{m.name}</span>
                <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                  {m.email}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={m.role}
                  onChange={(e) =>
                    handleRoleChange(m.userId, e.target.value as "owner" | "member")
                  }
                  className="rounded-md border px-2 py-1 text-[12px]"
                  style={{ borderColor: "var(--border)", background: "var(--bg)" }}
                >
                  <option value="owner">{t("tenants.roleOwner")}</option>
                  <option value="member">{t("tenants.roleMember")}</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleRemove(m.userId)}
                  className="rounded-md px-2 py-1 text-[12px] font-medium"
                  style={{ background: "var(--danger-soft)", color: "var(--danger)" }}
                >
                  {t("tenants.remove")}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div
          className="flex items-center gap-2 border-t pt-3"
          style={{ borderColor: "var(--border)" }}
        >
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="flex-1 rounded-md border px-2 py-1.5 text-[13px]"
            style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          >
            <option value="">{t("tenants.selectUser")}</option>
            {availableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as "owner" | "member")}
            className="rounded-md border px-2 py-1.5 text-[13px]"
            style={{ borderColor: "var(--border)", background: "var(--bg)" }}
          >
            <option value="member">{t("tenants.roleMember")}</option>
            <option value="owner">{t("tenants.roleOwner")}</option>
          </select>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!selectedUserId}
            className="rounded-md px-3 py-1.5 text-[12px] font-medium disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
          >
            {t("tenants.addMember")}
          </button>
        </div>
      </div>
    </div>
  );
}
