import { beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { db } from "@/lib/db";
import { BusinessError, ConflictError } from "@/lib/errors";
import { createAppointment } from "@/modules/appointments/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import type { CurrentUser } from "@/modules/auth/types";
import { addCareTeamMember, listCareTeam, removeCareTeamMember } from "@/modules/care-team/service";
import { getCharter, recordCharter } from "@/modules/charter/service";
import { listNotes } from "@/modules/clinical/service";
import { getPatient, listPatients } from "@/modules/patients/service";
import {
  coordinatorGarnier,
  doctorMorel,
  patientCamille,
  psychologistPetit,
  secretary,
} from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

/** An active patient whose care team does not include this soignant. */
async function outsiderFor(user: CurrentUser) {
  const patient = await db.patient.findFirstOrThrow({
    where: { archivedAt: null, careTeam: { none: { userId: user.id } } },
    select: { id: true },
  });
  return patient.id;
}

const auditCount = (action: string, patientId: string) =>
  db.auditLog.count({ where: { action, entityId: patientId } });

describe("care team as the soignant's access scope", () => {
  it("lets a soignant see exactly the patients of their care team", async () => {
    const mine = await listPatients(psychologistPetit);
    const team = await db.careTeamMember.findMany({
      where: { userId: psychologistPetit.id, patient: { archivedAt: null } },
      select: { patientId: true },
    });
    expect(mine.map((p) => p.id).sort()).toEqual(team.map((t) => t.patientId).sort());
  });

  it("gives the coordination every patient", async () => {
    expect(await listPatients(coordinatorGarnier)).toHaveLength(38);
  });

  it("grants then revokes access when the coordination edits the team (audited)", async () => {
    const patientId = await outsiderFor(psychologistPetit);
    expect(await getPatient(psychologistPetit, patientId)).toBeNull();

    await addCareTeamMember(coordinatorGarnier, patientId, psychologistPetit.id);
    expect((await getPatient(psychologistPetit, patientId))?.id).toBe(patientId);
    const team = await listCareTeam(coordinatorGarnier, patientId);
    expect(team.some((m) => m.user.id === psychologistPetit.id)).toBe(true);

    await removeCareTeamMember(coordinatorGarnier, patientId, psychologistPetit.id);
    expect(await getPatient(psychologistPetit, patientId)).toBeNull();
    expect(await auditCount("CARE_TEAM_ADD", patientId)).toBe(1);
    expect(await auditCount("CARE_TEAM_REMOVE", patientId)).toBe(1);
  });

  it("refuses duplicates, non-soignants and anyone but the coordination", async () => {
    const [member] = await listCareTeam(coordinatorGarnier, "pat_001");
    await expect(addCareTeamMember(coordinatorGarnier, "pat_001", member.user.id)).rejects.toThrow(
      ConflictError,
    );
    await expect(
      addCareTeamMember(coordinatorGarnier, "pat_001", coordinatorGarnier.id),
    ).rejects.toThrow(BusinessError);
    for (const user of [secretary, doctorMorel, patientCamille]) {
      await expect(addCareTeamMember(user, "pat_001", psychologistPetit.id)).rejects.toThrow(
        AccessDeniedError,
      );
    }
  });

  it("adds the soignant to the care team when an appointment is booked", async () => {
    const patientId = await outsiderFor(psychologistPetit);
    const day = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    await createAppointment(secretary, {
      patientId,
      doctorId: psychologistPetit.id,
      date: day,
      time: "10:00",
      motive: "Entretien psychologique",
    });
    expect((await getPatient(psychologistPetit, patientId))?.id).toBe(patientId);
  });

  it("shows a patient their own care team only", async () => {
    expect((await listCareTeam(patientCamille, "pat_001")).length).toBeGreaterThan(1);
    await expect(listCareTeam(patientCamille, "pat_002")).rejects.toThrow(AccessDeniedError);
  });
});

describe("patient charter", () => {
  it("is recorded by the coordination only, with server validation and audit", async () => {
    const consent = {
      signedAt: "2026-10-01",
      researchConsent: false,
      sharingConsent: true,
      softwareConsent: true,
    };
    await recordCharter(coordinatorGarnier, "pat_002", consent);
    expect(await getCharter(secretary, "pat_002")).toMatchObject({
      researchConsent: false,
      sharingConsent: true,
    });
    expect(await auditCount("CHARTER_RECORD", "pat_002")).toBe(1);

    for (const user of [secretary, doctorMorel, patientCamille]) {
      await expect(recordCharter(user, "pat_002", consent)).rejects.toThrow(AccessDeniedError);
    }
    await expect(
      recordCharter(coordinatorGarnier, "pat_002", { ...consent, signedAt: "2999-01-01" }),
    ).rejects.toThrow(ZodError);
  });

  it("is readable by the patient for themselves only", async () => {
    expect((await getCharter(patientCamille, "pat_001"))?.sharingConsent).toBe(true);
    await expect(getCharter(patientCamille, "pat_002")).rejects.toThrow(AccessDeniedError);
  });
});

describe("sharing of consultation reports between soignants (charter consent)", () => {
  async function sharedPatient() {
    // A patient with reports from at least two soignants, one of them Marion Petit.
    const rows = await db.consultationNote.groupBy({
      by: ["patientId"],
      where: { patient: { careTeam: { some: { userId: psychologistPetit.id } } } },
      _count: { doctorId: true },
    });
    for (const row of rows) {
      const authors = await db.consultationNote.findMany({
        where: { patientId: row.patientId },
        distinct: ["doctorId"],
        select: { doctorId: true },
      });
      if (authors.length >= 2 && authors.some((a) => a.doctorId === psychologistPetit.id)) {
        return row.patientId;
      }
    }
    throw new Error("No suitable patient in the demo dataset");
  }

  it("hides the other soignants' reports without consent, shows them with it", async () => {
    const patientId = await sharedPatient();
    const consent = { signedAt: "2026-09-01", researchConsent: true, softwareConsent: true };

    await recordCharter(coordinatorGarnier, patientId, { ...consent, sharingConsent: false });
    const ownOnly = await listNotes(psychologistPetit, patientId);
    expect(ownOnly.length).toBeGreaterThan(0);
    expect(ownOnly.every((n) => n.doctor.id === psychologistPetit.id)).toBe(true);
    // The coordination always sees the whole file.
    const all = await listNotes(coordinatorGarnier, patientId);
    expect(all.length).toBeGreaterThan(ownOnly.length);

    await recordCharter(coordinatorGarnier, patientId, { ...consent, sharingConsent: true });
    expect(await listNotes(psychologistPetit, patientId)).toHaveLength(all.length);
  });
});
