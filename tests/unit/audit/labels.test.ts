import { describe, expect, it } from "vitest";
import { AUDIT_ACTION_KEYS, AUDIT_ACTIONS, isAuditAction } from "@/modules/audit/labels";

describe("audit action labels", () => {
  it("has a French label for every action", () => {
    for (const key of AUDIT_ACTION_KEYS) expect(AUDIT_ACTIONS[key].length).toBeGreaterThan(0);
  });

  it("only accepts known actions from a URL parameter", () => {
    expect(isAuditAction("PATIENT_FILE_VIEW")).toBe(true);
    expect(isAuditAction("toString")).toBe(false);
    expect(isAuditAction("__proto__")).toBe(false);
    expect(isAuditAction("patient_file_view")).toBe(false);
    expect(isAuditAction(["LOGIN"])).toBe(false);
    expect(isAuditAction(undefined)).toBe(false);
  });
});
