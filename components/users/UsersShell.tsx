"use client";

import { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/context";
import type { AuthUser } from "@/lib/types";
import { TopBar } from "@/components/TopBar";
import { UsersView } from "./UsersView";

export function UsersShell({ user }: { user: AuthUser }) {
  const t = useT();
  const router = useRouter();

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }, [router]);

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
          <Link
            href="/users"
            className="px-3 py-1.5 text-[13px] font-medium"
            style={{ color: "var(--accent)", background: "var(--accent-soft)" }}
          >
            {t("users.navItem")}
          </Link>
        </nav>
        <main className="flex-1 overflow-hidden">
          <UsersView currentUser={user} />
        </main>
      </div>
    </div>
  );
}
