import { db } from "@/lib/db";
import { seedDatabase, truncateAll } from "../../prisma/seed/seed-database";

/** Reloads the demo dataset so that each test file starts from the same state. */
export async function resetDatabase(): Promise<void> {
  await truncateAll(db);
  await seedDatabase(db);
}

export function todayRange() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { gte: start, lt: end };
}

/** Today's scheduled visit of the demo patient (the one used in the demo scenario). */
export async function demoPatientVisitToday() {
  return db.appointment.findFirstOrThrow({
    where: { patientId: "pat_001", startsAt: todayRange() },
  });
}
