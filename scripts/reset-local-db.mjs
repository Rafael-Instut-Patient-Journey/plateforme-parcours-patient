// npm run db:reset
//
// Supprime la base locale (.data/pglite) et la recrée à partir des fichiers
// SQL du dépôt. Ne touche JAMAIS une base distante : le script refuse de
// tourner si DATABASE_URL est défini. Arrêtez « npm run dev » avant.

import path from "node:path"
import { fileURLToPath } from "node:url"
import { openLocalDb, removeLocalDb, DEMO_ACCOUNTS } from "../src/lib/server/local-db.mjs"

if (process.env.DATABASE_URL) {
  console.error("DATABASE_URL est défini : ce script ne réinitialise que la base locale. Abandon.")
  process.exit(1)
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dataDir = process.env.PGLITE_DATA_DIR ?? path.join(root, ".data", "pglite")

removeLocalDb(dataDir)
const db = await openLocalDb({ dataDir, root, log: (m) => console.log(m) })
await db.close()

console.log("\nBase locale recréée. Comptes de démonstration (fictifs) :")
for (const a of DEMO_ACCOUNTS) console.log(`  ${a.role.padEnd(13)} ${a.email.padEnd(30)} ${a.password}`)
