import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { assertCan } from "@/modules/auth/guards";
import { isCoordinator } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";
import { careTeamPatientIds } from "@/modules/care-team/queries";
import { patientInputSchema, type PatientFilters, type PatientInput } from "./schemas";
import { patientScope } from "./scope";
import { patientSummarySelect, type PatientSummary } from "./selects";

async function scopeFor(user: CurrentUser): Promise<Prisma.PatientWhereInput> {
  return patientScope(user, user.role === "SOIGNANT" ? await careTeamPatientIds(user.id) : []);
}

const listSelect = {
  id: true,
  firstName: true,
  lastName: true,
  birthDate: true,
  phone: true,
  email: true,
  institute: true,
  archivedAt: true,
  coordinator: { select: { id: true, name: true } },
} as const;

export type PatientListItem = Prisma.PatientGetPayload<{ select: typeof listSelect }>;

export async function listPatients(
  user: CurrentUser,
  filters: PatientFilters = {},
): Promise<PatientListItem[]> {
  assertCan(user, "patients:read");
  const q = filters.q?.trim();
  const where: Prisma.PatientWhereInput = {
    AND: [
      await scopeFor(user),
      filters.archived ? { archivedAt: { not: null } } : { archivedAt: null },
      filters.institute ? { institute: filters.institute } : {},
      filters.coordinatorId ? { coordinatorId: filters.coordinatorId } : {},
      q
        ? {
            OR: [
              { lastName: { contains: q, mode: "insensitive" } },
              { firstName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q } },
            ],
          }
        : {},
    ],
  };
  return db.patient.findMany({
    where,
    select: listSelect,
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

const detailSelect = {
  ...listSelect,
  coordinatorId: true,
  emergencyContactName: true,
  emergencyContactRelation: true,
  emergencyContactPhone: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type PatientDetail = Prisma.PatientGetPayload<{ select: typeof detailSelect }>;

/** Returns the patient only if it is within the user's scope (otherwise null). */
export async function getPatient(user: CurrentUser, id: string): Promise<PatientDetail | null> {
  assertCan(user, "patients:read");
  return db.patient.findFirst({
    where: { AND: [await scopeFor(user), { id }] },
    select: detailSelect,
  });
}

/** Opens a patient file for display: same as getPatient, and the consultation is audited. */
export async function viewPatient(user: CurrentUser, id: string): Promise<PatientDetail | null> {
  const patient = await getPatient(user, id);
  if (patient) await recordAudit(user, "PATIENT_FILE_VIEW", "Patient", patient.id);
  return patient;
}

/** The patient's own record (patient space). */
export async function getOwnPatient(user: CurrentUser): Promise<PatientDetail> {
  assertCan(user, "own-record:read");
  const patient = await db.patient.findFirst({
    where: patientScope(user),
    select: detailSelect,
  });
  if (!patient) throw new NotFoundError("Dossier patient introuvable");
  return patient;
}

/**
 * Throws unless the patient is within the user's scope (and, with
 * `active: true`, not archived). Used by other modules before linking data.
 */
export async function assertPatientInScope(
  user: CurrentUser,
  patientId: string,
  options: { active?: boolean } = {},
): Promise<void> {
  const found = await db.patient.findFirst({
    where: { AND: [await scopeFor(user), { id: patientId }] },
    select: { id: true, archivedAt: true },
  });
  if (!found) throw new NotFoundError("Patient introuvable");
  if (options.active && found.archivedAt) throw new BusinessError("Ce patient est archivé.");
}

async function checkCoordinator(coordinatorId: string | null | undefined): Promise<string | null> {
  if (!coordinatorId) return null;
  if (!(await isCoordinator(coordinatorId))) {
    throw new BusinessError("Coordinatrice référente introuvable");
  }
  return coordinatorId;
}

function toData(raw: PatientInput) {
  const input = patientInputSchema.parse(raw);
  const optional = (value: string | undefined) => (value ? value : null);
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: new Date(`${input.birthDate}T00:00:00.000Z`),
    phone: input.phone,
    email: input.email,
    institute: input.institute,
    emergencyContactName: optional(input.emergencyContactName),
    emergencyContactRelation: optional(input.emergencyContactRelation),
    emergencyContactPhone: optional(input.emergencyContactPhone),
  };
}

export async function createPatient(user: CurrentUser, raw: unknown): Promise<{ id: string }> {
  assertCan(user, "patients:create");
  const input = patientInputSchema.parse(raw);
  const created = await db.patient.create({
    data: { ...toData(input), coordinatorId: await checkCoordinator(input.coordinatorId) },
    select: { id: true },
  });
  await recordAudit(user, "PATIENT_CREATE", "Patient", created.id);
  return created;
}

export async function updatePatient(user: CurrentUser, id: string, raw: unknown): Promise<void> {
  assertCan(user, "patients:update");
  await assertPatientInScope(user, id);
  const input = patientInputSchema.parse(raw);
  // Only the secretariat and the coordination assign the referring coordinator.
  const coordinatorChange =
    user.role === "SECRETARIAT" || user.role === "COORDINATION"
      ? { coordinatorId: await checkCoordinator(input.coordinatorId) }
      : {};
  await db.patient.update({ where: { id }, data: { ...toData(input), ...coordinatorChange } });
  await recordAudit(user, "PATIENT_UPDATE", "Patient", id);
}

export async function setPatientArchived(
  user: CurrentUser,
  id: string,
  archived: boolean,
): Promise<void> {
  assertCan(user, "patients:archive");
  await assertPatientInScope(user, id);
  await db.patient.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
  });
  await recordAudit(user, archived ? "PATIENT_ARCHIVE" : "PATIENT_RESTORE", "Patient", id);
}

/** Active patients for pickers (appointment creation, questionnaire assignment). */
export async function listPatientOptions(user: CurrentUser) {
  assertCan(user, "patients:read");
  return db.patient.findMany({
    where: { AND: [await scopeFor(user), { archivedAt: null }] },
    select: { id: true, firstName: true, lastName: true, institute: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });
}

/** Names of the given patients, within the user's scope (e.g. to label audit entries). */
export async function listPatientSummaries(
  user: CurrentUser,
  ids: readonly string[],
): Promise<PatientSummary[]> {
  assertCan(user, "patients:read");
  if (ids.length === 0) return [];
  return db.patient.findMany({
    where: { AND: [await scopeFor(user), { id: { in: [...ids] } }] },
    select: patientSummarySelect,
  });
}

/** The filtered patient list as CSV rows (secretariat only; the export is audited). */
export async function exportPatients(user: CurrentUser, filters: PatientFilters = {}) {
  assertCan(user, "patients:export");
  const patients = await listPatients(user, filters);
  await recordAudit(user, "PATIENT_LIST_EXPORT", "Patient");
  return patients;
}

/**
 * Internal lookups for the pathways module (a referral may concern a patient
 * already on file). Not permission-checked: the caller checked referrals:manage.
 */
export async function findActivePatientIdByEmail(email: string): Promise<string | null> {
  const found = await db.patient.findFirst({
    where: { email: email.toLowerCase(), archivedAt: null },
    select: { id: true },
  });
  return found?.id ?? null;
}

/** Internal: names the referring coordinator when the patient has none yet. */
export async function setCoordinatorIfMissing(patientId: string, coordinatorId: string) {
  await db.patient.updateMany({
    where: { id: patientId, coordinatorId: null },
    data: { coordinatorId },
  });
}

/** Internal, for the research export: only what the export needs (no identity). */
export async function researchDemographics(patientIds: readonly string[]) {
  return db.patient.findMany({
    where: { id: { in: [...patientIds] } },
    select: { id: true, birthDate: true, institute: true },
    orderBy: { id: "asc" },
  });
}
