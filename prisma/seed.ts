/**
 * Demo data reset (PLAN.md §9).
 *
 *   npm run demo:reset          empties every table, then reloads the demo dataset
 *   tsx prisma/seed.ts --if-empty   seeds only when the database has no user (Docker start)
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedDatabase, truncateAll } from "./seed/seed-database";

async function main() {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    if (process.argv.includes("--if-empty") && (await db.user.count()) > 0) {
      console.log("Base déjà initialisée : seed ignoré.");
      return;
    }
    await truncateAll(db);
    const summary = await seedDatabase(db);
    console.log("Données de démonstration chargées :");
    console.table(summary);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
