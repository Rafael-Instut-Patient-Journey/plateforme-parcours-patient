import "server-only";
import { db } from "@/lib/db";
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
