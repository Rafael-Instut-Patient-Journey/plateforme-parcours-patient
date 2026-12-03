import { describe, expect, it } from "vitest";

import { readAction } from "./auditActions";

describe("readAction", () => {
  it("names a known action by its locale key", () => {
    expect(readAction("patient.clinical.read")).toEqual({
      code: "patient.clinical.read",
      denied: false,
      labelKey: "patient_clinical_read",
    });
  });

  it("recognises a denied attempt and still names what was attempted", () => {
    expect(readAction("care_team.read.denied")).toEqual({
      code: "care_team.read.denied",
      denied: true,
      labelKey: "care_team_read",
    });
  });

  it("keeps an unknown code as it is instead of guessing a name", () => {
    expect(readAction("something.new")).toEqual({ code: "something.new", denied: false, labelKey: null });
  });
});
