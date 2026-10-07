import "server-only";
import { NextResponse } from "next/server";
import { AccessDeniedError } from "@/modules/auth/errors";
import { can, type Permission } from "@/modules/auth/permissions";
import { getCurrentUser } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";

/**
 * Route-handler guard (RBAC layer 2 for the API): 401 without a session,
 * 403 without the permission. Services still scope their queries (layer 3).
 */
export async function withApiUser(
  permission: Permission,
  handler: (user: CurrentUser) => Promise<Response>,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentification requise" }, { status: 401 });
  if (!can(user.role, permission)) {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 });
  }
  try {
    return await handler(user);
  } catch (error) {
    if (error instanceof AccessDeniedError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}

export const noStore = { headers: { "Cache-Control": "no-store" } } as const;
