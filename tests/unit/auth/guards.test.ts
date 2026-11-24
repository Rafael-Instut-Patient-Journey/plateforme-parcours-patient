import { describe, expect, it } from "vitest";
import { AccessDeniedError, UnauthenticatedError } from "@/modules/auth/errors";
import { assertCan, assertRole, ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";

const patient: CurrentUser = {
  id: "u1",
  name: "Patient",
  email: "p@demo.test",
  role: "PATIENT",
  patientId: "pat_001",
};
const doctor: CurrentUser = { ...patient, id: "u2", role: "SOIGNANT", patientId: null };

describe("assertRole", () => {
  it("rejects a missing user", () => {
    expect(() => assertRole(null, ["SECRETARIAT"])).toThrow(UnauthenticatedError);
  });
  it("rejects a role outside the list", () => {
    expect(() => assertRole(patient, ["SECRETARIAT", "SOIGNANT"])).toThrow(AccessDeniedError);
  });
  it("accepts a listed role", () => {
    expect(() => assertRole(doctor, ["SOIGNANT"])).not.toThrow();
  });
});

describe("assertCan", () => {
  it("rejects a patient trying to manage the FAQ", () => {
    expect(() => assertCan(patient, "faq:manage")).toThrow(AccessDeniedError);
  });
  it("rejects a doctor trying to create a user account", () => {
    expect(() => assertCan(doctor, "users:create")).toThrow(AccessDeniedError);
  });
  it("accepts a granted permission", () => {
    expect(() => assertCan(doctor, "clinical:write")).not.toThrow();
  });
});

describe("ownPatientId", () => {
  it("returns the linked record for a patient account", () => {
    expect(ownPatientId(patient)).toBe("pat_001");
  });
  it("refuses staff accounts and unlinked patient accounts", () => {
    expect(() => ownPatientId(doctor)).toThrow(AccessDeniedError);
    expect(() => ownPatientId({ ...patient, patientId: null })).toThrow(AccessDeniedError);
  });
});
