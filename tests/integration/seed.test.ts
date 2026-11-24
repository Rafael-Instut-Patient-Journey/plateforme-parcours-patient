import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resetDatabase, todayRange } from "./helpers";

beforeAll(resetDatabase);

describe("demo dataset (PLAN.md §9)", () => {
  it("has 7 soignants of 7 disciplines, 2 coordinators, 2 secretaries and ~40 patients", async () => {
    expect(await db.user.count({ where: { role: "SOIGNANT" } })).toBe(7);
    const disciplines = await db.user.groupBy({
      by: ["discipline"],
      where: { role: "SOIGNANT" },
      _count: true,
    });
    expect(disciplines).toHaveLength(7);
    expect(await db.user.count({ where: { role: "COORDINATION" } })).toBe(2);
    expect(await db.user.count({ where: { role: "SECRETARIAT" } })).toBe(2);
    expect(await db.user.count({ where: { role: "PATIENT" } })).toBe(1);
    expect(await db.patient.count()).toBe(40);
    const institutes = await db.patient.groupBy({ by: ["institute"], _count: true });
    expect(institutes).toHaveLength(3);
  });

  it("gives every patient a referring coordinator, a care team and a charter", async () => {
    expect(await db.patient.count({ where: { coordinatorId: null } })).toBe(0);
    expect(await db.patient.count({ where: { careTeam: { none: {} } } })).toBe(0);
    expect(await db.charter.count()).toBe(40);
    // Every soignant seen in an appointment is in the patient's care team.
    const outside = await db.$queryRawUnsafe<{ n: number }[]>(
      `SELECT COUNT(*)::int AS n FROM "Appointment" a JOIN "User" u ON u.id = a."doctorId"
        WHERE u.role = 'SOIGNANT' AND NOT EXISTS (
          SELECT 1 FROM "CareTeamMember" c WHERE c."patientId" = a."patientId" AND c."userId" = a."doctorId")`,
    );
    expect(outside[0].n).toBe(0);
  });

  it("has two published questionnaires and 250 to 350 responses", async () => {
    expect(await db.questionnaire.count({ where: { status: "PUBLISHED" } })).toBe(2);
    const responses = await db.response.count();
    expect(responses).toBeGreaterThanOrEqual(250);
    expect(responses).toBeLessThanOrEqual(350);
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
