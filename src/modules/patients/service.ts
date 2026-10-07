import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { patientIdsSeenByDoctor } from "@/modules/appointments/queries";
import { assertCan } from "@/modules/auth/guards";
import { isDoctor } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";
import { patientInputSchema, type PatientFilters, type PatientInput } from "./schemas";
import { patientScope } from "./scope";

async function scopeFor(user: CurrentUser): Promise<Prisma.PatientWhereInput> {
  return patientScope(user, user.role === "MEDECIN" ? await patientIdsSeenByDoctor(user.id) : []);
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
  primaryDoctor: { select: { id: true, name: true } },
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
  primaryDoctorId: true,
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

async function checkDoctor(primaryDoctorId: string | null | undefined): Promise<string | null> {
  if (!primaryDoctorId) return null;
  if (!(await isDoctor(primaryDoctorId))) throw new BusinessError("Médecin référent introuvable");
  return primaryDoctorId;
}

function toData(input: PatientInput) {
  return {
    firstName: input.firstName,
    lastName: input.lastName,
    birthDate: new Date(`${input.birthDate}T00:00:00.000Z`),
    phone: input.phone,
    email: input.email,
    institute: input.institute,
  };
}

export async function createPatient(user: CurrentUser, raw: unknown): Promise<{ id: string }> {
  assertCan(user, "patients:create");
  const input = patientInputSchema.parse(raw);
  return db.patient.create({
    data: { ...toData(input), primaryDoctorId: await checkDoctor(input.primaryDoctorId) },
    select: { id: true },
  });
}

export async function updatePatient(user: CurrentUser, id: string, raw: unknown): Promise<void> {
  assertCan(user, "patients:update");
  await assertPatientInScope(user, id);
  const input = patientInputSchema.parse(raw);
  // Only the secretariat assigns the referring doctor.
  const doctorChange =
    user.role === "SECRETARIAT"
      ? { primaryDoctorId: await checkDoctor(input.primaryDoctorId) }
      : {};
  await db.patient.update({ where: { id }, data: { ...toData(input), ...doctorChange } });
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
