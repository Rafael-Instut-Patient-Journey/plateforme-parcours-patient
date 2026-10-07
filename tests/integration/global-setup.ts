import { execSync } from "node:child_process";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { seedDatabase, truncateAll } from "../../prisma/seed/seed-database";
import { TEST_DATABASE_URL } from "./test-db-url";

/**
 * Creates (if needed) and migrates the test database, then loads the demo
 * dataset. Requires PostgreSQL to be running (`docker compose up -d db`).
 */
export default async function setup() {
  const testUrl = TEST_DATABASE_URL;
  if (!new URL(testUrl).pathname.endsWith("_test")) {
    throw new Error("Integration tests need TEST_DATABASE_URL pointing to a *_test database.");
  }

  const url = new URL(testUrl);
  const dbName = url.pathname.slice(1);
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = "/postgres";

  const admin = new PrismaClient({
    adapter: new PrismaPg({ connectionString: adminUrl.toString() }),
  });
  const exists = await admin.$queryRawUnsafe<unknown[]>(
    `SELECT 1 FROM pg_database WHERE datname = $1`,
    dbName,
  );
  if (exists.length === 0) await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
  await admin.$disconnect();

  execSync("npx prisma migrate deploy", {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: testUrl },
  });

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: testUrl }) });
  await truncateAll(db);
  await seedDatabase(db);
  await db.$disconnect();
}
