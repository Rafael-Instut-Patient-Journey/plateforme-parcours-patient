import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDatabase, todayRange } from "./helpers";

beforeAll(resetDatabase);

describe("demo dataset (PLAN.md §9)", () => {
  it("has 7 soignants of 7 disciplines, 2 coordinators, 2 secretaries, 5 patient accounts and 44 patients", async () => {
    expect(await db.user.count({ where: { role: "SOIGNANT" } })).toBe(7);
    const disciplines = await db.user.groupBy({
      by: ["discipline"],
      where: { role: "SOIGNANT" },
      _count: true,
    });
    expect(disciplines).toHaveLength(7);
    expect(await db.user.count({ where: { role: "COORDINATION" } })).toBe(2);
    expect(await db.user.count({ where: { role: "SECRETARIAT" } })).toBe(2);
    // The demo patient, and four patients who use the messaging (phase 12).
    expect(await db.user.count({ where: { role: "PATIENT" } })).toBe(5);
    expect(await db.patient.count()).toBe(44);
    const institutes = await db.patient.groupBy({ by: ["institute"], _count: true });
    expect(institutes).toHaveLength(3);
  });

  it("gives every patient a coordinator, and a care team and a charter once the pathway started", async () => {
    expect(await db.patient.count({ where: { coordinatorId: null } })).toBe(0);
    const started = { pathways: { some: { startedAt: { not: null } } } };
    expect(await db.patient.count({ where: { ...started, careTeam: { none: {} } } })).toBe(0);
    expect(await db.patient.count({ where: { ...started, charter: null } })).toBe(0);
    expect(await db.charter.count()).toBe(40);
    // Every soignant seen in an appointment is in the patient's care team.
    const outside = await db.$queryRawUnsafe<{ n: number }[]>(
      `SELECT COUNT(*)::int AS n FROM "Appointment" a JOIN "User" u ON u.id = a."doctorId"
        WHERE u.role = 'SOIGNANT' AND NOT EXISTS (
          SELECT 1 FROM "CareTeamMember" c WHERE c."patientId" = a."patientId" AND c."userId" = a."doctorId")`,
    );
    expect(outside[0].n).toBe(0);
  });

  it("has two satisfaction surveys with 250 to 350 responses, and two clinical scales", async () => {
    const published = { status: "PUBLISHED" as const };
    expect(
      await db.questionnaire.count({ where: { ...published, category: "SATISFACTION" } }),
    ).toBe(2);
    expect(
      await db.questionnaire.count({ where: { ...published, category: { not: "SATISFACTION" } } }),
    ).toBe(2);
    const responses = await db.response.count({
      where: { assignment: { questionnaire: { category: "SATISFACTION" } } },
    });
    expect(responses).toBeGreaterThanOrEqual(250);
    expect(responses).toBeLessThanOrEqual(350);
  });

  it("has a pathway per patient, open requests and day-hospital sessions to plan", async () => {
    expect(await db.pathway.count()).toBe(44);
    expect(await db.pathway.count({ where: { status: "HDJ_A_PLANIFIER" } })).toBe(4);
    expect(
      await db.referral.count({ where: { status: { in: ["A_TRAITER", "EN_COMMISSION"] } } }),
    ).toBe(6);
    // Every started pathway has its initial review, before any follow-up.
    const withoutInitial = await db.pathway.count({
      where: { startedAt: { not: null }, reviews: { none: { kind: "INITIAL" } } },
    });
    expect(withoutInitial).toBe(0);
  });

  it("has about 12 appointments today with 2 or 3 patients already waiting", async () => {
    const today = await db.appointment.findMany({ where: { startsAt: todayRange() } });
    expect(today.length).toBeGreaterThanOrEqual(10);
    expect(today.length).toBeLessThanOrEqual(14);
    const waiting = today.filter((a) => a.status === "ARRIVED");
    expect(waiting.length).toBeGreaterThanOrEqual(2);
    expect(waiting.length).toBeLessThanOrEqual(3);
  });
});
