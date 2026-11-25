import { describe, expect, it } from "vitest";
import { PERMISSIONS, can, type Permission } from "@/modules/auth/permissions";
import type { Role } from "@/modules/auth/roles";

/**
 * Independent transcription of the PLAN.md §14.2 table (V2). Any change to the
 * permission matrix must be reflected here on purpose.
 */
const EXPECTED: Record<Permission, Role[]> = {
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
};

const ROLES: Role[] = ["PATIENT", "SOIGNANT", "COORDINATION", "SECRETARIAT"];

describe("permission matrix (PLAN.md §14.2)", () => {
  it("covers exactly the expected permissions", () => {
    expect([...PERMISSIONS].sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  for (const permission of Object.keys(EXPECTED) as Permission[]) {
    for (const role of ROLES) {
      const allowed = EXPECTED[permission].includes(role);
      it(`${role} ${allowed ? "may" : "may NOT"} ${permission}`, () => {
        expect(can(role, permission)).toBe(allowed);
      });
    }
  }

  it("never lets a patient reach staff-only data", () => {
    const staffOnly: Permission[] = [
      "patients:read",
      "clinical:read",
      "waiting-room:read",
      "responses:read",
      "dashboard:read",
      "faq:manage",
      "users:read",
      "audit:read",
      "care-team:read",
      "care-team:manage",
      "charter:record",
    ];
    for (const permission of staffOnly) expect(can("PATIENT", permission)).toBe(false);
  });

  it("reserves the care team and the charter to the coordination", () => {
    for (const role of ROLES.filter((r) => r !== "COORDINATION")) {
      expect(can(role, "care-team:manage")).toBe(false);
      expect(can(role, "charter:record")).toBe(false);
    }
  });

  it("keeps clinical data away from the secretariat (minimisation)", () => {
    expect(can("SECRETARIAT", "clinical:read")).toBe(false);
    expect(can("SECRETARIAT", "clinical:write")).toBe(false);
  });
});
