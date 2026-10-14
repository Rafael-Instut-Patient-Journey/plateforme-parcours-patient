import { describe, expect, it } from "vitest";
import { PERMISSIONS, can, type Permission } from "@/modules/auth/permissions";
import type { Role } from "@/modules/auth/roles";

/**
 * Independent transcription of the PLAN.md §5 table. Any change to the
 * permission matrix must be reflected here on purpose.
 */
const EXPECTED: Record<Permission, Role[]> = {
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
};

const ROLES: Role[] = ["PATIENT", "MEDECIN", "SECRETARIAT"];

describe("permission matrix (PLAN.md §5)", () => {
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
    ];
    for (const permission of staffOnly) expect(can("PATIENT", permission)).toBe(false);
  });

  it("keeps clinical data away from the secretariat (minimisation)", () => {
    expect(can("SECRETARIAT", "clinical:read")).toBe(false);
    expect(can("SECRETARIAT", "clinical:write")).toBe(false);
  });
});
