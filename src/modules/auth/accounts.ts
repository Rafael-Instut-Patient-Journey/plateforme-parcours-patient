import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { getPatient, listPatientOptions } from "@/modules/patients/service";
import { assertCan } from "./guards";
import { hashPassword } from "./password";
import { userInputSchema } from "./schemas";
import type { CurrentUser } from "./types";

/**
 * Account management (secretariat / admin, PLAN.md §7). Kept apart from
 * ./service so that the patients module can depend on that one without a cycle.
 */

const accountSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  discipline: true,
  specialty: true,
  patientId: true,
  createdAt: true,
} as const;

export type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

export async function listUsers(user: CurrentUser): Promise<Account[]> {
  assertCan(user, "users:read");
  return db.user.findMany({
    select: accountSelect,
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
}

/** Active patients that do not have an account yet (patient account creation). */
export async function listPatientsWithoutAccount(user: CurrentUser) {
  assertCan(user, "users:create");
  const [patients, linked] = await Promise.all([
    listPatientOptions(user),
    db.user.findMany({ where: { patientId: { not: null } }, select: { patientId: true } }),
  ]);
  const taken = new Set(linked.map((row) => row.patientId));
  return patients.filter((patient) => !taken.has(patient.id));
}

function isUniqueViolation(error: unknown, field: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") {
    return false;
  }
  return JSON.stringify(error.meta ?? {}).includes(field);
}

export async function createUser(user: CurrentUser, raw: unknown): Promise<{ id: string }> {
  assertCan(user, "users:create");
  const input = userInputSchema.parse(raw);

  let name = input.name;
  let patientId: string | null = null;
  if (input.role === "PATIENT") {
    const patient = await getPatient(user, input.patientId!);
    if (!patient) throw new NotFoundError("Dossier patient introuvable");
    if (patient.archivedAt) throw new BusinessError("Ce patient est archivé.");
    name = `${patient.firstName} ${patient.lastName}`;
    patientId = patient.id;
  }

  try {
    const created = await db.user.create({
      data: {
        name,
        email: input.email,
        role: input.role,
        discipline: input.role === "SOIGNANT" ? input.discipline : null,
        specialty: input.role === "SOIGNANT" && input.specialty ? input.specialty : null,
        patientId,
        passwordHash: await hashPassword(input.password),
      },
      select: { id: true },
    });
    await recordAudit(user, "USER_CREATE", "User", created.id);
    return created;
  } catch (error) {
    if (isUniqueViolation(error, "email")) {
      throw new BusinessError("Cette adresse e-mail est déjà utilisée par un autre compte.");
    }
    if (isUniqueViolation(error, "patientId")) {
      throw new BusinessError("Ce patient a déjà un compte.");
    }
    throw error;
  }
}
