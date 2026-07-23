"use client";

import { useT } from "@/lib/i18n/context";
import { ThemeToggle } from "./ThemeToggle";
import { LangToggle } from "./LangToggle";
import type { AuthUser } from "@/lib/types";

export function TopBar({
  user,
  onLogout,
}: {
  user: AuthUser;
  onLogout: () => void;
}) {
  const t = useT();

  return (
    <header
      className="flex items-center justify-between gap-4 border-b px-4 py-2.5 shrink-0"
      style={{ borderColor: "var(--border)", background: "var(--surface)" }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-semibold text-[15px] tracking-tight shrink-0">
          {t("app.name")}
        </span>
        <span
          className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium truncate"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          title={t("banner.signedInAs", { name: user.name })}
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-full shrink-0"
            style={{ background: "var(--accent)" }}
            aria-hidden
          />
          {t("banner.signedInAs", { name: user.name })}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <LangToggle />
        <ThemeToggle />
        <button
          type="button"
          onClick={onLogout}
          className="rounded-md px-2.5 py-1.5 text-[13px] font-medium hover:opacity-80"
          style={{ border: "1px solid var(--border)", color: "var(--text)" }}
        >
          {t("auth.signOut")}
        </button>
      </div>
    </header>
  );
}
