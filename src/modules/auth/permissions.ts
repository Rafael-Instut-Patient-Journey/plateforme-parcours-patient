import type { Role } from "./roles";

/**
 * Permission matrix (PLAN.md §5). A permission granted here can still be
 * narrowed by the service through query scoping (e.g. a doctor only sees
 * their own patients, a patient only their own record).
 */
const MATRIX = {
  "own-record:read": ["PATIENT"],
  "patients:read": ["MEDECIN", "SECRETARIAT"],
  "patients:update": ["MEDECIN", "SECRETARIAT"],
  "patients:create": ["SECRETARIAT"],
  "patients:archive": ["SECRETARIAT"],
  "patients:export": ["SECRETARIAT"],
  "clinical:read": ["MEDECIN"],
  "clinical:write": ["MEDECIN"],
  "appointments:read": ["PATIENT", "MEDECIN", "SECRETARIAT"],
  "appointments:manage": ["SECRETARIAT"],
  "appointments:check-in": ["SECRETARIAT"],
  "visit:call": ["MEDECIN", "SECRETARIAT"],
  "visit:finish": ["MEDECIN", "SECRETARIAT"],
  "waiting-room:read": ["MEDECIN", "SECRETARIAT"],
  "waiting-room:manage": ["SECRETARIAT"],
  "questionnaires:read": ["MEDECIN", "SECRETARIAT"],
  "questionnaires:manage": ["SECRETARIAT"],
  "questionnaires:assign": ["MEDECIN", "SECRETARIAT"],
  "questionnaires:answer": ["PATIENT"],
  "responses:read": ["MEDECIN", "SECRETARIAT"],
  "dashboard:read": ["MEDECIN", "SECRETARIAT"],
  "faq:read": ["PATIENT", "MEDECIN", "SECRETARIAT"],
  "faq:manage": ["SECRETARIAT"],
  "users:read": ["SECRETARIAT"],
  "users:create": ["SECRETARIAT"],
  "audit:read": ["SECRETARIAT"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof MATRIX;

export const PERMISSIONS = Object.keys(MATRIX) as Permission[];

export function can(role: Role, permission: Permission): boolean {
  return (MATRIX[permission] as readonly Role[]).includes(role);
}

export function rolesFor(permission: Permission): readonly Role[] {
  return MATRIX[permission];
}
