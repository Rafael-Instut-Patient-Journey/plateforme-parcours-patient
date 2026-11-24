import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { AccessDeniedError } from "@/modules/auth/errors";
import { getDashboard } from "@/modules/dashboard/service";
import {
  assignQuestionnaire,
  getAssignmentForAnswering,
  listOwnAssignments,
  submitResponse,
} from "@/modules/questionnaires/service";
import { doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

/** Independent computation in SQL, with the same definitions as the dashboard. */
async function sqlIndicators(from: Date, to: Date, where = "TRUE") {
  const [sat] = await db.$queryRawUnsafe<{ avg: number | null }[]>(
    `SELECT AVG(a."valueNumber")::float AS avg
       FROM "Answer" a
       JOIN "Question" q ON q.id = a."questionId"
       JOIN "Response" r ON r.id = a."responseId"
       JOIN "QuestionnaireAssignment" qa ON qa.id = r."assignmentId"
       JOIN "Questionnaire" qn ON qn.id = qa."questionnaireId" AND qn.category = 'SATISFACTION'
       JOIN "Patient" p ON p.id = qa."patientId"
       LEFT JOIN "Appointment" ap ON ap.id = qa."appointmentId"
      WHERE q.type = 'LIKERT_5' AND r."submittedAt" >= $1 AND r."submittedAt" < $2 AND ${where}`,
    from,
    to,
  );
  const [npsRow] = await db.$queryRawUnsafe<{ nps: number; n: number }[]>(
    `SELECT ROUND(100.0 * (COUNT(*) FILTER (WHERE a."valueNumber" >= 9)
                          - COUNT(*) FILTER (WHERE a."valueNumber" <= 6)) / COUNT(*))::int AS nps,
            COUNT(*)::int AS n
       FROM "Answer" a
       JOIN "Question" q ON q.id = a."questionId"
       JOIN "Response" r ON r.id = a."responseId"
       JOIN "QuestionnaireAssignment" qa ON qa.id = r."assignmentId"
       JOIN "Questionnaire" qn ON qn.id = qa."questionnaireId" AND qn.category = 'SATISFACTION'
       JOIN "Patient" p ON p.id = qa."patientId"
       LEFT JOIN "Appointment" ap ON ap.id = qa."appointmentId"
      WHERE q.type = 'NPS_0_10' AND r."submittedAt" >= $1 AND r."submittedAt" < $2 AND ${where}`,
    from,
    to,
  );
  const [rate] = await db.$queryRawUnsafe<{ rate: number }[]>(
    `SELECT (COUNT(*) FILTER (WHERE qa.status = 'COMPLETED'))::float / COUNT(*) AS rate
       FROM "QuestionnaireAssignment" qa
       JOIN "Questionnaire" qn ON qn.id = qa."questionnaireId" AND qn.category = 'SATISFACTION'
       JOIN "Patient" p ON p.id = qa."patientId"
       LEFT JOIN "Appointment" ap ON ap.id = qa."appointmentId"
      WHERE qa."sentAt" >= $1 AND qa."sentAt" < $2 AND ${where}`,
    from,
    to,
  );
  const [wait] = await db.$queryRawUnsafe<{ avg: number }[]>(
    `SELECT AVG(EXTRACT(EPOCH FROM (a."calledAt" - a."arrivedAt")) / 60)::float AS avg
       FROM "Appointment" a
       JOIN "Patient" p ON p.id = a."patientId"
      WHERE a."arrivedAt" IS NOT NULL AND a."calledAt" IS NOT NULL
        AND a."startsAt" >= $1 AND a."startsAt" < $2`,
    from,
    to,
  );
  return {
    satisfaction: sat.avg,
    nps: npsRow.nps,
    npsN: npsRow.n,
    rate: rate.rate,
    wait: wait.avg,
  };
}

describe("dashboard indicators match an independent SQL computation", () => {
  it("over the last 12 months, all institutes", async () => {
    const data = await getDashboard(secretary, { period: "12m" });
    const sql = await sqlIndicators(data.range.from, data.range.to);
    expect(data.kpis.satisfaction.value).toBeCloseTo(sql.satisfaction!, 2);
    expect(data.kpis.nps.value).toBe(sql.nps);
    expect(data.kpis.nps.n).toBe(sql.npsN);
    expect(data.kpis.responseRate.value).toBeCloseTo(sql.rate, 3);
    expect(data.kpis.wait.value).toBeCloseTo(sql.wait, 1);
    expect(data.kpis.responses).toBeGreaterThanOrEqual(250);
  });

  it("for one institute", async () => {
    const data = await getDashboard(secretary, { period: "6m", institute: "HARTMANN" });
    const sql = await sqlIndicators(data.range.from, data.range.to, `p.institute = 'HARTMANN'`);
    expect(data.kpis.satisfaction.value).toBeCloseTo(sql.satisfaction!, 2);
    expect(data.kpis.nps.value).toBe(sql.nps);
  });

  it("limits a doctor to their patients, whatever doctor is requested", async () => {
    const data = await getDashboard(doctorMorel, { period: "6m", doctorId: "usr_doc_besson" });
    expect(data.filters.doctorId).toBe(doctorMorel.id);
    const sql = await sqlIndicators(
      data.range.from,
      data.range.to,
      `ap."doctorId" = '${doctorMorel.id}'`,
    );
    expect(data.kpis.satisfaction.value).toBeCloseTo(sql.satisfaction!, 2);
    expect(data.kpis.nps.value).toBe(sql.nps);
    const all = await getDashboard(secretary, { period: "6m" });
    expect(data.kpis.responses).toBeLessThan(all.kpis.responses);
  });

  it("is refused to patients", async () => {
    await expect(getDashboard(patientCamille, {})).rejects.toThrow(AccessDeniedError);
  });

  it("changes as soon as a new response is submitted", async () => {
    const before = await getDashboard(secretary, { period: "30j" });
    await assignQuestionnaire(secretary, {
      questionnaireId: "qst_satisfaction",
      patientIds: ["pat_001"],
    });
    const assignment = (await listOwnAssignments(patientCamille)).find(
      (a) => a.status === "PENDING",
    )!;
    const { questions } = await getAssignmentForAnswering(patientCamille, assignment.id);
    await submitResponse(
      patientCamille,
      assignment.id,
      Object.fromEntries(
        questions.filter((q) => q.required).map((q) => [q.id, q.type === "NPS_0_10" ? 0 : 1]),
      ),
    );
    const after = await getDashboard(secretary, { period: "30j" });
    expect(after.kpis.responses).toBe(before.kpis.responses + 1);
    expect(after.kpis.satisfaction.value!).toBeLessThan(before.kpis.satisfaction.value!);
    expect(after.kpis.nps.detractors).toBe(before.kpis.nps.detractors + 1);
  });
});
