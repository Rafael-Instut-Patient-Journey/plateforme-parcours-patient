import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";

/** Direct read of the demo database, to pick test fixtures (never to assert UI). */
export async function patientOutsideDoctorScope(doctorId: string): Promise<string> {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const patient = await db.patient.findFirstOrThrow({
      where: {
        NOT: { primaryDoctorId: doctorId },
        appointments: { none: { doctorId } },
      },
      select: { id: true },
    });
    return patient.id;
  } finally {
    await db.$disconnect();
  }
}
