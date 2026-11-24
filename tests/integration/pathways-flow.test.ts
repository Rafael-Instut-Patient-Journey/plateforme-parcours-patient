import { beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { db } from "@/lib/db";
import { BusinessError, ConflictError } from "@/lib/errors";
import { createAppointment } from "@/modules/appointments/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { getDashboard } from "@/modules/dashboard/service";
import { hdjSessions } from "@/modules/pathways/rules";
import {
  convokeHdj,
  createReferral,
  decideReferral,
  getHdjPlanning,
  getPatientPathway,
  listCaresToSchedule,
  listPathways,
  recordReview,
  scheduleHdj,
} from "@/modules/pathways/service";
import { getResponse, listPatientAssignments } from "@/modules/questionnaires/service";
import { getAssignmentForAnswering, submitResponse } from "@/modules/questionnaires/service";
import type { CurrentUser } from "@/modules/auth/types";
import {
  coordinatorGarnier,
  doctorMorel,
  patientCamille,
  psychologistPetit,
  secretary,
} from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

const today = () => new Date().toISOString().slice(0, 10);

const referral = {
  channel: "MEDECIN_PARTENAIRE" as const,
  referrerName: "Dr Anne Collin",
  referrerOrganisation: "Hôpital franco-britannique",
  firstName: "Odile",
  lastName: "Parcours",
  birthDate: "1962-04-18",
  phone: "06 39 98 55 01",
  email: "odile.parcours@patient.example",
  institute: "SHAPTAL" as const,
  needs: ["FATIGUE" as const, "DENUTRITION" as const],
  urgent: false,
  comment: "",
};

const auditCount = (action: string, entityId?: string) =>
  db.auditLog.count({ where: { action, ...(entityId ? { entityId } : {}) } });

describe("referrals", () => {
  it("sends website requests to the commission, others straight to treatment (audited)", async () => {
    const web = await createReferral(secretary, { ...referral, channel: "SITE_WEB" });
    const direct = await createReferral(coordinatorGarnier, referral);
    const rows = await db.referral.findMany({
      where: { id: { in: [web.id, direct.id] } },
      select: { id: true, status: true },
    });
    expect(Object.fromEntries(rows.map((r) => [r.id, r.status]))).toEqual({
      [web.id]: "EN_COMMISSION",
      [direct.id]: "A_TRAITER",
    });
    expect(await auditCount("REFERRAL_CREATE", web.id)).toBe(1);
  });

  it("is refused to soignants and patients, and validated on the server", async () => {
    await expect(createReferral(doctorMorel, referral)).rejects.toThrow(AccessDeniedError);
    await expect(createReferral(patientCamille, referral)).rejects.toThrow(AccessDeniedError);
    await expect(createReferral(secretary, { ...referral, needs: [] })).rejects.toThrow(ZodError);
  });

  it("requires a reason to refuse, and cannot decide twice", async () => {
    const { id } = await createReferral(secretary, { ...referral, email: "refus@patient.example" });
    await expect(
      decideReferral(secretary, id, { decision: "REFUSE", comment: "" }),
    ).rejects.toThrow(ZodError);
    await decideReferral(secretary, id, { decision: "REFUSE", comment: "Hors critères." });
    await expect(
      decideReferral(secretary, id, { decision: "REFUSE", comment: "Encore." }),
    ).rejects.toThrow(ConflictError);
  });

  it("refuses to open a second pathway for a patient already followed", async () => {
    const camille = await db.patient.findUniqueOrThrow({ where: { id: "pat_001" } });
    const { id } = await createReferral(secretary, { ...referral, email: camille.email });
    await expect(
      decideReferral(secretary, id, {
        decision: "ACCEPT",
        coordinatorId: coordinatorGarnier.id,
        comment: "",
      }),
    ).rejects.toThrow("Ce patient a déjà un parcours en cours.");
  });
});

describe("from the accepted request to the initial review", () => {
  let patientId: string;
  let pathwayId: string;

  it("creates the patient and opens the pathway on acceptance", async () => {
    const { id } = await createReferral(secretary, referral);
    await decideReferral(secretary, id, { decision: "COMMISSION", comment: "" });
    const result = await decideReferral(coordinatorGarnier, id, {
      decision: "ACCEPT",
      coordinatorId: coordinatorGarnier.id,
      comment: "Éligible",
    });
    patientId = result.patientId!;
    const patient = await db.patient.findUniqueOrThrow({ where: { id: patientId } });
    expect(patient).toMatchObject({ institute: "SHAPTAL", coordinatorId: coordinatorGarnier.id });
    const pathway = await db.pathway.findFirstOrThrow({ where: { patientId } });
    expect(pathway).toMatchObject({ status: "HDJ_A_PLANIFIER", referralId: id, hdjAt: null });
    pathwayId = pathway.id;
    const planning = await getHdjPlanning(secretary);
    expect(planning.toSchedule.some((p) => p.id === pathwayId)).toBe(true);
  });

  it("books a day-hospital session within its capacity, then convokes", async () => {
    await expect(convokeHdj(secretary, pathwayId)).rejects.toThrow(BusinessError);
    const [first, second] = hdjSessions(new Date(), 3);
    const tuesday = new Date(first);
    tuesday.setHours(15, 0);
    await expect(
      scheduleHdj(secretary, pathwayId, { hdjAt: tuesday.toISOString() }),
    ).rejects.toThrow(BusinessError);

    // Fill a session to capacity with other pathways.
    const others = await db.pathway.findMany({
      where: { status: "HDJ_A_PLANIFIER", NOT: { id: pathwayId } },
      select: { id: true },
    });
    await db.pathway.updateMany({
      where: { id: { in: others.map((o) => o.id) } },
      data: { hdjAt: second },
    });
    const capacity = (await getHdjPlanning(secretary)).capacity;
    const filler = Array.from({ length: Math.max(0, capacity - others.length) }, (_, n) => n);
    for (const n of filler) {
      const { id } = await createReferral(secretary, {
        ...referral,
        email: `plein${n}@patient.example`,
      });
      const { patientId: pid } = await decideReferral(secretary, id, {
        decision: "ACCEPT",
        coordinatorId: coordinatorGarnier.id,
        comment: "",
      });
      await db.pathway.updateMany({ where: { patientId: pid! }, data: { hdjAt: second } });
    }
    await expect(
      scheduleHdj(secretary, pathwayId, { hdjAt: second.toISOString() }),
    ).rejects.toThrow("Cette séance est complète");

    await scheduleHdj(secretary, pathwayId, { hdjAt: first.toISOString() });
    await convokeHdj(secretary, pathwayId);
    const pathway = await db.pathway.findUniqueOrThrow({ where: { id: pathwayId } });
    expect(pathway.hdjAt?.getTime()).toBe(first.getTime());
    expect(pathway.hdjConvokedAt).not.toBeNull();
    expect(await auditCount("HDJ_CONVOKE", patientId)).toBe(1);
  });

  it("starts the pathway with the initial review, and sends the clinical questionnaires", async () => {
    await expect(
      recordReview(coordinatorGarnier, pathwayId, {
        kind: "SUIVI",
        date: today(),
        summary: "Bilan de suivi avant le début.",
        patientFeedback: "",
        newObjectives: [],
        proposedCares: [],
        sendQuestionnaires: false,
      }),
    ).rejects.toThrow("Enregistrez d'abord le bilan initial");
    await expect(
      recordReview(secretary, pathwayId, {
        kind: "INITIAL",
        date: today(),
        summary: "Le secrétariat ne fait pas de bilan.",
        patientFeedback: "",
        newObjectives: [],
        proposedCares: [],
        sendQuestionnaires: false,
      }),
    ).rejects.toThrow(AccessDeniedError);

    const result = await recordReview(coordinatorGarnier, pathwayId, {
      kind: "INITIAL",
      date: today(),
      summary: "Bilan d'entrée : fatigue et appétit diminué, objectifs fixés ensemble.",
      patientFeedback: "",
      newObjectives: ["Reprendre une activité physique", "Stabiliser le poids"],
      proposedCares: ["NUTRITION", "ACTIVITE_PHYSIQUE"],
      sendQuestionnaires: true,
    });
    expect(result.questionnairesSent).toBe(2);

    const pathway = await getPatientPathway(coordinatorGarnier, patientId);
    expect(pathway).toMatchObject({ status: "EN_COURS" });
    expect(pathway!.startedAt).not.toBeNull();
    expect(pathway!.objectives.map((o) => o.label)).toEqual([
      "Reprendre une activité physique",
      "Stabiliser le poids",
    ]);
    expect(pathway!.cares.map((c) => [c.discipline, c.status])).toEqual([
      ["NUTRITION", "PROPOSE"],
      ["ACTIVITE_PHYSIQUE", "PROPOSE"],
    ]);
    const days =
      (pathway!.nextReviewDueAt!.getTime() - pathway!.reviews[0].date.getTime()) / 86_400_000;
    expect(Math.round(days)).toBe(75);
    expect(await auditCount("REVIEW_RECORD", patientId)).toBe(1);
  });

  it("lists the first appointments to book, until they are booked", async () => {
    const before = (await listCaresToSchedule(secretary)).filter((c) => c.patient.id === patientId);
    expect(before.map((c) => c.discipline).sort()).toEqual(["ACTIVITE_PHYSIQUE", "NUTRITION"]);

    const nutritionist = await db.user.findFirstOrThrow({ where: { discipline: "NUTRITION" } });
    const date = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    await createAppointment(secretary, {
      patientId,
      doctorId: nutritionist.id,
      date,
      time: "11:00",
      motive: "Consultation nutrition",
    });
    const after = (await listCaresToSchedule(secretary)).filter((c) => c.patient.id === patientId);
    expect(after.map((c) => c.discipline)).toEqual(["ACTIVITE_PHYSIQUE"]);
    await expect(listCaresToSchedule(doctorMorel)).rejects.toThrow(AccessDeniedError);
  });
});

describe("what each profile sees of a pathway", () => {
  async function answerAll(user: CurrentUser, patientId: string, value: number) {
    const pending = (await listPatientAssignments(user, patientId)).filter(
      (a) => a.status === "PENDING",
    );
    for (const assignment of pending) {
      const { questions } = await getAssignmentForAnswering(user, assignment.id);
      await submitResponse(
        user,
        assignment.id,
        Object.fromEntries(questions.map((q) => [q.id, q.type === "LIKERT_5" ? value : "Bien"])),
      );
    }
  }

  it("shows notes and scores to the care team, scores without notes to the patient, neither to the secretariat", async () => {
    const pathway = await db.pathway.findFirstOrThrow({ where: { patientId: "pat_001" } });
    const before = await getDashboard(secretary, { period: "30j" });
    await recordReview(coordinatorGarnier, pathway.id, {
      kind: "SUIVI",
      date: today(),
      summary: "Fatigue en baisse, on maintient les soins.",
      patientFeedback: "Très contente de l'activité physique.",
      newObjectives: [],
      proposedCares: [],
      sendQuestionnaires: true,
    });
    await answerAll(patientCamille, "pat_001", 5);

    const forCoordination = await getPatientPathway(coordinatorGarnier, "pat_001");
    const latest = forCoordination!.reviews.at(-1)!;
    expect(latest.summary).toContain("Fatigue en baisse");
    expect(latest.qualityOfLife).toBe(100);
    expect(latest.wellBeing).toBe(100);

    const forPatient = await getPatientPathway(patientCamille, "pat_001");
    expect(forPatient!.reviews.at(-1)).toMatchObject({ summary: null, qualityOfLife: 100 });

    const forDesk = await getPatientPathway(secretary, "pat_001");
    expect(forDesk!.reviews.at(-1)).toMatchObject({
      summary: null,
      patientFeedback: null,
      qualityOfLife: null,
    });

    // Clinical questionnaires never reach the satisfaction dashboard.
    const after = await getDashboard(secretary, { period: "30j" });
    expect(after.kpis.responses).toBe(before.kpis.responses);
  });

  it("keeps the clinical questionnaire answers away from the secretariat", async () => {
    const assignment = await db.questionnaireAssignment.findFirstOrThrow({
      where: {
        patientId: "pat_001",
        status: "COMPLETED",
        questionnaire: { category: "QUALITE_DE_VIE" },
      },
    });
    expect(await getResponse(coordinatorGarnier, assignment.id)).not.toBeNull();
    expect(await getResponse(secretary, assignment.id)).toBeNull();
    const desk = await listPatientAssignments(secretary, "pat_001");
    expect(desk.every((a) => a.questionnaire.title !== "Qualité de vie")).toBe(true);
  });

  it("limits a soignant to the pathways of their care team", async () => {
    const mine = await listPathways(psychologistPetit);
    const team = await db.careTeamMember.findMany({
      where: { userId: psychologistPetit.id },
      select: { patientId: true },
    });
    expect(new Set(mine.map((p) => p.patient.id))).toEqual(new Set(team.map((t) => t.patientId)));
    const outsider = await db.patient.findFirstOrThrow({
      where: { careTeam: { none: { userId: psychologistPetit.id } } },
    });
    await expect(getPatientPathway(psychologistPetit, outsider.id)).rejects.toThrow(
      "Patient introuvable",
    );
    await expect(getPatientPathway(patientCamille, outsider.id)).rejects.toThrow(AccessDeniedError);
  });

  it("closes the pathway with the final review", async () => {
    const pathway = await db.pathway.findFirstOrThrow({ where: { patientId: "pat_001" } });
    await recordReview(coordinatorGarnier, pathway.id, {
      kind: "FINAL",
      date: today(),
      summary: "Bilan final : objectifs atteints, poursuite en autonomie.",
      patientFeedback: "",
      newObjectives: [],
      proposedCares: [],
      sendQuestionnaires: false,
    });
    const closed = await db.pathway.findUniqueOrThrow({ where: { id: pathway.id } });
    expect(closed).toMatchObject({ status: "TERMINE", nextReviewDueAt: null });
    await expect(
      recordReview(coordinatorGarnier, pathway.id, {
        kind: "SUIVI",
        date: today(),
        summary: "Après la fin du parcours.",
        patientFeedback: "",
        newObjectives: [],
        proposedCares: [],
        sendQuestionnaires: false,
      }),
    ).rejects.toThrow("Ce parcours est clos.");
  });
});
