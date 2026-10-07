import { describe, expect, it } from "vitest";
import { appointmentScope } from "@/modules/appointments/scope";
import { AccessDeniedError } from "@/modules/auth/errors";
import { patientScope } from "@/modules/patients/scope";
import { doctorMorel, patientCamille, secretary } from "../../support/users";

describe("patientScope (RBAC layer 3)", () => {
  it("gives the secretariat every patient", () => {
    expect(patientScope(secretary)).toEqual({});
  });

  it("limits a doctor to referred patients and patients seen in consultation", () => {
    expect(patientScope(doctorMorel, ["pat_007"])).toEqual({
      OR: [{ primaryDoctorId: "usr_doc_morel" }, { id: { in: ["pat_007"] } }],
    });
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
    expect(appointmentScope(doctorMorel)).toEqual({ doctorId: "usr_doc_morel" });
    expect(appointmentScope(patientCamille)).toEqual({ patientId: "pat_001" });
  });
});
