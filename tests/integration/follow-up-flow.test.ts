import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { ConflictError } from "@/lib/errors";
import { attendanceFacts } from "@/modules/appointments/queries";
import {
  createAppointment,
  listWeekAppointments,
  markNoShow,
} from "@/modules/appointments/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import {
  addRecallAttempt,
  createRecall,
  decideLostToFollowUp,
  listAbsenceChecks,
  listLostToFollowUpAlerts,
  listRecalls,
  resolveAbsenceCheck,
  resolveRecall,
} from "@/modules/follow-up/service";
import { addDays, startOfWeek, toDateParam } from "@/lib/dates";
import {
  coordinatorGarnier,
  doctorBesson,
  doctorMorel,
  patientCamille,
  secretary,
} from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

/** A scheduled appointment of Dr Morel's care team, one hour ago (missed). */
async function missedAppointment() {
  const member = await db.careTeamMember.findFirstOrThrow({
    where: {
      userId: doctorMorel.id,
      patient: { archivedAt: null, recallEntries: { none: { status: "OUVERT" } } },
    },
    select: { patientId: true },
  });
  return db.appointment.create({
    data: {
      patientId: member.patientId,
      doctorId: doctorMorel.id,
      startsAt: new Date(Date.now() - 60 * 60_000),
      motive: "Consultation de suivi",
    },
  });
}

describe("absence → one-click confirmation → recall list", () => {
  it("asks the practitioner to confirm after a no-show, and only them", async () => {
    const appointment = await missedAppointment();
    await expect(markNoShow(doctorBesson, appointment.id)).rejects.toThrow(
      "Rendez-vous introuvable",
    );
    await markNoShow(doctorMorel, appointment.id);
    const checks = await listAbsenceChecks(doctorMorel);
    const check = checks.find((c) => c.appointment.id === appointment.id)!;
    expect(check.patient.id).toBe(appointment.patientId);
    expect((await listAbsenceChecks(doctorBesson)).some((c) => c.id === check.id)).toBe(false);
    await expect(listAbsenceChecks(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(resolveAbsenceCheck(doctorBesson, check.id, "TOUJOURS_SUIVI")).rejects.toThrow(
      AccessDeniedError,
    );
  });

  it("puts the patient on the recall list when the practitioner answers « à rappeler »", async () => {
    const appointment = await missedAppointment();
    await markNoShow(secretary, appointment.id);
    const check = (await listAbsenceChecks(doctorMorel)).find(
      (c) => c.appointment.id === appointment.id,
    )!;
    await resolveAbsenceCheck(doctorMorel, check.id, "A_RAPPELER");
    await expect(resolveAbsenceCheck(doctorMorel, check.id, "A_RAPPELER")).rejects.toThrow(
      ConflictError,
    );
    const recalls = await listRecalls(secretary);
    const entry = recalls.find((r) => r.patient.id === appointment.patientId)!;
    expect(entry).toMatchObject({ reason: "ABSENCE", status: "OUVERT" });
    expect(entry.priority.reasons.join(" ")).toMatch(/absences? sans prévenir/);
  });

  it("answers every pending absence of the same patient in one click", async () => {
    const first = await missedAppointment();
    const second = await db.appointment.create({
      data: {
        patientId: first.patientId,
        doctorId: doctorMorel.id,
        startsAt: new Date(Date.now() - 2 * 60 * 60_000),
        motive: "Consultation de suivi",
      },
    });
    await markNoShow(secretary, first.id);
    await markNoShow(secretary, second.id);
    const pending = (await listAbsenceChecks(doctorMorel)).filter(
      (c) => c.patient.id === first.patientId,
    );
    expect(pending.length).toBeGreaterThanOrEqual(2);
    await resolveAbsenceCheck(doctorMorel, pending[0].id, "TOUJOURS_SUIVI");
    expect(
      (await listAbsenceChecks(doctorMorel)).some((c) => c.patient.id === first.patientId),
    ).toBe(false);
  });

  it("logs attempts, raises the priority, and closes the recall", async () => {
    const recalls = await listRecalls(secretary);
    const entry = recalls.find((r) => r.reason === "ABSENCE" && r.attempts.length === 0)!;
    const before = entry.priority.score;
    await addRecallAttempt(secretary, entry.id, {
      channel: "APPEL",
      outcome: "INJOIGNABLE",
      note: "",
    });
    await addRecallAttempt(coordinatorGarnier, entry.id, {
      channel: "SMS",
      outcome: "MESSAGE_LAISSE",
      note: "",
    });
    const after = (await listRecalls(secretary)).find((r) => r.id === entry.id)!;
    expect(after.priority.score).toBe(before + 4);
    expect(after.attempts.map((a) => a.channel)).toEqual(["SMS", "APPEL"]);

    await resolveRecall(secretary, entry.id, { resolution: "Rendez-vous reprogrammé." });
    expect((await listRecalls(secretary)).some((r) => r.id === entry.id)).toBe(false);
    await expect(
      addRecallAttempt(secretary, entry.id, { channel: "APPEL", outcome: "JOINT", note: "" }),
    ).rejects.toThrow("Ce rappel est déjà clos.");
  });

  it("orders the open list by priority and keeps it from soignants and patients", async () => {
    const scores = (await listRecalls(coordinatorGarnier)).map((r) => r.priority.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    await expect(listRecalls(doctorMorel)).rejects.toThrow(AccessDeniedError);
    await expect(listRecalls(patientCamille)).rejects.toThrow(AccessDeniedError);
  });

  it("refuses a second open recall for the same patient", async () => {
    const open = await db.recallEntry.findFirstOrThrow({ where: { status: "OUVERT" } });
    await expect(
      createRecall(secretary, { patientId: open.patientId, reason: "INJOIGNABLE", note: "" }),
    ).rejects.toThrow(ConflictError);
  });
});

describe("lost to follow-up", () => {
  it("alerts the coordination on two consecutive absences, and lets it decide", async () => {
    const alerts = await listLostToFollowUpAlerts(coordinatorGarnier);
    expect(alerts.length).toBeGreaterThanOrEqual(2);
    const [kept, lost] = alerts;
    expect(kept.signals.join(" ")).toMatch(/absences consécutives|tentatives|jours sans venue/);

    await decideLostToFollowUp(coordinatorGarnier, kept.id, { decision: "MAINTENIR" });
    await decideLostToFollowUp(coordinatorGarnier, lost.id, {
      decision: "PERDU_DE_VUE",
      reason: "Plus de nouvelles malgré trois relances.",
    });
    const remaining = (await listLostToFollowUpAlerts(coordinatorGarnier)).map((a) => a.id);
    expect(remaining).not.toContain(kept.id);
    expect(remaining).not.toContain(lost.id);
    expect(await db.pathway.findUniqueOrThrow({ where: { id: lost.id } })).toMatchObject({
      status: "PERDU_DE_VUE",
      endReason: "Plus de nouvelles malgré trois relances.",
    });
  });

  it("is a coordination decision only", async () => {
    await expect(listLostToFollowUpAlerts(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(listLostToFollowUpAlerts(doctorMorel)).rejects.toThrow(AccessDeniedError);
  });

  it("counts absences since the last visit, ignoring cancellations", async () => {
    const patientId = "pat_001";
    const now = new Date();
    const at = (days: number) => new Date(now.getTime() - days * 86_400_000);
    const before = (await attendanceFacts([patientId], now)).get(patientId)!;
    await db.appointment.createMany({
      data: [
        { patientId, doctorId: doctorMorel.id, startsAt: at(3), motive: "x", status: "NO_SHOW" },
        { patientId, doctorId: doctorMorel.id, startsAt: at(2), motive: "x", status: "CANCELLED" },
        { patientId, doctorId: doctorMorel.id, startsAt: at(1), motive: "x", status: "NO_SHOW" },
      ],
    });
    const facts = (await attendanceFacts([patientId], now)).get(patientId)!;
    expect(facts.consecutiveNoShows).toBe(before.consecutiveNoShows + 2);
    expect(facts.lastVisitAt).toEqual(before.lastVisitAt);
  });
});

describe("week planning", () => {
  it("shows every agenda to the desk, with filters, and only their own to a soignant", async () => {
    const start = startOfWeek(new Date());
    const range = { start, end: addDays(start, 7) };
    const all = await listWeekAppointments(secretary, range);
    const mine = await listWeekAppointments(doctorMorel, range);
    expect(all.length).toBeGreaterThan(mine.length);
    expect(mine.every((a) => a.doctor.id === doctorMorel.id)).toBe(true);
    const nutrition = await listWeekAppointments(coordinatorGarnier, range, {
      discipline: "NUTRITION",
    });
    expect(nutrition.every((a) => a.doctor.discipline === "NUTRITION")).toBe(true);
    // A soignant cannot widen the scope through filters.
    const forced = await listWeekAppointments(doctorMorel, range, { doctorId: doctorBesson.id });
    expect(forced).toEqual([]);
    await expect(listWeekAppointments(patientCamille, range)).rejects.toThrow(AccessDeniedError);
  });

  it("records the appointment mode", async () => {
    const { id } = await createAppointment(secretary, {
      patientId: "pat_001",
      doctorId: doctorMorel.id,
      date: toDateParam(addDays(new Date(), 4)),
      time: "15:00",
      motive: "Point téléphonique",
      mode: "TELEPHONE",
    });
    expect((await db.appointment.findUniqueOrThrow({ where: { id } })).mode).toBe("TELEPHONE");
  });
});
