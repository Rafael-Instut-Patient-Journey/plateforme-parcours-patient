import type { Role } from "@/generated/prisma/enums";

export type { Role };

export const ROLE_LABELS: Record<Role, string> = {
  PATIENT: "Patient",
  SOIGNANT: "Soignant",
  COORDINATION: "Coordination",
  SECRETARIAT: "Secrétariat",
};

export const ROLES = Object.keys(ROLE_LABELS) as Role[];

/** Each role owns exactly one space (route prefix). */
export type Area = "patient" | "soignant" | "coordination" | "secretariat";

export const AREA_ROLE: Record<Area, Role> = {
  patient: "PATIENT",
  soignant: "SOIGNANT",
  coordination: "COORDINATION",
  secretariat: "SECRETARIAT",
};

export const ROLE_HOME: Record<Role, string> = {
  PATIENT: "/patient",
  SOIGNANT: "/soignant",
  COORDINATION: "/coordination",
  SECRETARIAT: "/secretariat",
};

/** Staff who hold appointments (practitioners and coordinators). */
export const PRACTITIONER_ROLES = ["SOIGNANT", "COORDINATION"] as const satisfies readonly Role[];

export function isPractitionerRole(role: Role): role is (typeof PRACTITIONER_ROLES)[number] {
  return (PRACTITIONER_ROLES as readonly Role[]).includes(role);
}

/** Returns the protected space a path belongs to, or null for public paths. */
export function areaForPath(pathname: string): Area | null {
  const segment = pathname.split("/")[1];
  return segment === "patient" ||
    segment === "soignant" ||
    segment === "coordination" ||
    segment === "secretariat"
    ? segment
    : null;
}

export function canAccessArea(role: Role, area: Area): boolean {
  return AREA_ROLE[area] === role;
}

export type AccessDecision =
  { type: "allow" } | { type: "redirect"; to: string } | { type: "forbidden" };

/** Route-level decision used by the proxy (RBAC layer 1). */
export function decideAccess(pathname: string, search: string, role?: Role | null): AccessDecision {
  if (pathname === "/login") {
    return role ? { type: "redirect", to: ROLE_HOME[role] } : { type: "allow" };
  }
  const area = areaForPath(pathname);
  if (!area) return { type: "allow" };
  if (!role) {
    return {
      type: "redirect",
      to: `/login?callbackUrl=${encodeURIComponent(pathname + search)}`,
    };
  }
  return canAccessArea(role, area) ? { type: "allow" } : { type: "forbidden" };
}
