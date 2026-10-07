import "server-only";
import { db } from "@/lib/db";
import { assertRole } from "./guards";
import { verifyPassword } from "./password";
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

export type DoctorOption = { id: string; name: string; specialty: string | null };

/** Doctors, for pickers and filters (staff only: names are not shown to patients). */
export async function listDoctors(user: CurrentUser): Promise<DoctorOption[]> {
  assertRole(user, ["MEDECIN", "SECRETARIAT"]);
  return db.user.findMany({
    where: { role: "MEDECIN" },
    select: { id: true, name: true, specialty: true },
    orderBy: { name: "asc" },
  });
}

/** Internal check used by other modules before linking a record to a doctor. */
export async function isDoctor(id: string): Promise<boolean> {
  const count = await db.user.count({ where: { id, role: "MEDECIN" } });
  return count === 1;
}
