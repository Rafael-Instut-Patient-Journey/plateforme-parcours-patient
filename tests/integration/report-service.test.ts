import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AccessDeniedError } from "@/modules/auth/errors";
import { listPatients } from "@/modules/patients/service";
import { listPatientResponses } from "@/modules/questionnaires/service";
import { getPatientReport } from "@/modules/reports/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

async function reportAudits(patientId: string) {
  return db.auditLog.count({ where: { action: "PATIENT_REPORT", entityId: patientId } });
}

beforeAll(resetDatabase);

describe("patient report — access", () => {
  it("is refused to the secretariat (clinical data) and to patients", async () => {
    await expect(getPatientReport(secretary, "pat_001")).rejects.toThrow(AccessDeniedError);
    await expect(getPatientReport(patientCamille, "pat_001")).rejects.toThrow(AccessDeniedError);
  });

  it("returns nothing, and logs nothing, for a patient outside the doctor's scope", async () => {
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id))!.id;
    expect(await getPatientReport(doctorBesson, outsider)).toBeNull();
    expect(await getPatientReport(doctorBesson, "inexistant")).toBeNull();
    expect(await reportAudits(outsider)).toBe(0);
  });
});

describe("patient report — content", () => {
  it("gathers every piece of the file and logs one audit entry", async () => {
    const before = await reportAudits("pat_001");
    const now = new Date();
    const report = (await getPatientReport(doctorMorel, "pat_001", now))!;
    expect(await reportAudits("pat_001")).toBe(before + 1);

    const [appointments, measures, notes, assignments, completed] = await Promise.all([
      db.appointment.count({ where: { patientId: "pat_001" } }),
      db.measure.count({ where: { patientId: "pat_001" } }),
      db.consultationNote.count({ where: { patientId: "pat_001" } }),
      db.questionnaireAssignment.count({ where: { patientId: "pat_001" } }),
      db.questionnaireAssignment.count({ where: { patientId: "pat_001", status: "COMPLETED" } }),
    ]);

    expect(report.patient.id).toBe("pat_001");
    expect(report.authorName).toBe(doctorMorel.name);
    expect(report.generatedAt).toBe(now);
    expect(report.appointments.upcoming.length + report.appointments.past.length).toBe(
      appointments,
    );
    expect(report.measures.newestFirst).toHaveLength(measures);
    expect(report.notes).toHaveLength(notes);
    expect(report.assignments).toHaveLength(assignments);
    expect(report.responses).toHaveLength(completed);
    expect(report.stats.questionnairesSent).toBe(assignments);
    expect(report.stats.questionnairesCompleted).toBe(completed);
  });

  it("computes the summary figures from the database (independent count)", async () => {
    const report = (await getPatientReport(doctorMorel, "pat_001"))!;
    const done = await db.appointment.findMany({
      where: { patientId: "pat_001", status: "DONE" },
      orderBy: { startsAt: "desc" },
      select: { id: true },
    });
    expect(report.stats.consultations).toBe(done.length);
    expect(report.stats.lastConsultation?.id).toBe(done[0]?.id);
    expect(report.stats.missed).toBe(
      await db.appointment.count({ where: { patientId: "pat_001", status: "NO_SHOW" } }),
    );

    const likert = await db.answer.aggregate({
      where: {
        question: { type: "LIKERT_5" },
        valueNumber: { not: null },
        response: { assignment: { patientId: "pat_001" } },
      },
      _avg: { valueNumber: true },
      _count: true,
    });
    expect(report.highlights.satisfactionAnswers).toBe(likert._count);
    expect(report.highlights.satisfactionAverage).toBe(
      Math.round(likert._avg.valueNumber! * 10) / 10,
    );

    const weights = await db.measure.findMany({
      where: { patientId: "pat_001", type: "WEIGHT" },
      orderBy: { measuredAt: "asc" },
      select: { value: true },
    });
    const weight = report.measures.summaries.find((s) => s.type === "WEIGHT")!;
    expect(weight.count).toBe(weights.length);
    expect(weight.latest.value).toBe(weights.at(-1)!.value);
    expect(weight.min).toBe(Math.min(...weights.map((w) => w.value)));
  });

  it("lists measures newest first and responses with their answers", async () => {
    const report = (await getPatientReport(doctorMorel, "pat_001"))!;
    const times = report.measures.newestFirst.map((m) => new Date(m.measuredAt).getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const first = report.responses[0];
    expect(first.items.length).toBeGreaterThan(0);
    expect(first.items.some((i) => i.valueNumber !== null || i.valueText !== null)).toBe(true);
  });
});

describe("listPatientResponses", () => {
  it("is scoped like the other response reads", async () => {
    expect((await listPatientResponses(secretary, "pat_001")).length).toBeGreaterThan(0);
    await expect(listPatientResponses(patientCamille, "pat_001")).rejects.toThrow(
      AccessDeniedError,
    );
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id))!.id;
    await expect(listPatientResponses(doctorBesson, outsider)).rejects.toThrow(
      "Patient introuvable",
    );
  });
});
