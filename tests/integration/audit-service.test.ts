import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  exportAuditLog,
  listAuditLog,
  listPatientAudit,
  type AuditAction,
} from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { addMeasure, addNote } from "@/modules/clinical/service";
import {
  createPatient,
  exportPatients,
  listPatientSummaries,
  listPatients,
  setPatientArchived,
  updatePatient,
  viewPatient,
} from "@/modules/patients/service";
import { getResponse } from "@/modules/questionnaires/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

const newPatient = {
  firstName: "Paul",
  lastName: "Audit",
  birthDate: "1979-11-20",
  phone: "06 39 98 12 34",
  email: "paul.audit@patient.example",
  institute: "RAFAEL" as const,
  primaryDoctorId: null,
};

/** Ids of the entries already in the log (so a test only looks at what it wrote). */
async function snapshot(): Promise<Set<string>> {
  const rows = await db.auditLog.findMany({ select: { id: true } });
  return new Set(rows.map((r) => r.id));
}

/** Entries written after the snapshot, oldest first, as [userId, action, entityType, entityId]. */
async function entriesSince(before: Set<string>) {
  const rows = await db.auditLog.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true, userId: true, action: true, entityType: true, entityId: true },
  });
  return rows
    .filter((r) => !before.has(r.id))
    .map((r) => [r.userId, r.action as AuditAction, r.entityType, r.entityId]);
}

async function outsiderFor(doctor: typeof doctorBesson) {
  const mine = new Set((await listPatients(doctor)).map((p) => p.id));
  return (await listPatients(secretary)).find((p) => !mine.has(p.id))!.id;
}

beforeAll(async () => {
  await resetDatabase();
});

describe("audit trail of patient files", () => {
  it("logs each opening of a patient file, by the secretariat and by the doctor", async () => {
    const since = await snapshot();
    await viewPatient(secretary, "pat_001");
    await viewPatient(doctorMorel, "pat_001");
    expect(await entriesSince(since)).toEqual([
      [secretary.id, "PATIENT_FILE_VIEW", "Patient", "pat_001"],
      [doctorMorel.id, "PATIENT_FILE_VIEW", "Patient", "pat_001"],
    ]);
  });

  it("logs nothing when a doctor forces the id of a patient outside their scope", async () => {
    const outsider = await outsiderFor(doctorBesson);
    const since = await snapshot();
    expect(await viewPatient(doctorBesson, outsider)).toBeNull();
    expect(await entriesSince(since)).toEqual([]);
  });

  it("logs creation, update, archiving and restoration", async () => {
    const since = await snapshot();
    const { id } = await createPatient(secretary, newPatient);
    await updatePatient(secretary, id, { ...newPatient, phone: "06 39 98 12 35" });
    await setPatientArchived(secretary, id, true);
    await setPatientArchived(secretary, id, false);
    expect((await entriesSince(since)).map(([, action, , entityId]) => [action, entityId])).toEqual(
      [
        ["PATIENT_CREATE", id],
        ["PATIENT_UPDATE", id],
        ["PATIENT_ARCHIVE", id],
        ["PATIENT_RESTORE", id],
      ],
    );
  });

  it("logs measures and notes against the patient record", async () => {
    const since = await snapshot();
    await addMeasure(doctorMorel, "pat_001", { type: "PAIN", value: "2" });
    await addNote(doctorMorel, "pat_001", { content: "Note pour l'audit." });
    expect(await entriesSince(since)).toEqual([
      [doctorMorel.id, "MEASURE_CREATE", "Patient", "pat_001"],
      [doctorMorel.id, "NOTE_CREATE", "Patient", "pat_001"],
    ]);
  });

  it("logs the consultation of a questionnaire response", async () => {
    const assignment = await db.questionnaireAssignment.findFirstOrThrow({
      where: { status: "COMPLETED" },
      select: { id: true, patientId: true },
    });
    const since = await snapshot();
    expect(await getResponse(secretary, assignment.id)).not.toBeNull();
    expect(await entriesSince(since)).toEqual([
      [secretary.id, "RESPONSE_VIEW", "Patient", assignment.patientId],
    ]);
  });

  it("shows the latest accesses on the file, newest first, for that patient only", async () => {
    const history = await listPatientAudit(secretary, "pat_001");
    expect(history.length).toBeGreaterThan(0);
    expect(history.every((e) => e.entityType === "Patient" && e.entityId === "pat_001")).toBe(true);
    expect(
      history.some((e) => e.action === "NOTE_CREATE" && e.user.name === doctorMorel.name),
    ).toBe(true);
    const times = history.map((e) => e.createdAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});

describe("audit log access", () => {
  it("is readable by the secretariat only", async () => {
    const { total, entries } = await listAuditLog(secretary);
    expect(total).toBeGreaterThan(0);
    expect(entries.length).toBeLessThanOrEqual(100);
    for (const user of [doctorMorel, patientCamille]) {
      await expect(listAuditLog(user)).rejects.toThrow(AccessDeniedError);
      await expect(listPatientAudit(user, "pat_001")).rejects.toThrow(AccessDeniedError);
      await expect(exportAuditLog(user)).rejects.toThrow(AccessDeniedError);
    }
  });

  it("filters by action and counts the matching entries", async () => {
    const { total, entries } = await listAuditLog(secretary, { action: "MEASURE_CREATE" });
    expect(total).toBe(1);
    expect(entries.map((e) => e.action)).toEqual(["MEASURE_CREATE"]);
  });

  it("logs its own export", async () => {
    const before = await db.auditLog.count();
    const exported = await exportAuditLog(secretary);
    expect(exported).toHaveLength(before);
    const last = await db.auditLog.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
    expect([last.userId, last.action, last.entityType]).toEqual([
      secretary.id,
      "AUDIT_EXPORT",
      "AuditLog",
    ]);
  });
});

describe("patient list export", () => {
  it("exports the filtered list for the secretariat and logs it", async () => {
    const since = await snapshot();
    const rows = await exportPatients(secretary, { institute: "HARTMANN" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((p) => p.institute === "HARTMANN")).toBe(true);
    expect(await entriesSince(since)).toEqual([
      [secretary.id, "PATIENT_LIST_EXPORT", "Patient", null],
    ]);
  });

  it("is refused to doctors and patients", async () => {
    await expect(exportPatients(doctorMorel)).rejects.toThrow(AccessDeniedError);
    await expect(exportPatients(patientCamille)).rejects.toThrow(AccessDeniedError);
  });
});

describe("patient summaries (labels for audit entries)", () => {
  it("stays within the doctor's scope", async () => {
    const outsider = await outsiderFor(doctorBesson);
    const mine = (await listPatients(doctorBesson))[0].id;
    const names = await listPatientSummaries(doctorBesson, [mine, outsider]);
    expect(names.map((p) => p.id)).toEqual([mine]);
    await expect(listPatientSummaries(patientCamille, ["pat_001"])).rejects.toThrow(
      AccessDeniedError,
    );
  });
});
