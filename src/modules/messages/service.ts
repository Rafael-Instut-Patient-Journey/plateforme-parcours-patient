import "server-only";
import { db } from "@/lib/db";
import { recordAudit } from "@/modules/audit/service";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { careTeamPatientIds } from "@/modules/care-team/queries";
import { patientSummarySelect, type PatientSummary } from "@/modules/patients/selects";
import { assertPatientInScope } from "@/modules/patients/service";
import { unreadCounts, type ThreadMessage } from "./rules";
import { messageInputSchema } from "./schemas";

/**
 * Messaging between a patient and their care team: one thread per patient,
 * read and answered by the soignants of the care team and the coordination
 * (never by the secretariat). Not for emergencies.
 */
async function threadOf(
  user: CurrentUser,
  patientId: string | undefined,
  options: { active?: boolean } = {},
): Promise<string> {
  if (user.role === "PATIENT") {
    assertCan(user, "messages:patient");
    return ownPatientId(user);
  }
  assertCan(user, "messages:staff");
  if (!patientId) throw new Error("patientId is required for staff");
  await assertPatientInScope(user, patientId, options);
  return patientId;
}

async function markRead(userId: string, patientId: string, at: Date) {
  await db.messageRead.upsert({
    where: { userId_patientId: { userId, patientId } },
    create: { userId, patientId, lastReadAt: at },
    update: { lastReadAt: at },
  });
}

/** The thread, oldest first; reading it marks it as read for the user. */
export async function getThread(
  user: CurrentUser,
  patientId?: string,
  now: Date = new Date(),
): Promise<ThreadMessage[]> {
  const id = await threadOf(user, patientId);
  const rows = await db.message.findMany({
    where: { patientId: id },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      body: true,
      createdAt: true,
      author: { select: { id: true, name: true, role: true } },
    },
  });
  await markRead(user.id, id, now);
  return rows.map((row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    authorName: row.author.name,
    fromPatient: row.author.role === "PATIENT",
    mine: row.author.id === user.id,
  }));
}

/** Opening a patient's thread from the staff space is written to the access history. */
export async function viewThread(user: CurrentUser, patientId: string) {
  const messages = await getThread(user, patientId);
  await recordAudit(user, "MESSAGES_VIEW", "Patient", patientId);
  return messages;
}

export async function sendMessage(user: CurrentUser, raw: unknown, patientId?: string) {
  const id = await threadOf(user, patientId, { active: true });
  const { body } = messageInputSchema.parse(raw);
  const now = new Date();
  await db.message.create({ data: { patientId: id, authorId: user.id, body, createdAt: now } });
  await markRead(user.id, id, now);
  await recordAudit(user, "MESSAGE_SEND", "Patient", id);
}

/** Patients whose thread the user may read (null = every patient). */
async function staffScope(user: CurrentUser): Promise<string[] | null> {
  assertCan(user, "messages:staff");
  return user.role === "SOIGNANT" ? careTeamPatientIds(user.id) : null;
}

export type ThreadSummary = {
  patient: PatientSummary;
  last: { body: string; createdAt: string; authorName: string; fromPatient: boolean };
  unread: number;
};

/** The staff inbox: threads in scope, most recent first, with unread counts. */
export async function listThreads(user: CurrentUser): Promise<ThreadSummary[]> {
  const scope = await staffScope(user);
  const where = scope ? { patientId: { in: scope } } : {};
  const latest = await db.message.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    distinct: ["patientId"],
    take: 100,
    select: {
      body: true,
      createdAt: true,
      author: { select: { name: true, role: true } },
      patient: { select: patientSummarySelect },
    },
  });
  const unread = await unreadByThread(
    user,
    latest.map((m) => m.patient.id),
  );
  return latest.map((m) => ({
    patient: m.patient,
    last: {
      body: m.body,
      createdAt: m.createdAt.toISOString(),
      authorName: m.author.name,
      fromPatient: m.author.role === "PATIENT",
    },
    unread: unread.get(m.patient.id) ?? 0,
  }));
}

async function unreadByThread(user: CurrentUser, patientIds: string[]) {
  const [messages, reads] = await Promise.all([
    db.message.findMany({
      where: { patientId: { in: patientIds }, authorId: { not: user.id } },
      select: { patientId: true, authorId: true, createdAt: true },
    }),
    db.messageRead.findMany({
      where: { userId: user.id, patientId: { in: patientIds } },
      select: { patientId: true, lastReadAt: true },
    }),
  ]);
  return unreadCounts(messages, new Map(reads.map((r) => [r.patientId, r.lastReadAt])), user.id);
}

/** Unread messages for the notification bell (patient: own thread; staff: in scope). */
export async function unreadMessageCount(user: CurrentUser): Promise<number> {
  let patientIds: string[];
  if (user.role === "PATIENT") {
    patientIds = [ownPatientId(user)];
  } else {
    const scope = await staffScope(user);
    patientIds =
      scope ??
      (await db.message.findMany({ distinct: ["patientId"], select: { patientId: true } })).map(
        (m) => m.patientId,
      );
  }
  const counts = await unreadByThread(user, patientIds);
  return [...counts.values()].reduce((a, b) => a + b, 0);
}
