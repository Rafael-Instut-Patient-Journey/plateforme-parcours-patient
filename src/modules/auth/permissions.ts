import type { Role } from "./roles";

/**
 * Permission matrix (PLAN.md §14.2, V2). A permission granted here can still be
 * narrowed by the service through query scoping (e.g. a doctor only sees
 * their own patients, a patient only their own record).
 */
const MATRIX = {
  "own-record:read": ["PATIENT"],
  "patients:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "patients:update": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "patients:create": ["COORDINATION", "SECRETARIAT"],
  "patients:archive": ["SECRETARIAT"],
  "patients:export": ["SECRETARIAT"],
  "clinical:read": ["SOIGNANT", "COORDINATION"],
  "clinical:write": ["SOIGNANT", "COORDINATION"],
  "care-team:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "care-team:manage": ["COORDINATION"],
  "charter:record": ["COORDINATION"],
  "pathways:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "pathways:manage": ["COORDINATION"],
  "referrals:read": ["COORDINATION", "SECRETARIAT"],
  "referrals:manage": ["COORDINATION", "SECRETARIAT"],
  "hdj:manage": ["COORDINATION", "SECRETARIAT"],
  "recalls:manage": ["COORDINATION", "SECRETARIAT"],
  "absences:confirm": ["SOIGNANT", "COORDINATION"],
  "follow-up:decide": ["COORDINATION"],
  "documents:upload": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "documents:read": ["SOIGNANT", "COORDINATION"],
  "research:export": ["COORDINATION"],
  "messages:patient": ["PATIENT"],
  "messages:staff": ["SOIGNANT", "COORDINATION"],
  "rct:read": ["SOIGNANT", "COORDINATION"],
  "rct:manage": ["SOIGNANT", "COORDINATION"],
  "analytics:read": ["COORDINATION", "SECRETARIAT"],
  "appointments:book-own": ["SOIGNANT"],
  "appointments:read": ["PATIENT", "SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "appointments:manage": ["COORDINATION", "SECRETARIAT"],
  "appointments:check-in": ["SECRETARIAT"],
  "visit:call": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "visit:finish": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "waiting-room:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "waiting-room:manage": ["SECRETARIAT"],
  "questionnaires:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "questionnaires:manage": ["COORDINATION", "SECRETARIAT"],
  "questionnaires:assign": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "questionnaires:answer": ["PATIENT"],
  "responses:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "dashboard:read": ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
  "faq:read": ["PATIENT", "SOIGNANT", "COORDINATION", "SECRETARIAT"],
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
