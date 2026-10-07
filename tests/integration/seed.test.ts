import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";

function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { gte: start, lt: end };
}

describe("demo dataset (PLAN.md §9)", () => {
  it("has 4 doctors, 2 secretaries, 1 patient account and ~40 patients", async () => {
    expect(await db.user.count({ where: { role: "MEDECIN" } })).toBe(4);
    expect(await db.user.count({ where: { role: "SECRETARIAT" } })).toBe(2);
    expect(await db.user.count({ where: { role: "PATIENT" } })).toBe(1);
    expect(await db.patient.count()).toBe(40);
    const institutes = await db.patient.groupBy({ by: ["institute"], _count: true });
    expect(institutes).toHaveLength(2);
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
