import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Role } from "./roles";
import { findUserById } from "./service";
import type { CurrentUser } from "./types";

/**
 * Current user for this request, re-read from the database so that a deleted
 * account or a changed role takes effect immediately. Memoised per request.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return findUserById(id);
});

/**
 * Layer 2 of the RBAC (PLAN.md §5): call at the top of every page, layout and
 * server action. Redirects to the login page or to the access-denied page.
 */
export async function requireRole(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect("/acces-refuse");
  return user;
}
