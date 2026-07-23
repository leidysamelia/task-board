"use client";

import { useCallback, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import type { AuthUser } from "@/lib/types";
import { hasPermission, PERMISSIONS } from "@/lib/auth/permissions";
import { TopBar } from "@/components/TopBar";

/** Shared chrome for admin-only sections (Users, Tenants). */
export function AdminShell({
  user,
  active,
  children,
}: {
  user: AuthUser;
  active: "users" | "tenants";
  children: ReactNode;
}) {
  const t = useT();
  const router = useRouter();

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }, [router]);

  const navLinkStyle = (isActive: boolean) =>
    isActive
      ? { color: "var(--accent)", background: "var(--accent-soft)" }
      : { color: "var(--muted)" };

  return (
    <div className="flex h-screen flex-col">
      <TopBar user={user} onLogout={handleLogout} />
      <div className="flex flex-1 overflow-hidden">
        <nav
          className="flex shrink-0 flex-col border-r py-2"
          style={{ borderColor: "var(--border)", width: 180, background: "var(--surface)" }}
        >
          <Link
            href="/"
            className="px-3 py-1.5 text-[13px] hover:opacity-80"
            style={{ color: "var(--muted)" }}
          >
            ← {t("sidebar.boards")}
          </Link>
          {hasPermission(user.role, PERMISSIONS.USERS_VIEW) && (
            <Link
              href="/users"
              className="px-3 py-1.5 text-[13px] font-medium"
              style={navLinkStyle(active === "users")}
            >
              {t("users.navItem")}
            </Link>
          )}
          {hasPermission(user.role, PERMISSIONS.TENANTS_VIEW) && (
            <Link
              href="/tenants"
              className="px-3 py-1.5 text-[13px] font-medium"
              style={navLinkStyle(active === "tenants")}
            >
              {t("tenants.navItem")}
            </Link>
          )}
        </nav>
        <main className="flex-1 overflow-hidden">{children}</main>
      </div>
    </div>
  );
}
