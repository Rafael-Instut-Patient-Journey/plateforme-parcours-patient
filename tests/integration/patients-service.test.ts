import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AccessDeniedError } from "@/modules/auth/errors";
import {
  createPatient,
  getOwnPatient,
  getPatient,
  listPatients,
  setPatientArchived,
  updatePatient,
} from "@/modules/patients/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

const newPatient = {
  firstName: "Jeanne",
  lastName: "Exemple",
  birthDate: "1980-03-02",
  phone: "06 39 98 99 01",
  email: "jeanne.exemple@patient.example",
  institute: "HARTMANN" as const,
  coordinatorId: null,
};

beforeAll(resetDatabase);

describe("patients service — read access", () => {
  it("lists every active patient for the secretariat", async () => {
    const all = await listPatients(secretary);
    // 40 patients with history (2 archived) + 4 recently accepted, HDJ to come.
    expect(all).toHaveLength(42);
    const archived = await listPatients(secretary, { archived: true });
    expect(archived).toHaveLength(2);
  });

  it("filters by institute and search text", async () => {
    const rafael = await listPatients(secretary, { institute: "RAFAEL" });
    expect(rafael.every((p) => p.institute === "RAFAEL")).toBe(true);
    const found = await listPatients(secretary, { q: "durand" });
    expect(found.map((p) => p.id)).toEqual(["pat_001"]);
  });

  it("limits a doctor to their own patients", async () => {
    const mine = await listPatients(doctorMorel);
    const all = await listPatients(secretary);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.length).toBeLessThan(all.length);
    const seen = await db.appointment.findMany({
      where: { doctorId: doctorMorel.id },
      select: { patientId: true },
    });
    const allowed = new Set(seen.map((s) => s.patientId));
    for (const p of mine) {
      expect(allowed.has(p.id)).toBe(true);
    }
  });

  it("hides a patient outside the doctor's scope even when the id is forced", async () => {
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id));
    expect(outsider).toBeDefined();
    expect(await getPatient(doctorBesson, outsider!.id)).toBeNull();
  });

  it("refuses the patient list to a patient", async () => {
    await expect(listPatients(patientCamille)).rejects.toThrow(AccessDeniedError);
    await expect(getPatient(patientCamille, "pat_002")).rejects.toThrow(AccessDeniedError);
  });

  it("gives a patient their own record only", async () => {
    const own = await getOwnPatient(patientCamille);
    expect(own.id).toBe("pat_001");
    const forged = await getOwnPatient({ ...patientCamille, patientId: "pat_002" });
    expect(forged.id).toBe("pat_002"); // the session, not the URL, decides the record
  });
});

describe("patients service — write access", () => {
  it("lets the secretariat create, update and archive a patient", async () => {
    const { id } = await createPatient(secretary, newPatient);
    await updatePatient(secretary, id, { ...newPatient, phone: "06 39 98 99 02" });
    expect((await getPatient(secretary, id))?.phone).toBe("06 39 98 99 02");
    await setPatientArchived(secretary, id, true);
    expect((await getPatient(secretary, id))?.archivedAt).not.toBeNull();
  });

  it("validates input on the server too", async () => {
    await expect(
      createPatient(secretary, { ...newPatient, email: "pas-un-email" }),
    ).rejects.toThrow();
  });

  it("refuses creation and archiving to doctors and patients", async () => {
    await expect(createPatient(doctorMorel, newPatient)).rejects.toThrow(AccessDeniedError);
    await expect(createPatient(patientCamille, newPatient)).rejects.toThrow(AccessDeniedError);
    await expect(setPatientArchived(doctorMorel, "pat_001", true)).rejects.toThrow(
      AccessDeniedError,
    );
  });

  it("refuses a patient editing a record, and a doctor editing someone else's patient", async () => {
    await expect(updatePatient(patientCamille, "pat_001", newPatient)).rejects.toThrow(
      AccessDeniedError,
    );
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id))!;
    await expect(updatePatient(doctorBesson, outsider.id, newPatient)).rejects.toThrow(
      "Patient introuvable",
    );
  });
});
