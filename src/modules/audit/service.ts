import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { AUDIT_ACTIONS, type AuditAction, type AuditEntityType } from "./labels";

export { AUDIT_ACTIONS, type AuditAction, type AuditEntityType };

/**
 * Appends an entry to the access log. Called by the other modules' services;
 * an audit failure must never be silent, so errors propagate.
 * Everything about a patient is logged against the patient record, so that
 * the file's access history is complete.
 */
export async function recordAudit(
  user: Pick<CurrentUser, "id">,
  action: AuditAction,
  entityType: AuditEntityType,
  entityId?: string | null,
) {
  await db.auditLog.create({
    data: { userId: user.id, action, entityType, entityId: entityId ?? null },
  });
}

export type AuditFilters = { action?: AuditAction; take?: number };

const entrySelect = {
  id: true,
  action: true,
  entityType: true,
  entityId: true,
  createdAt: true,
  user: { select: { name: true, role: true } },
} as const;

type EntryRow = Prisma.AuditLogGetPayload<{ select: typeof entrySelect }>;

export type AuditEntry = Omit<EntryRow, "action" | "entityType"> & {
  action: AuditAction;
  entityType: AuditEntityType;
};

/** Rows only ever contain known actions (written through recordAudit). */
const toEntries = (rows: EntryRow[]) => rows as AuditEntry[];

export async function listAuditLog(user: CurrentUser, filters: AuditFilters = {}) {
  assertCan(user, "audit:read");
  const where: Prisma.AuditLogWhereInput = filters.action ? { action: filters.action } : {};
  const [total, rows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: filters.take ?? 100,
      select: entrySelect,
    }),
  ]);
  return { total, entries: toEntries(rows) };
}

/** Latest accesses to one patient file (shown on the file, secretariat only). */
export async function listPatientAudit(user: CurrentUser, patientId: string, take = 8) {
  assertCan(user, "audit:read");
  const rows = await db.auditLog.findMany({
    where: { entityType: "Patient", entityId: patientId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: entrySelect,
  });
  return toEntries(rows);
}

/** Every entry, for the CSV export (itself audited). */
export async function exportAuditLog(user: CurrentUser) {
  assertCan(user, "audit:read");
  const rows = await db.auditLog.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: entrySelect,
  });
  await recordAudit(user, "AUDIT_EXPORT", "AuditLog");
  return toEntries(rows);
}
