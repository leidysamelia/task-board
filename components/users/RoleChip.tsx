import { useT } from "@/lib/i18n/context";

const VARS: Record<string, { fg: string; bg: string }> = {
  ADMIN: { fg: "var(--danger)", bg: "var(--danger-soft)" },
  MANAGER: { fg: "var(--status-doing)", bg: "var(--status-doing-bg)" },
  USER: { fg: "var(--muted)", bg: "var(--surface-2)" },
};

export const ROLE_LABEL_KEY: Record<string, string> = {
  ADMIN: "users.roleAdmin",
  MANAGER: "users.roleManager",
  USER: "users.roleUser",
};

export function RoleChip({ role }: { role: string }) {
  const t = useT();
  const colors = VARS[role] ?? VARS.USER;
  const labelKey = ROLE_LABEL_KEY[role] ?? "users.roleUser";

  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ color: colors.fg, background: colors.bg }}
    >
      {t(labelKey)}
    </span>
  );
}
