import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Discipline, PathwayStatus, ReferralStatus } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { bookedDisciplines } from "@/modules/appointments/queries";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import { isCoordinator } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";
import { careTeamPatientIds, careTeamPractitioners } from "@/modules/care-team/queries";
import { patientSummarySelect } from "@/modules/patients/selects";
import {
  assertPatientInScope,
  createPatient,
  findActivePatientIdByEmail,
  setCoordinatorIfMissing,
} from "@/modules/patients/service";
import { assignReviewQuestionnaires, reviewScoreFacts } from "@/modules/questionnaires/queries";
import { PATHWAY_CONFIG } from "./config";
import {
  hdjSessions,
  isHdjSession,
  isReviewDue,
  nextReviewDate,
  scaleScore,
  suggestedReviewKind,
} from "./rules";
import {
  careStatusSchema,
  endPathwaySchema,
  hdjScheduleSchema,
  objectiveStatusSchema,
  referralDecisionSchema,
  referralInputSchema,
  reviewInputSchema,
} from "./schemas";

const DAY = 86_400_000;
const OPEN: PathwayStatus[] = ["HDJ_A_PLANIFIER", "EN_COURS"];

/** Local noon of a "YYYY-MM-DD" date (avoids time-zone edge cases on date-only input). */
const noonOf = (isoDate: string) => new Date(`${isoDate}T12:00:00`);

// ─── Demandes d'entrée ───────────────────────────────────────────────────────

const referralSelect = {
  id: true,
  channel: true,
  referrerName: true,
  referrerOrganisation: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  phone: true,
  email: true,
  institute: true,
  needs: true,
  urgent: true,
  comment: true,
  status: true,
  createdAt: true,
  decidedAt: true,
  decisionComment: true,
  patientId: true,
  decidedBy: { select: { name: true } },
  createdBy: { select: { name: true } },
} as const;

export type ReferralView = Prisma.ReferralGetPayload<{ select: typeof referralSelect }>;

/** Requests to enter the pathway, urgent first then newest (secretariat and coordination). */
export async function listReferrals(user: CurrentUser, status?: ReferralStatus) {
  assertCan(user, "referrals:read");
  return db.referral.findMany({
    where: status ? { status } : {},
    orderBy: [{ urgent: "desc" }, { createdAt: "desc" }],
    select: referralSelect,
  });
}

export async function referralCounts(user: CurrentUser): Promise<Record<ReferralStatus, number>> {
  assertCan(user, "referrals:read");
  const rows = await db.referral.groupBy({ by: ["status"], _count: true });
  const counts = { A_TRAITER: 0, EN_COMMISSION: 0, ACCEPTEE: 0, REFUSEE: 0 };
  for (const row of rows) counts[row.status] = row._count;
  return counts;
}

/**
 * Registers a request. Website requests go to the eligibility commission;
 * founders' and partner doctors' requests are handled directly.
 */
export async function createReferral(user: CurrentUser, raw: unknown): Promise<{ id: string }> {
  assertCan(user, "referrals:manage");
  const input = referralInputSchema.parse(raw);
  const created = await db.referral.create({
    data: {
      ...input,
      referrerOrganisation: input.referrerOrganisation || null,
      birthDate: new Date(`${input.birthDate}T00:00:00.000Z`),
      status: input.channel === "SITE_WEB" ? "EN_COMMISSION" : "A_TRAITER",
      createdById: user.id,
    },
    select: { id: true },
  });
  await recordAudit(user, "REFERRAL_CREATE", "Referral", created.id);
  return created;
}

/**
 * Commission or direct decision. Accepting creates the patient record (or
 * reuses the active one with the same e-mail) and opens the pathway, with the
 * day-hospital assessment to schedule.
 */
export async function decideReferral(user: CurrentUser, referralId: string, raw: unknown) {
  assertCan(user, "referrals:manage");
  const input = referralDecisionSchema.parse(raw);
  const referral = await db.referral.findUnique({ where: { id: referralId } });
  if (!referral) throw new NotFoundError("Demande introuvable");
  if (referral.status !== "A_TRAITER" && referral.status !== "EN_COMMISSION") {
    throw new ConflictError("Cette demande a déjà été traitée.");
  }

  if (input.decision === "COMMISSION") {
    if (referral.status === "EN_COMMISSION") {
      throw new ConflictError("Cette demande est déjà en commission.");
    }
    await db.referral.update({
      where: { id: referralId },
      data: { status: "EN_COMMISSION", decisionComment: input.comment || null },
    });
    await recordAudit(user, "REFERRAL_DECISION", "Referral", referralId);
    return { patientId: null };
  }

  if (input.decision === "REFUSE") {
    await db.referral.update({
      where: { id: referralId },
      data: {
        status: "REFUSEE",
        decidedAt: new Date(),
        decidedById: user.id,
        decisionComment: input.comment,
      },
    });
    await recordAudit(user, "REFERRAL_DECISION", "Referral", referralId);
    return { patientId: null };
  }

  if (!(await isCoordinator(input.coordinatorId))) {
    throw new BusinessError("Coordinatrice référente introuvable");
  }
  let patientId = await findActivePatientIdByEmail(referral.email);
  if (patientId) {
    const open = await db.pathway.count({ where: { patientId, status: { in: OPEN } } });
    if (open > 0) throw new ConflictError("Ce patient a déjà un parcours en cours.");
    await setCoordinatorIfMissing(patientId, input.coordinatorId);
  } else {
    ({ id: patientId } = await createPatient(user, {
      firstName: referral.firstName,
      lastName: referral.lastName,
      birthDate: referral.birthDate.toISOString().slice(0, 10),
      phone: referral.phone,
      email: referral.email,
      institute: referral.institute,
      coordinatorId: input.coordinatorId,
    }));
  }
  await db.$transaction([
    db.referral.update({
      where: { id: referralId },
      data: {
        status: "ACCEPTEE",
        decidedAt: new Date(),
        decidedById: user.id,
        decisionComment: input.comment || null,
        patientId,
      },
    }),
    db.pathway.create({
      data: {
        patientId,
        referralId,
        coordinatorId: input.coordinatorId,
        status: "HDJ_A_PLANIFIER",
      },
    }),
  ]);
  await recordAudit(user, "REFERRAL_DECISION", "Patient", patientId);
  return { patientId };
}

// ─── Parcours : lecture ──────────────────────────────────────────────────────

const pathwayListSelect = {
  id: true,
  status: true,
  hdjAt: true,
  hdjConvokedAt: true,
  startedAt: true,
  nextReviewDueAt: true,
  endedAt: true,
  patient: { select: patientSummarySelect },
  coordinator: { select: { id: true, name: true } },
} as const;

export type PathwayListItem = Prisma.PathwayGetPayload<{ select: typeof pathwayListSelect }>;

async function pathwayScope(user: CurrentUser): Promise<Prisma.PathwayWhereInput> {
  if (user.role === "SOIGNANT") {
    return { patientId: { in: await careTeamPatientIds(user.id) } };
  }
  return {};
}

export type PathwayFilters = {
  status?: PathwayStatus;
  coordinatorId?: string;
  /** Only open pathways whose coordination review is due soon or overdue. */
  reviewDue?: boolean;
};

export async function listPathways(
  user: CurrentUser,
  filters: PathwayFilters = {},
  now: Date = new Date(),
): Promise<PathwayListItem[]> {
  assertCan(user, "pathways:read");
  return db.pathway.findMany({
    where: {
      AND: [
        await pathwayScope(user),
        filters.status ? { status: filters.status } : {},
        filters.coordinatorId ? { coordinatorId: filters.coordinatorId } : {},
        filters.reviewDue
          ? {
              status: "EN_COURS",
              nextReviewDueAt: {
                lte: new Date(now.getTime() + PATHWAY_CONFIG.reviewDueSoonDays * DAY),
              },
            }
          : {},
      ],
    },
    orderBy: [{ nextReviewDueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
    select: pathwayListSelect,
  });
}

const pathwayDetailSelect = {
  ...pathwayListSelect,
  createdAt: true,
  endReason: true,
  referral: {
    select: { channel: true, referrerName: true, needs: true, createdAt: true, urgent: true },
  },
  objectives: {
    orderBy: { createdAt: "asc" },
    select: { id: true, label: true, status: true, createdAt: true },
  },
  cares: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      discipline: true,
      status: true,
      comment: true,
      practitioner: { select: { id: true, name: true } },
    },
  },
  reviews: {
    orderBy: { date: "asc" },
    select: {
      id: true,
      kind: true,
      date: true,
      summary: true,
      patientFeedback: true,
      author: { select: { name: true } },
    },
  },
} as const;

/**
 * The patient's latest pathway. What each profile sees (PLAN.md §14.2):
 * - care team and coordination: everything, including review notes and scores;
 * - the patient: their objectives, cares, dates and own scores, not the notes;
 * - the secretariat: the organisational part only (status, dates, cares).
 */
export async function getPatientPathway(user: CurrentUser, patientId: string, now = new Date()) {
  if (user.role === "PATIENT") {
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
  } else {
    assertCan(user, "pathways:read");
    await assertPatientInScope(user, patientId);
  }
  const pathway = await db.pathway.findFirst({
    where: { patientId },
    orderBy: { createdAt: "desc" },
    select: pathwayDetailSelect,
  });
  if (!pathway) return null;

  const clinical = user.role === "SOIGNANT" || user.role === "COORDINATION";
  const showScores = clinical || user.role === "PATIENT";
  const [facts, team] = await Promise.all([
    showScores ? reviewScoreFacts(pathway.reviews.map((r) => r.id)) : Promise.resolve([]),
    careTeamPractitioners(patientId),
  ]);
  const scoreOf = (reviewId: string, category: "QUALITE_DE_VIE" | "PSYCHOLOGIQUE") => {
    const fact = facts.find((f) => f.reviewId === reviewId && f.category === category);
    return fact ? scaleScore(fact.answers) : null;
  };

  return {
    ...pathway,
    // The soignant of the care team in the care's discipline, unless one was named.
    cares: pathway.cares.map((care) => ({
      ...care,
      practitioner:
        care.practitioner ?? team.find((member) => member.discipline === care.discipline) ?? null,
    })),
    reviews: pathway.reviews.map((review) => ({
      id: review.id,
      kind: review.kind,
      date: review.date,
      author: review.author,
      summary: clinical ? review.summary : null,
      patientFeedback: clinical ? review.patientFeedback : null,
      qualityOfLife: showScores ? scoreOf(review.id, "QUALITE_DE_VIE") : null,
      wellBeing: showScores ? scoreOf(review.id, "PSYCHOLOGIQUE") : null,
    })),
    access: { clinical, scores: showScores, manage: user.role === "COORDINATION" },
    reviewDue: pathway.status === "EN_COURS" && isReviewDue(pathway.nextReviewDueAt, now),
    suggestedKind: suggestedReviewKind(
      { startedAt: pathway.startedAt, reviewKinds: pathway.reviews.map((r) => r.kind) },
      now,
    ),
  };
}

export type PatientPathway = NonNullable<Awaited<ReturnType<typeof getPatientPathway>>>;

// ─── Parcours : bilans et décisions de la coordination ───────────────────────

async function openPathway(pathwayId: string) {
  const pathway = await db.pathway.findUnique({
    where: { id: pathwayId },
    select: {
      id: true,
      patientId: true,
      status: true,
      hdjAt: true,
      startedAt: true,
      reviews: { select: { kind: true } },
    },
  });
  if (!pathway) throw new NotFoundError("Parcours introuvable");
  if (!OPEN.includes(pathway.status)) throw new ConflictError("Ce parcours est clos.");
  return pathway;
}

/**
 * Records a coordination review: the initial one (day hospital) starts the
 * pathway; each review sets the next one about 2.5 months later; the final
 * review closes the pathway. New objectives and proposed cares are added, and
 * the quality-of-life and psychological questionnaires are sent if asked.
 */
export async function recordReview(user: CurrentUser, pathwayId: string, raw: unknown) {
  assertCan(user, "pathways:manage");
  const input = reviewInputSchema.parse(raw);
  const pathway = await openPathway(pathwayId);
  const hasInitial = pathway.reviews.some((r) => r.kind === "INITIAL");
  if (input.kind === "INITIAL" && hasInitial) {
    throw new ConflictError("Le bilan initial de ce parcours est déjà enregistré.");
  }
  if (input.kind !== "INITIAL" && !hasInitial) {
    throw new BusinessError("Enregistrez d'abord le bilan initial (hôpital de jour).");
  }
  const date = noonOf(input.date);

  const review = await db.$transaction(async (tx) => {
    const created = await tx.review.create({
      data: {
        pathwayId,
        kind: input.kind,
        date,
        authorId: user.id,
        summary: input.summary,
        patientFeedback: input.patientFeedback,
      },
      select: { id: true },
    });
    if (input.newObjectives.length > 0) {
      await tx.pathwayObjective.createMany({
        data: input.newObjectives.map((label) => ({ pathwayId, label })),
      });
    }
    if (input.proposedCares.length > 0) {
      await tx.pathwayCare.createMany({
        data: input.proposedCares.map((discipline) => ({ pathwayId, discipline })),
        skipDuplicates: true,
      });
    }
    await tx.pathway.update({
      where: { id: pathwayId },
      data:
        input.kind === "FINAL"
          ? { status: "TERMINE", endedAt: date, endReason: "Bilan final", nextReviewDueAt: null }
          : {
              ...(input.kind === "INITIAL"
                ? { status: "EN_COURS", startedAt: pathway.hdjAt ?? date }
                : {}),
              nextReviewDueAt: nextReviewDate(date),
            },
    });
    return created;
  });

  const sent = input.sendQuestionnaires
    ? await assignReviewQuestionnaires(pathway.patientId, review.id, user.id)
    : 0;
  await recordAudit(user, "REVIEW_RECORD", "Patient", pathway.patientId);
  return { reviewId: review.id, questionnairesSent: sent };
}

export async function setObjectiveStatus(user: CurrentUser, objectiveId: string, raw: unknown) {
  assertCan(user, "pathways:manage");
  const status = objectiveStatusSchema.parse(raw);
  const objective = await db.pathwayObjective.findUnique({
    where: { id: objectiveId },
    select: { pathway: { select: { patientId: true } } },
  });
  if (!objective) throw new NotFoundError("Objectif introuvable");
  await db.pathwayObjective.update({ where: { id: objectiveId }, data: { status } });
  await recordAudit(user, "PATHWAY_UPDATE", "Patient", objective.pathway.patientId);
}

export async function setCareStatus(user: CurrentUser, careId: string, raw: unknown) {
  assertCan(user, "pathways:manage");
  const status = careStatusSchema.parse(raw);
  const care = await db.pathwayCare.findUnique({
    where: { id: careId },
    select: { pathway: { select: { patientId: true } } },
  });
  if (!care) throw new NotFoundError("Soin introuvable");
  await db.pathwayCare.update({ where: { id: careId }, data: { status } });
  await recordAudit(user, "PATHWAY_UPDATE", "Patient", care.pathway.patientId);
}

/** Ends a pathway without a final review (interruption) or closes it manually. */
export async function endPathway(user: CurrentUser, pathwayId: string, raw: unknown) {
  assertCan(user, "pathways:manage");
  const input = endPathwaySchema.parse(raw);
  const pathway = await openPathway(pathwayId);
  await db.pathway.update({
    where: { id: pathwayId },
    data: {
      status: input.status,
      endedAt: new Date(),
      endReason: input.reason,
      nextReviewDueAt: null,
    },
  });
  await recordAudit(user, "PATHWAY_UPDATE", "Patient", pathway.patientId);
}

// ─── Hôpital de jour ─────────────────────────────────────────────────────────

/** The HDJ planning: upcoming sessions with their patients, and who is left to schedule. */
export async function getHdjPlanning(user: CurrentUser, now: Date = new Date(), weeks = 3) {
  assertCan(user, "hdj:manage");
  const sessions = hdjSessions(now, weeks);
  const pathways = await db.pathway.findMany({
    where: { status: "HDJ_A_PLANIFIER" },
    orderBy: { createdAt: "asc" },
    select: {
      ...pathwayListSelect,
      referral: { select: { urgent: true, needs: true, channel: true } },
    },
  });
  return {
    capacity: PATHWAY_CONFIG.hdjCapacity,
    location: PATHWAY_CONFIG.hdjLocation,
    sessions: sessions.map((at) => ({
      at,
      pathways: pathways.filter((p) => p.hdjAt?.getTime() === at.getTime()),
    })),
    toSchedule: pathways
      .filter((p) => !p.hdjAt)
      .sort((a, b) => Number(b.referral?.urgent ?? false) - Number(a.referral?.urgent ?? false)),
    /** HDJ date passed, initial review not recorded yet. */
    awaitingReview: pathways.filter((p) => p.hdjAt && p.hdjAt < now),
  };
}

export type HdjPlanning = Awaited<ReturnType<typeof getHdjPlanning>>;

export async function scheduleHdj(user: CurrentUser, pathwayId: string, raw: unknown) {
  assertCan(user, "hdj:manage");
  const at = new Date(hdjScheduleSchema.parse(raw).hdjAt);
  if (!isHdjSession(at) || at <= new Date()) {
    throw new BusinessError("Choisissez une séance d'hôpital de jour à venir.");
  }
  const pathway = await db.pathway.findUnique({
    where: { id: pathwayId },
    select: { status: true, patientId: true },
  });
  if (!pathway) throw new NotFoundError("Parcours introuvable");
  if (pathway.status !== "HDJ_A_PLANIFIER") {
    throw new ConflictError("L'hôpital de jour de ce parcours a déjà eu lieu.");
  }
  const booked = await db.pathway.count({ where: { hdjAt: at, NOT: { id: pathwayId } } });
  if (booked >= PATHWAY_CONFIG.hdjCapacity) {
    throw new ConflictError("Cette séance est complète : choisissez-en une autre.");
  }
  await db.pathway.update({ where: { id: pathwayId }, data: { hdjAt: at, hdjConvokedAt: null } });
  await recordAudit(user, "HDJ_SCHEDULE", "Patient", pathway.patientId);
}

/** Convocation by phone and e-mail (simulated: no message leaves the demo). */
export async function convokeHdj(user: CurrentUser, pathwayId: string) {
  assertCan(user, "hdj:manage");
  const pathway = await db.pathway.findUnique({
    where: { id: pathwayId },
    select: { status: true, hdjAt: true, patientId: true },
  });
  if (!pathway) throw new NotFoundError("Parcours introuvable");
  if (pathway.status !== "HDJ_A_PLANIFIER" || !pathway.hdjAt) {
    throw new BusinessError("Planifiez d'abord la séance d'hôpital de jour.");
  }
  await db.pathway.update({ where: { id: pathwayId }, data: { hdjConvokedAt: new Date() } });
  await recordAudit(user, "HDJ_CONVOKE", "Patient", pathway.patientId);
}

/**
 * After the HDJ, the secretariat books the first appointment with each
 * soignant: the proposed or ongoing cares with no appointment in their
 * discipline since the start of the pathway.
 */
export async function listCaresToSchedule(user: CurrentUser) {
  assertCan(user, "appointments:manage");
  const pathways = await db.pathway.findMany({
    where: { status: "EN_COURS", cares: { some: { status: { in: ["PROPOSE", "EN_COURS"] } } } },
    select: {
      id: true,
      startedAt: true,
      patient: { select: patientSummarySelect },
      cares: {
        where: { status: { in: ["PROPOSE", "EN_COURS"] } },
        select: { id: true, discipline: true, status: true },
      },
    },
  });
  if (pathways.length === 0) return [];
  const since = new Date(Math.min(...pathways.map((p) => (p.startedAt ?? new Date()).getTime())));
  const booked = await bookedDisciplines(
    pathways.map((p) => p.patient.id),
    since,
  );
  return pathways.flatMap((pathway) =>
    pathway.cares
      .filter((care) => !booked.get(pathway.patient.id)?.has(care.discipline))
      .map((care) => ({
        careId: care.id,
        discipline: care.discipline as Discipline,
        pathwayId: pathway.id,
        startedAt: pathway.startedAt,
        patient: pathway.patient,
      })),
  );
}

export type CareToSchedule = Awaited<ReturnType<typeof listCaresToSchedule>>[number];

// ─── Vue d'ensemble (tableaux de bord) ───────────────────────────────────────

export async function pathwayOverview(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "referrals:read");
  const dueBefore = new Date(now.getTime() + PATHWAY_CONFIG.reviewDueSoonDays * DAY);
  const [toTreat, inCommission, hdjToSchedule, hdjUpcoming, reviewsDue, active] = await Promise.all(
    [
      db.referral.count({ where: { status: "A_TRAITER" } }),
      db.referral.count({ where: { status: "EN_COMMISSION" } }),
      db.pathway.count({ where: { status: "HDJ_A_PLANIFIER", hdjAt: null } }),
      db.pathway.count({ where: { status: "HDJ_A_PLANIFIER", hdjAt: { gte: now } } }),
      db.pathway.count({ where: { status: "EN_COURS", nextReviewDueAt: { lte: dueBefore } } }),
      db.pathway.count({ where: { status: "EN_COURS" } }),
    ],
  );
  return { toTreat, inCommission, hdjToSchedule, hdjUpcoming, reviewsDue, active };
}

// ─── Perdus de vue (décision de la coordination, module follow-up) ───────────

/** The coordinator declares the patient lost to follow-up: the pathway closes. */
export async function markPathwayLost(user: CurrentUser, pathwayId: string, reason: string) {
  assertCan(user, "follow-up:decide");
  const pathway = await openPathway(pathwayId);
  await db.pathway.update({
    where: { id: pathwayId },
    data: { status: "PERDU_DE_VUE", endedAt: new Date(), endReason: reason, nextReviewDueAt: null },
  });
  await recordAudit(user, "PATHWAY_UPDATE", "Patient", pathway.patientId);
}

/** The coordinator confirms the patient stays in the pathway despite an alert. */
export async function confirmPathwayFollowUp(user: CurrentUser, pathwayId: string) {
  assertCan(user, "follow-up:decide");
  const pathway = await openPathway(pathwayId);
  await db.pathway.update({ where: { id: pathwayId }, data: { followUpConfirmedAt: new Date() } });
  await recordAudit(user, "PATHWAY_UPDATE", "Patient", pathway.patientId);
}

/** Internal read for the follow-up module: open pathways with their coordinator. */
export async function openPathwaysForFollowUp() {
  return db.pathway.findMany({
    where: { status: "EN_COURS" },
    select: {
      id: true,
      startedAt: true,
      followUpConfirmedAt: true,
      patient: { select: patientSummarySelect },
      coordinator: { select: { id: true, name: true } },
      referral: { select: { urgent: true } },
    },
  });
}

/** Internal: patients whose pathway is open and urgent or awaiting the day hospital. */
export async function urgentPatientIds(patientIds: readonly string[]): Promise<Set<string>> {
  const rows = await db.pathway.findMany({
    where: {
      patientId: { in: [...patientIds] },
      OR: [{ status: "HDJ_A_PLANIFIER" }, { status: "EN_COURS", referral: { urgent: true } }],
    },
    select: { patientId: true },
  });
  return new Set(rows.map((r) => r.patientId));
}

/**
 * Internal, for the research export: the latest pathway of each patient,
 * its objectives and the 0-100 questionnaire scores of its first and last
 * reviews. No free text (summaries can identify a patient).
 */
export async function researchPathwayFacts(patientIds: readonly string[]) {
  const pathways = await db.pathway.findMany({
    where: { patientId: { in: [...patientIds] } },
    orderBy: { createdAt: "desc" },
    select: {
      patientId: true,
      status: true,
      startedAt: true,
      endedAt: true,
      objectives: { select: { status: true } },
      cares: { select: { discipline: true } },
      reviews: { orderBy: { date: "asc" }, select: { id: true } },
    },
  });
  const latest = new Map<string, (typeof pathways)[number]>();
  for (const pathway of pathways) {
    if (!latest.has(pathway.patientId)) latest.set(pathway.patientId, pathway);
  }
  const reviewIds = [...latest.values()].flatMap((p) => p.reviews.map((r) => r.id));
  const facts = await reviewScoreFacts(reviewIds);
  const scoreOf = (reviewId: string | undefined, category: "QUALITE_DE_VIE" | "PSYCHOLOGIQUE") => {
    const fact = facts.find((f) => f.reviewId === reviewId && f.category === category);
    return fact ? scaleScore(fact.answers) : null;
  };
  return new Map(
    [...latest.values()].map((p) => {
      const first = p.reviews[0]?.id;
      const last = p.reviews.length > 1 ? p.reviews.at(-1)!.id : undefined;
      return [
        p.patientId,
        {
          status: p.status,
          startedAt: p.startedAt,
          endedAt: p.endedAt,
          objectivesTotal: p.objectives.length,
          objectivesAchieved: p.objectives.filter((o) => o.status === "ATTEINT").length,
          disciplines: [...new Set(p.cares.map((c) => c.discipline))].sort(),
          reviews: p.reviews.length,
          qualityOfLife: {
            first: scoreOf(first, "QUALITE_DE_VIE"),
            last: scoreOf(last, "QUALITE_DE_VIE"),
          },
          wellBeing: {
            first: scoreOf(first, "PSYCHOLOGIQUE"),
            last: scoreOf(last, "PSYCHOLOGIQUE"),
          },
        },
      ] as const;
    }),
  );
}

export type ResearchPathwayFact =
  Awaited<ReturnType<typeof researchPathwayFacts>> extends Map<string, infer V> ? V : never;

/** Internal, for the pathway indicators: every request, with its day hospital. */
export async function referralFacts() {
  const rows = await db.referral.findMany({
    select: {
      channel: true,
      status: true,
      createdAt: true,
      decidedAt: true,
      pathway: { select: { hdjAt: true } },
    },
  });
  return rows.map(({ pathway, ...row }) => ({ ...row, hdjAt: pathway?.hdjAt ?? null }));
}

/** Internal, for the pathway indicators: the latest pathway of every patient. */
export async function pathwayFacts() {
  const patients = await db.pathway.findMany({
    distinct: ["patientId"],
    select: { patientId: true },
  });
  const facts = await researchPathwayFacts(patients.map((p) => p.patientId));
  return [...facts.values()];
}
