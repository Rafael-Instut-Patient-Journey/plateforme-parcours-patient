import { describe, expect, it } from "vitest";
import { appointmentScope, visitActionScope } from "@/modules/appointments/scope";
import { AccessDeniedError } from "@/modules/auth/errors";
import { patientScope } from "@/modules/patients/scope";
import { coordinatorGarnier, doctorMorel, patientCamille, secretary } from "../../support/users";

describe("patientScope (RBAC layer 3)", () => {
  it("gives the secretariat and the coordination every patient", () => {
    expect(patientScope(secretary)).toEqual({});
    expect(patientScope(coordinatorGarnier)).toEqual({});
  });

  it("limits a soignant to the patients of their care team", () => {
    expect(patientScope(doctorMorel, ["pat_007", "pat_012"])).toEqual({
      id: { in: ["pat_007", "pat_012"] },
    });
    expect(patientScope(doctorMorel)).toEqual({ id: { in: [] } });
  });

  it("pins a patient to their own row, whatever id is requested", () => {
    expect(patientScope(patientCamille)).toEqual({ id: "pat_001" });
  });

  it("refuses a patient account that is not linked to a record", () => {
    expect(() => patientScope({ ...patientCamille, patientId: null })).toThrow(AccessDeniedError);
  });
});

describe("appointmentScope (RBAC layer 3)", () => {
  it("scopes appointments per role", () => {
    expect(appointmentScope(secretary)).toEqual({});
    expect(appointmentScope(coordinatorGarnier)).toEqual({});
    expect(appointmentScope(doctorMorel)).toEqual({ doctorId: "usr_doc_morel" });
    expect(appointmentScope(patientCamille)).toEqual({ patientId: "pat_001" });
  });

  it("lets practitioners act only on their own visits, the secretariat on all", () => {
    expect(visitActionScope(secretary)).toEqual({});
    expect(visitActionScope(doctorMorel)).toEqual({ doctorId: "usr_doc_morel" });
    expect(visitActionScope(coordinatorGarnier)).toEqual({ doctorId: "usr_coo_garnier" });
  });
});
