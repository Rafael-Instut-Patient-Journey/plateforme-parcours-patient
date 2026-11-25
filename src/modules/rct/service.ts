import "server-only";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { careTeamPatientIds } from "@/modules/care-team/queries";
import { consentsOf, sharingConsentingIds } from "@/modules/charter/service";
import { PATHWAY_CONFIG } from "@/modules/pathways/config";
import { patientSummarySelect } from "@/modules/patients/selects";
import { assertPatientInScope, listPatientOptions } from "@/modules/patients/service";
import { upcomingRctDate } from "./rules";
import { rctDecisionSchema, rctItemInputSchema } from "./schemas";

/**
 * Weekly multidisciplinary meeting (réunion de concertation transdisciplinaire).
 * Only patients who consented to sharing their reports can be presented
 * (PLAN.md §14.2); every member of the meeting then sees the agenda.
 */
const itemSelect = {
  id: true,
  reason: true,
  decision: true,
  decidedAt: true,
  createdAt: true,
  patient: { select: patientSummarySelect },
  proposedBy: { select: { id: true, name: true } },
  decidedBy: { select: { name: true } },
} as const;

async function ensureMeeting(date: Date) {
  return db.rctMeeting.upsert({
    where: { date },
    create: { date },
    update: {},
    select: { id: true, date: true },
  });
}

/** Patients whose file the user may open from the agenda (null = all). */
async function openableIds(user: CurrentUser): Promise<Set<string> | null> {
  return user.role === "SOIGNANT" ? new Set(await careTeamPatientIds(user.id)) : null;
}

export async function getUpcomingMeeting(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "rct:read");
  const meeting = await ensureMeeting(upcomingRctDate(now));
  const [items, openable] = await Promise.all([
    db.rctItem.findMany({
      where: { meetingId: meeting.id },
      orderBy: { createdAt: "asc" },
      select: itemSelect,
    }),
    openableIds(user),
  ]);
  return {
    ...meeting,
    items: items.map((item) => ({
      ...item,
      canOpen: openable === null || openable.has(item.patient.id),
      canRemove: !item.decision && (user.role === "COORDINATION" || item.proposedBy.id === user.id),
    })),
  };
}

export type UpcomingMeeting = Awaited<ReturnType<typeof getUpcomingMeeting>>;

/** Past meetings and their decisions, most recent first. */
export async function listPastMeetings(user: CurrentUser, now: Date = new Date(), take = 6) {
  assertCan(user, "rct:read");
  const before = new Date(now.getTime() - PATHWAY_CONFIG.rctDurationMinutes * 60_000);
  const [meetings, openable] = await Promise.all([
    db.rctMeeting.findMany({
      where: { date: { lte: before }, items: { some: {} } },
      orderBy: { date: "desc" },
      take,
      select: {
        id: true,
        date: true,
        items: { orderBy: { createdAt: "asc" }, select: itemSelect },
      },
    }),
    openableIds(user),
  ]);
  return meetings.map((meeting) => ({
    ...meeting,
    items: meeting.items.map((item) => ({
      ...item,
      canOpen: openable === null || openable.has(item.patient.id),
    })),
  }));
}

/** Patients the user may put on the agenda: in scope, active, sharing consent given. */
export async function listRctCandidates(user: CurrentUser) {
  assertCan(user, "rct:manage");
  const patients = await listPatientOptions(user);
  const consenting = await sharingConsentingIds(patients.map((p) => p.id));
  return patients.filter((p) => consenting.has(p.id));
}

export async function addRctItem(user: CurrentUser, raw: unknown, now: Date = new Date()) {
  assertCan(user, "rct:manage");
  const input = rctItemInputSchema.parse(raw);
  await assertPatientInScope(user, input.patientId, { active: true });
  if (!(await consentsOf(input.patientId)).sharing) {
    throw new BusinessError(
      "Le patient n'a pas consenti au partage de ses comptes rendus : il ne peut pas être présenté en concertation.",
    );
  }
  const meeting = await ensureMeeting(upcomingRctDate(now));
  const existing = await db.rctItem.count({
    where: { meetingId: meeting.id, patientId: input.patientId },
  });
  if (existing > 0) throw new ConflictError("Ce patient est déjà inscrit à cette concertation.");
  await db.rctItem.create({
    data: {
      meetingId: meeting.id,
      patientId: input.patientId,
      reason: input.reason,
      proposedById: user.id,
    },
  });
  await recordAudit(user, "RCT_ITEM_ADD", "Patient", input.patientId);
}

async function findItem(itemId: string) {
  const item = await db.rctItem.findUnique({
    where: { id: itemId },
    select: { patientId: true, proposedById: true, decision: true, meetingId: true },
  });
  if (!item) throw new NotFoundError("Inscription introuvable");
  return item;
}

export async function removeRctItem(user: CurrentUser, itemId: string) {
  assertCan(user, "rct:manage");
  const item = await findItem(itemId);
  if (item.decision) throw new ConflictError("Une décision a déjà été prise pour ce patient.");
  if (user.role !== "COORDINATION" && item.proposedById !== user.id) {
    throw new AccessDeniedError();
  }
  await db.rctItem.delete({ where: { id: itemId } });
  await recordAudit(user, "RCT_ITEM_REMOVE", "Patient", item.patientId);
}

/** The decision taken in the meeting, recorded by a participant. */
export async function recordRctDecision(
  user: CurrentUser,
  itemId: string,
  raw: unknown,
  now: Date = new Date(),
) {
  assertCan(user, "rct:manage");
  const { decision } = rctDecisionSchema.parse(raw);
  const item = await findItem(itemId);
  await db.$transaction([
    db.rctItem.update({
      where: { id: itemId },
      data: { decision, decidedAt: now, decidedById: user.id },
    }),
    db.rctMeeting.update({ where: { id: item.meetingId }, data: { status: "TENUE" } }),
  ]);
  await recordAudit(user, "RCT_DECISION", "Patient", item.patientId);
}

/** Concertations of one patient, for the patient file. */
export async function patientRctHistory(user: CurrentUser, patientId: string) {
  assertCan(user, "rct:read");
  await assertPatientInScope(user, patientId);
  return db.rctItem.findMany({
    where: { patientId },
    orderBy: { meeting: { date: "desc" } },
    select: {
      id: true,
      reason: true,
      decision: true,
      meeting: { select: { date: true } },
      proposedBy: { select: { name: true } },
    },
  });
}

/** For the notification bell: patients on the upcoming agenda awaiting a decision. */
export async function upcomingRctCount(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "rct:read");
  const openable = await openableIds(user);
  return db.rctItem.count({
    where: {
      decision: null,
      meeting: { date: upcomingRctDate(now) },
      ...(openable ? { patientId: { in: [...openable] } } : {}),
    },
  });
}
