import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getPathwayIndicators, indicatorWindow } from "@/modules/analytics/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assignQuestionnaire } from "@/modules/questionnaires/service";
import { coordinatorGarnier, doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

const now = new Date();
const { since } = indicatorWindow(now);

/** Independent SQL computations of a few indicators (PLAN.md §12). */
async function sqlCount(query: TemplateStringsArray, ...values: unknown[]) {
  const [row] = await db.$queryRaw<{ n: bigint }[]>(query, ...values);
  return Number(row.n);
}

describe("pathway indicators", () => {
  it("match an independent SQL computation", async () => {
    const data = await getPathwayIndicators(coordinatorGarnier, now);

    const total =
      await sqlCount`SELECT count(*) AS n FROM "Referral" WHERE "createdAt" >= ${since}`;
    expect(data.referrals.total).toBe(total);

    const decided = await sqlCount`
      SELECT count(*) AS n FROM "Referral"
      WHERE "createdAt" >= ${since} AND status IN ('ACCEPTEE', 'REFUSEE') AND "decidedAt" IS NOT NULL`;
    const accepted = await sqlCount`
      SELECT count(*) AS n FROM "Referral"
      WHERE "createdAt" >= ${since} AND status = 'ACCEPTEE' AND "decidedAt" IS NOT NULL`;
    expect(data.referrals.acceptanceRate.n).toBe(decided);
    expect(data.referrals.acceptanceRate.value).toBeCloseTo(accepted / decided, 3);

    const held = await sqlCount`
      SELECT count(*) AS n FROM "Appointment"
      WHERE "startsAt" >= ${since} AND "startsAt" < ${now} AND status IN ('DONE', 'NO_SHOW')`;
    const noShows = await sqlCount`
      SELECT count(*) AS n FROM "Appointment"
      WHERE "startsAt" >= ${since} AND "startsAt" < ${now} AND status = 'NO_SHOW'`;
    expect(data.attendance.noShowRate.n).toBe(held);
    expect(data.attendance.noShowRate.value).toBeCloseTo(noShows / held, 3);

    const done = await sqlCount`
      SELECT count(*) AS n FROM "Appointment"
      WHERE "startsAt" >= ${since} AND "startsAt" < ${now} AND status = 'DONE'`;
    expect(data.attendance.byDiscipline.reduce((sum, d) => sum + d.count, 0)).toBe(done);

    const statuses = await db.$queryRaw<{ status: string; n: bigint }[]>`
      SELECT status, count(*) AS n FROM "Pathway" GROUP BY status`;
    for (const { status, n } of statuses) {
      expect(data.pathways.byStatus.find((s) => s.status === status)?.count).toBe(Number(n));
    }

    const open = await sqlCount`SELECT count(*) AS n FROM "RecallEntry" WHERE "resolvedAt" IS NULL`;
    expect(data.recalls.open).toBe(open);
  });

  it("gives quality-of-life outcomes to the coordination only", async () => {
    const coordination = await getPathwayIndicators(coordinatorGarnier, now);
    expect(coordination.pathways.qualityOfLife?.initial.n).toBeGreaterThanOrEqual(5);
    expect(coordination.pathways.qualityOfLife?.latest.value).toBeGreaterThan(
      coordination.pathways.qualityOfLife!.initial.value!,
    );
    const desk = await getPathwayIndicators(secretary, now);
    expect(desk.pathways.qualityOfLife).toBeNull();
  });

  it("is refused to soignants and patients", async () => {
    await expect(getPathwayIndicators(doctorMorel)).rejects.toThrow(AccessDeniedError);
    await expect(getPathwayIndicators(patientCamille)).rejects.toThrow(AccessDeniedError);
  });
});

/** Sends a published satisfaction questionnaire to two patients without a pending one. */
async function sendQuestionnaire(): Promise<string[]> {
  const questionnaire = await db.questionnaire.findFirstOrThrow({
    where: { status: "PUBLISHED", category: "SATISFACTION" },
    select: { id: true },
  });
  const patients = await db.patient.findMany({
    where: {
      archivedAt: null,
      assignments: { none: { questionnaireId: questionnaire.id, status: "PENDING" } },
    },
    take: 2,
    select: { id: true },
  });
  const ids = patients.map((p) => p.id);
  await assignQuestionnaire(secretary, { questionnaireId: questionnaire.id, patientIds: ids });
  return ids;
}

describe("extended audit", () => {
  it("traces the sending of a questionnaire to each patient", async () => {
    const patients = await sendQuestionnaire();
    for (const patientId of patients) {
      expect(
        await db.auditLog.count({
          where: { action: "QUESTIONNAIRE_SEND", entityType: "Patient", entityId: patientId },
        }),
      ).toBe(1);
    }
  });
});
