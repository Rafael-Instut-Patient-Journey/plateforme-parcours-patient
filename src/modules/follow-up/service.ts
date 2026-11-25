import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { ConflictError, NotFoundError } from "@/lib/errors";
import { attendanceFacts } from "@/modules/appointments/queries";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import {
  confirmPathwayFollowUp,
  markPathwayLost,
  openPathwaysForFollowUp,
  urgentPatientIds,
} from "@/modules/pathways/service";
import { patientSummarySelect } from "@/modules/patients/selects";
import { assertPatientInScope } from "@/modules/patients/service";
import { lostToFollowUpSignals, recallPriority } from "./rules";
import {
  absenceResolutionSchema,
  attemptInputSchema,
  lostDecisionSchema,
  recallInputSchema,
  resolveRecallSchema,
} from "./schemas";

// ─── Confirmation après une absence ──────────────────────────────────────────

const absenceSelect = {
  id: true,
  createdAt: true,
  appointment: { select: { id: true, startsAt: true, motive: true } },
  patient: { select: patientSummarySelect },
} as const;

export type AbsenceCheckView = Prisma.AbsenceCheckGetPayload<{ select: typeof absenceSelect }>;

/** Absences waiting for the practitioner's one-click confirmation (their own). */
export async function listAbsenceChecks(user: CurrentUser): Promise<AbsenceCheckView[]> {
  assertCan(user, "absences:confirm");
  return db.absenceCheck.findMany({
    where: { assigneeId: user.id, resolvedAt: null },
    orderBy: { createdAt: "asc" },
    select: absenceSelect,
  });
}

/**
 * One click after an absence: the patient is still in the pathway, or should
 * be called back (the patient then joins the recall list).
 */
export async function resolveAbsenceCheck(user: CurrentUser, checkId: string, raw: unknown) {
  assertCan(user, "absences:confirm");
  const resolution = absenceResolutionSchema.parse(raw);
  const check = await db.absenceCheck.findUnique({
    where: { id: checkId },
    select: { assigneeId: true, patientId: true, resolvedAt: true },
  });
  if (!check) throw new NotFoundError("Absence introuvable");
  if (check.assigneeId !== user.id && user.role !== "COORDINATION") throw new AccessDeniedError();
  if (check.resolvedAt) throw new ConflictError("Cette absence a déjà été traitée.");
  await db.$transaction(async (tx) => {
    // One answer covers every pending absence of this patient for this practitioner.
    await tx.absenceCheck.updateMany({
      where: {
        OR: [
          { id: checkId },
          { patientId: check.patientId, assigneeId: check.assigneeId, resolvedAt: null },
        ],
      },
      data: { resolvedAt: new Date(), resolvedById: user.id, resolution },
    });
    if (resolution === "A_RAPPELER") {
      const open = await tx.recallEntry.count({
        where: { patientId: check.patientId, status: "OUVERT" },
      });
      if (open === 0) {
        await tx.recallEntry.create({
          data: {
            patientId: check.patientId,
            reason: "ABSENCE",
            note: `Signalé par ${user.name} après une absence.`,
            createdById: user.id,
          },
        });
      }
    }
  });
  await recordAudit(user, "ABSENCE_CONFIRM", "Patient", check.patientId);
}

// ─── Patients à rappeler ─────────────────────────────────────────────────────

const recallSelect = {
  id: true,
  reason: true,
  note: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
  resolution: true,
  createdBy: { select: { name: true } },
  patient: { select: { ...patientSummarySelect, phone: true, email: true } },
  attempts: {
    orderBy: { at: "desc" },
    select: {
      id: true,
      at: true,
      channel: true,
      outcome: true,
      note: true,
      by: { select: { name: true } },
    },
  },
} as const;

/**
 * The recall list, ordered by automatic priority (open entries) or by date
 * (resolved). Replaces the shared spreadsheet of unreachable patients.
 */
export async function listRecalls(
  user: CurrentUser,
  status: "OUVERT" | "RESOLU" = "OUVERT",
  now: Date = new Date(),
) {
  assertCan(user, "recalls:manage");
  const rows = await db.recallEntry.findMany({
    where: { status },
    orderBy: { createdAt: status === "OUVERT" ? "asc" : "desc" },
    take: status === "RESOLU" ? 50 : undefined,
    select: recallSelect,
  });
  const patientIds = [...new Set(rows.map((r) => r.patient.id))];
  const [attendance, urgent] = await Promise.all([
    attendanceFacts(patientIds, now),
    urgentPatientIds(patientIds),
  ]);
  const withPriority = rows.map((row) => {
    const facts = attendance.get(row.patient.id)!;
    const failedAttempts = row.attempts.filter((a) => a.outcome !== "JOINT").length;
    return {
      ...row,
      priority: recallPriority(
        { ...facts, failedAttempts, openedAt: row.createdAt, urgent: urgent.has(row.patient.id) },
        now,
      ),
    };
  });
  return status === "OUVERT"
    ? withPriority.sort((a, b) => b.priority.score - a.priority.score)
    : withPriority;
}

export type RecallView = Awaited<ReturnType<typeof listRecalls>>[number];

export async function createRecall(user: CurrentUser, raw: unknown) {
  assertCan(user, "recalls:manage");
  const input = recallInputSchema.parse(raw);
  await assertPatientInScope(user, input.patientId, { active: true });
  const open = await db.recallEntry.count({
    where: { patientId: input.patientId, status: "OUVERT" },
  });
  if (open > 0) throw new ConflictError("Ce patient est déjà dans la liste à rappeler.");
  await db.recallEntry.create({ data: { ...input, createdById: user.id } });
  await recordAudit(user, "RECALL_UPDATE", "Patient", input.patientId);
}

async function openEntry(entryId: string) {
  const entry = await db.recallEntry.findUnique({
    where: { id: entryId },
    select: { status: true, patientId: true },
  });
  if (!entry) throw new NotFoundError("Rappel introuvable");
  if (entry.status !== "OUVERT") throw new ConflictError("Ce rappel est déjà clos.");
  return entry;
}

/** Logs a call, SMS or e-mail and its outcome. */
export async function addRecallAttempt(user: CurrentUser, entryId: string, raw: unknown) {
  assertCan(user, "recalls:manage");
  const input = attemptInputSchema.parse(raw);
  const entry = await openEntry(entryId);
  await db.recallAttempt.create({ data: { ...input, entryId, byId: user.id } });
  await recordAudit(user, "RECALL_UPDATE", "Patient", entry.patientId);
}

export async function resolveRecall(user: CurrentUser, entryId: string, raw: unknown) {
  assertCan(user, "recalls:manage");
  const { resolution } = resolveRecallSchema.parse(raw);
  const entry = await openEntry(entryId);
  await db.recallEntry.update({
    where: { id: entryId },
    data: { status: "RESOLU", resolvedAt: new Date(), resolvedById: user.id, resolution },
  });
  await recordAudit(user, "RECALL_UPDATE", "Patient", entry.patientId);
}

export async function recallCounts(user: CurrentUser, now: Date = new Date()) {
  const open = await listRecalls(user, "OUVERT", now);
  return { open: open.length, high: open.filter((r) => r.priority.level === "HAUTE").length };
}

// ─── Perdus de vue ───────────────────────────────────────────────────────────

/**
 * Open pathways showing « perdu de vue » signals that the coordination has not
 * dismissed since. The decision (mark lost or keep) stays with the coordinator.
 */
export async function listLostToFollowUpAlerts(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "follow-up:decide");
  const pathways = await openPathwaysForFollowUp();
  const patientIds = pathways.map((p) => p.patient.id);
  const [attendance, attempts] = await Promise.all([
    attendanceFacts(patientIds, now),
    db.recallAttempt.groupBy({
      by: ["entryId"],
      where: {
        outcome: { not: "JOINT" },
        entry: { status: "OUVERT", patientId: { in: patientIds } },
      },
      _count: true,
    }),
  ]);
  const entries = await db.recallEntry.findMany({
    where: { id: { in: attempts.map((a) => a.entryId) } },
    select: { id: true, patientId: true },
  });
  const failedByPatient = new Map<string, number>();
  for (const a of attempts) {
    const patientId = entries.find((e) => e.id === a.entryId)!.patientId;
    failedByPatient.set(patientId, (failedByPatient.get(patientId) ?? 0) + a._count);
  }
  return pathways.flatMap((pathway) => {
    const facts = attendance.get(pathway.patient.id)!;
    const signals = lostToFollowUpSignals(
      { ...facts, failedAttempts: failedByPatient.get(pathway.patient.id) ?? 0 },
      now,
    );
    if (signals.length === 0) return [];
    // A "keep" decision silences the alert until a new absence happens.
    const latestSignal = facts.lastNoShowAt ?? facts.lastVisitAt;
    if (
      pathway.followUpConfirmedAt &&
      (!latestSignal || pathway.followUpConfirmedAt > latestSignal)
    ) {
      return [];
    }
    return [{ ...pathway, signals, lastVisitAt: facts.lastVisitAt }];
  });
}

export type LostAlert = Awaited<ReturnType<typeof listLostToFollowUpAlerts>>[number];

export async function decideLostToFollowUp(user: CurrentUser, pathwayId: string, raw: unknown) {
  assertCan(user, "follow-up:decide");
  const input = lostDecisionSchema.parse(raw);
  if (input.decision === "PERDU_DE_VUE") await markPathwayLost(user, pathwayId, input.reason);
  else await confirmPathwayFollowUp(user, pathwayId);
}
