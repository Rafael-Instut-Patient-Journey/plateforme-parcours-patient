import { AccessDeniedError, UnauthenticatedError } from "./errors";
import { can, type Permission } from "./permissions";
import type { Role } from "./roles";
import type { CurrentUser } from "./types";

/** Throws unless a user is present and has one of the given roles. */
export function assertRole(
  user: CurrentUser | null | undefined,
  roles: readonly Role[],
): asserts user is CurrentUser {
  if (!user) throw new UnauthenticatedError();
  if (!roles.includes(user.role)) throw new AccessDeniedError();
}

/** Throws unless the user's role grants the permission (PLAN.md §5). */
export function assertCan(
  user: CurrentUser | null | undefined,
  permission: Permission,
): asserts user is CurrentUser {
  if (!user) throw new UnauthenticatedError();
  if (!can(user.role, permission)) throw new AccessDeniedError();
}

/** A patient account must be linked to its patient record. */
export function ownPatientId(user: CurrentUser): string {
  if (user.role !== "PATIENT" || !user.patientId) throw new AccessDeniedError();
  return user.patientId;
}
