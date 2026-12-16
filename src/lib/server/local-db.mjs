// Base locale (PGlite) : un vrai PostgreSQL compilé en WebAssembly, stocké
// dans .data/pglite. Il exécute les MÊMES fichiers SQL que Supabase
// (migrations, RLS, fonctions) : rien n'est simulé côté JavaScript.
//
// Utilisé par l'application (src/lib/server/db.ts) quand DATABASE_URL est
// absent, et par les scripts npm run db:reset / test:db.

import fs from "node:fs"
import path from "node:path"
import { PGlite } from "@electric-sql/pglite"
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto"

// Comptes de démonstration : données fictives, mode local uniquement.
// Les mots de passe sont ceux déjà documentés dans README-engagement.md.
export const DEMO_ACCOUNTS = [
  {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    email: "claire.fontaine@exemple.test",
    password: "Demo-Patient-2026",
    full_name: "Claire Fontaine",
    role: "patient",
    patient_id: "30000000-0000-0000-0000-000000000001",
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000002",
    email: "coordinatrice@exemple.test",
    password: "Demo-Coord-2026",
    full_name: "Claire Dubois",
    role: "coordinator",
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000003",
    email: "praticien@exemple.test",
    password: "Demo-Praticien-2026",
    full_name: "Sophie Laurent",
    role: "practitioner",
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000004",
    email: "accueil@exemple.test",
    password: "Demo-Accueil-2026",
    full_name: "Marie Leroy",
    role: "secretary",
  },
  {
    id: "aaaaaaaa-0000-4000-8000-000000000005",
    email: "admin@exemple.test",
    password: "Demo-Admin-2026",
    full_name: "Morgan Petit",
    role: "admin",
  },
]

// Équipes de soins (bouchon du groupe Soins). La praticienne ne suit PAS
// Claire Fontaine : c'est ce qui permet de montrer un accès refusé.
const COHORT = Array.from({ length: 9 }, (_, i) => `30000000-0000-0000-0000-00000000000${i + 1}`)
export const CARE_TEAMS = [
  ...COHORT.map((patient) => ({ patient, professional: DEMO_ACCOUNTS[1].id, role: "coordinatrice" })),
  ...["2", "5", "7"].map((n) => ({
    patient: `30000000-0000-0000-0000-00000000000${n}`,
    professional: DEMO_ACCOUNTS[2].id,
    role: "sophrologue",
  })),
]

// Un échange de démonstration entre Claire et sa coordinatrice. Le dernier
// message n'est pas lu : la pastille apparaît dès la connexion.
const DEMO_MESSAGES = [
  { fromPatient: true, hoursAgo: 50, read: true, body: "Bonjour, dois-je apporter mes derniers résultats d'analyse à la consultation de suivi ?" },
  { fromPatient: false, hoursAgo: 46, read: true, body: "Bonjour Claire, oui, si vous les avez. Une photo ou une copie papier suffit." },
  { fromPatient: false, hoursAgo: 3, read: false, body: "Pensez aussi à remplir vos questionnaires de suivi avant notre rendez-vous.\nÀ bientôt !" },
]

/** Fichiers SQL, dans l'ordre où Supabase les exécuterait. */
export function sqlFiles(root) {
  const migrations = fs
    .readdirSync(path.join(root, "supabase", "migrations"))
    .filter((f) => f.endsWith(".sql"))
    .sort()
    .map((f) => path.join("supabase", "migrations", f))
  return [
    path.join("supabase", "local", "00_supabase_local.sql"),
    ...migrations,
    path.join("supabase", "seed.sql"),
    path.join("supabase", "seed_referentiel.sql"),
    path.join("supabase", "seed_demo_cohorte.sql"),
  ]
}

// Les nombres reviennent en nombres, les dates (type date) en texte
// AAAA-MM-JJ : le même contrat que le pilote pg (voir db.ts).
// Horodatage Postgres (« 2026-12-15 09:30:00.123+01 ») → texte ISO 8601 en UTC.
// Le code compare, trie et affiche des chaînes : jamais d'objet Date venant de la base.
function isoTimestamp(value, assumeUtc) {
  let s = value.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00").replace(/([+-]\d\d)(\d\d)$/, "$1:$2")
  if (assumeUtc && !/(Z|[+-]\d\d:\d\d)$/.test(s)) s += "Z"
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? value : d.toISOString()
}

export const PARSERS = {
  20: (v) => Number(v), // bigint
  1700: (v) => Number(v), // numeric
  1082: (v) => v, // date : « 2026-12-15 », gardée telle quelle
  1114: (v) => isoTimestamp(v, true), // timestamp
  1184: (v) => isoTimestamp(v, false), // timestamptz
}

async function bootstrap(db, root, log) {
  for (const file of sqlFiles(root)) {
    const started = Date.now()
    const sql = fs.readFileSync(path.join(root, file), "utf8")
    try {
      await db.exec(sql)
    } catch (error) {
      throw new Error(`Échec de ${file} : ${error.message}`)
    }
    log(`  ${file} (${Date.now() - started} ms)`)
  }

  for (const account of DEMO_ACCOUNTS) {
    await db.query(
      `insert into auth.users (id, email, encrypted_password, raw_user_meta_data)
       values ($1, $2, crypt($3, gen_salt('bf', 8)), $4)
       on conflict (id) do nothing`,
      [
        account.id,
        account.email,
        account.password,
        JSON.stringify({
          full_name: account.full_name,
          role: account.role,
          ...(account.patient_id ? { patient_id: account.patient_id } : {}),
        }),
      ],
    )
  }
  for (const team of CARE_TEAMS) {
    await db.query(
      `insert into demo_shared.care_team (patient_id, professional_id, role)
       values ($1, $2, $3) on conflict do nothing`,
      [team.patient, team.professional, team.role],
    )
  }
  for (const m of DEMO_MESSAGES) {
    await db.query(
      `insert into engagement.messages (patient_id, professional_id, from_patient, body, sent_at, read_at)
       values ($1, $2, $3, $4, now() - make_interval(hours => $5::int),
               case when $6::boolean then now() - make_interval(hours => $5::int - 1) end)`,
      [DEMO_ACCOUNTS[0].patient_id, DEMO_ACCOUNTS[1].id, m.fromPatient, m.body, m.hoursAgo, m.read],
    )
  }
  // Alertes déjà lues dans la cohorte : lues par la coordinatrice de démo.
  await db.query(
    `update engagement.score_alerts set acknowledged_by = $1
     where acknowledged_at is not null and acknowledged_by is null`,
    [DEMO_ACCOUNTS[1].id],
  )
  log(`  ${DEMO_ACCOUNTS.length} comptes de démonstration`)

  await db.exec(`
    create table if not exists public.local_bootstrap (done_at timestamptz not null default now());
    insert into public.local_bootstrap default values;
  `)
}

async function isBootstrapped(db) {
  const { rows } = await db.query(
    `select to_regclass('public.local_bootstrap') is not null as ok`,
  )
  return rows[0]?.ok === true
}

/**
 * Ouvre (et crée au premier lancement) la base locale.
 * @param {{ dataDir: string, root: string, log?: (m: string) => void }} options
 * @returns {Promise<PGlite>}
 */
export async function openLocalDb({ dataDir, root, log = () => {} }) {
  fs.mkdirSync(dataDir, { recursive: true })
  const db = await PGlite.create(dataDir, { extensions: { pgcrypto }, parsers: PARSERS })

  if (await isBootstrapped(db)) return db

  const started = Date.now()
  log("Base locale absente : création à partir des fichiers SQL du dépôt…")
  try {
    await bootstrap(db, root, log)
  } catch (error) {
    // Une base à moitié créée ne pourrait pas être rejouée : on repart de zéro.
    await db.close().catch(() => {})
    fs.rmSync(dataDir, { recursive: true, force: true })
    throw error
  }
  log(`Base locale prête en ${((Date.now() - started) / 1000).toFixed(1)} s.`)
  return db
}

/** Supprime la base locale (npm run db:reset). */
export function removeLocalDb(dataDir) {
  fs.rmSync(dataDir, { recursive: true, force: true })
}
