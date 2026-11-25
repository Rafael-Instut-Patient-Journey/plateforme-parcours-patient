import "server-only";
import { db } from "@/lib/db";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { assertPatientInScope } from "@/modules/patients/service";
import { charterInputSchema } from "./schemas";

const charterSelect = {
  signedAt: true,
  researchConsent: true,
  sharingConsent: true,
  softwareConsent: true,
  updatedAt: true,
  recordedBy: { select: { name: true } },
} as const;

/** The patient's charter and consents (patient: their own; staff: a patient in scope). */
export async function getCharter(user: CurrentUser, patientId: string) {
  if (user.role === "PATIENT") {
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
  } else {
    assertCan(user, "patients:read");
    await assertPatientInScope(user, patientId);
  }
  return db.charter.findUnique({ where: { patientId }, select: charterSelect });
}

export type CharterView = NonNullable<Awaited<ReturnType<typeof getCharter>>>;

/** Records (or corrects) the signed charter. Coordination only; audited. */
export async function recordCharter(user: CurrentUser, patientId: string, raw: unknown) {
  assertCan(user, "charter:record");
  await assertPatientInScope(user, patientId);
  const input = charterInputSchema.parse(raw);
  const data = {
    signedAt: new Date(`${input.signedAt}T12:00:00.000Z`),
    researchConsent: input.researchConsent,
    sharingConsent: input.sharingConsent,
    softwareConsent: input.softwareConsent,
    recordedById: user.id,
  };
  await db.charter.upsert({ where: { patientId }, create: { patientId, ...data }, update: data });
  await recordAudit(user, "CHARTER_RECORD", "Patient", patientId);
}

/**
 * Internal read of the consents that drive access rules (sharing of reports
 * between soignants, research export). No charter means no consent.
 */
export async function consentsOf(patientId: string) {
  const charter = await db.charter.findUnique({
    where: { patientId },
    select: { sharingConsent: true, researchConsent: true },
  });
  return { sharing: charter?.sharingConsent ?? false, research: charter?.researchConsent ?? false };
}

/** Internal, for the research export: patients who consented to research. */
export async function researchConsentingPatientIds(): Promise<string[]> {
  const rows = await db.charter.findMany({
    where: { researchConsent: true },
    select: { patientId: true },
    orderBy: { patientId: "asc" },
  });
  return rows.map((r) => r.patientId);
}

/** Internal: how many records have a charter, and how many consent to research. */
export async function researchConsentCounts() {
  const [signed, consenting] = await Promise.all([
    db.charter.count(),
    db.charter.count({ where: { researchConsent: true } }),
  ]);
  return { signed, consenting };
}

/** Internal, for the multidisciplinary meeting: patients who consented to sharing. */
export async function sharingConsentingIds(patientIds: readonly string[]): Promise<Set<string>> {
  const rows = await db.charter.findMany({
    where: { patientId: { in: [...patientIds] }, sharingConsent: true },
    select: { patientId: true },
  });
  return new Set(rows.map((r) => r.patientId));
}
