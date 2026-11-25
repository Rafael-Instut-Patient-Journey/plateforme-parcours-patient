import "server-only";
import type { Discipline } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { assertRole } from "./guards";
import { verifyPassword } from "./password";
import { PRACTITIONER_ROLES } from "./roles";
import type { CurrentUser } from "./types";

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  patientId: true,
} as const;

/** Returns the user when the credentials match, null otherwise. */
export async function verifyCredentials(
  email: string,
  password: string,
): Promise<CurrentUser | null> {
  const user = await db.user.findUnique({
    where: { email },
    select: { ...userSelect, passwordHash: true },
  });
  if (!user) return null;
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    patientId: user.patientId,
  };
}

export async function findUserById(id: string): Promise<CurrentUser | null> {
  return db.user.findUnique({ where: { id }, select: userSelect });
}

export type DoctorOption = {
  id: string;
  name: string;
  role: "SOIGNANT" | "COORDINATION";
  discipline: Discipline | null;
  specialty: string | null;
};

/**
 * Practitioners who hold appointments (soignants and coordinators), for
 * pickers and filters. Staff only: names are not listed to patients.
 */
export async function listDoctors(user: CurrentUser): Promise<DoctorOption[]> {
  assertRole(user, ["SOIGNANT", "COORDINATION", "SECRETARIAT"]);
  const rows = await db.user.findMany({
    where: { role: { in: [...PRACTITIONER_ROLES] } },
    select: { id: true, name: true, role: true, discipline: true, specialty: true },
    orderBy: [{ role: "desc" }, { name: "asc" }],
  });
  return rows as DoctorOption[];
}

/** Coordinators, for the referring-coordinator picker. */
export async function listCoordinators(user: CurrentUser) {
  assertRole(user, ["SOIGNANT", "COORDINATION", "SECRETARIAT"]);
  return db.user.findMany({
    where: { role: "COORDINATION" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

/** Internal check used by other modules before linking a record to a practitioner. */
export async function isPractitioner(id: string): Promise<boolean> {
  const count = await db.user.count({ where: { id, role: { in: [...PRACTITIONER_ROLES] } } });
  return count === 1;
}

/** Internal check before naming someone referring coordinator. */
export async function isCoordinator(id: string): Promise<boolean> {
  const count = await db.user.count({ where: { id, role: "COORDINATION" } });
  return count === 1;
}

/** Internal check: a soignant (not a coordinator) may join a care team. */
export async function isSoignant(id: string): Promise<boolean> {
  const count = await db.user.count({ where: { id, role: "SOIGNANT" } });
  return count === 1;
}

/** Internal: the discipline of a practitioner, recorded with their reports. */
export async function disciplineOf(id: string): Promise<Discipline | null> {
  const user = await db.user.findUnique({ where: { id }, select: { discipline: true } });
  return user?.discipline ?? null;
}
