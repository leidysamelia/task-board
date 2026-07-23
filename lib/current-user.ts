import { prisma } from "@/lib/prisma";
import { getSessionClaims } from "@/lib/auth/session";

/**
 * ============================================================================
 *  AUTH SEAM
 * ============================================================================
 * `getCurrentUser()` reads the signed-in user from the real JWT session
 * (see `lib/auth/session.ts`), not a hardcoded stub. It returns `null` when
 * there is no valid session — every caller (route handler or Server
 * Component) MUST check for `null` and respond accordingly (401 for API
 * routes, redirect to `/login` for pages) before doing any work.
 *
 * The user's `role`/`isActive` are always re-read from the database here,
 * never trusted from the JWT's claims — a role change or account
 * deactivation must take effect on the very next request, not wait for the
 * access token to expire. The JWT itself only proves *who* is asking.
 * ============================================================================
 */
export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const claims = await getSessionClaims();
  if (!claims) return null;

  const user = await prisma.user.findUnique({
    where: { id: claims.userId },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  if (!user || !user.isActive) return null;

  return user;
}
