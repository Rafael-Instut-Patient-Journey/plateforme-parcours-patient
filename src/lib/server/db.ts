// Accès à la base, pour tout le serveur.
//
// Deux pilotes, un seul contrat :
//   * DATABASE_URL défini  → PostgreSQL distant (Supabase), pilote pg ;
//   * sinon                → PGlite local (.data/pglite), mêmes fichiers SQL.
//
// Chaque requête d'un utilisateur s'exécute dans une transaction où la base
// sait QUI demande : rôle « authenticated » + claims JWT, exactement comme
// PostgREST le fait sur Supabase. Les politiques RLS et les contrôles des
// fonctions s'appliquent donc côté base ; le code TypeScript ne filtre rien
// « à la main » qui ne soit aussi refusé par PostgreSQL.

import path from "node:path"
import type { PGlite } from "@electric-sql/pglite"
import { openLocalDb, PARSERS } from "./local-db.mjs"

export type Row = Record<string, unknown>

export interface Tx {
  query<T = Row>(sql: string, params?: unknown[]): Promise<T[]>
}

interface Driver {
  kind: "local" | "postgres"
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>
}

export const dbMode: "local" | "postgres" = process.env.DATABASE_URL ? "postgres" : "local"

type GlobalWithDb = typeof globalThis & { __engagementDriver?: Promise<Driver> }
const g = globalThis as GlobalWithDb

function localDataDir() {
  return process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite")
}

async function createLocalDriver(): Promise<Driver> {
  const db: PGlite = await openLocalDb({
    dataDir: localDataDir(),
    root: process.cwd(),
    log: (message: string) => console.log(`[base locale] ${message}`),
  })
  return {
    kind: "local",
    // PGlite n'a qu'une connexion : ses transactions sont mises en file
    // d'attente, jamais entremêlées.
    transaction: (fn) =>
      db.transaction(async (tx) =>
        fn({
          query: async <T,>(sql: string, params: unknown[] = []) =>
            (await tx.query<T>(sql, params, { parsers: PARSERS })).rows,
        }),
      ),
  }
}

async function createPostgresDriver(): Promise<Driver> {
  const pg = (await import("pg")).default
  pg.types.setTypeParser(20, PARSERS[20])
  pg.types.setTypeParser(1700, PARSERS[1700])
  pg.types.setTypeParser(1082, PARSERS[1082])
  pg.types.setTypeParser(1114, PARSERS[1114])
  pg.types.setTypeParser(1184, PARSERS[1184])
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    ssl: process.env.DATABASE_SSL === "disable" ? false : { rejectUnauthorized: false },
  })
  return {
    kind: "postgres",
    async transaction(fn) {
      const client = await pool.connect()
      try {
        await client.query("begin")
        const result = await fn({
          query: async <T,>(sql: string, params: unknown[] = []) =>
            (await client.query(sql, params)).rows as T[],
        })
        await client.query("commit")
        return result
      } catch (error) {
        await client.query("rollback").catch(() => {})
        throw error
      } finally {
        client.release()
      }
    },
  }
}

function driver(): Promise<Driver> {
  if (!g.__engagementDriver) {
    g.__engagementDriver = (dbMode === "postgres" ? createPostgresDriver() : createLocalDriver()).catch(
      (error) => {
        // Pas de pilote à moitié ouvert gardé en mémoire : on retentera.
        g.__engagementDriver = undefined
        throw error
      },
    )
  }
  return g.__engagementDriver
}

/** Requêtes au nom d'un utilisateur connecté : RLS et contrôles actifs. */
export async function asUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
  const d = await driver()
  return d.transaction(async (tx) => {
    await tx.query(
      `select set_config('request.jwt.claims', $1, true),
              set_config('request.jwt.claim.sub', $2, true)`,
      [JSON.stringify({ sub: userId, role: "authenticated" }), userId],
    )
    await tx.query("set local role authenticated")
    return fn(tx)
  })
}

/** Requêtes d'un visiteur sans compte (FAQ publique) : rôle anon. */
export async function asAnon<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const d = await driver()
  return d.transaction(async (tx) => {
    await tx.query("set local role anon")
    return fn(tx)
  })
}

/**
 * Requêtes du serveur lui-même, sans utilisateur : réservé à la connexion
 * (vérifier un mot de passe dans auth.users) et aux tâches planifiées.
 * Jamais appelé avec une donnée venue du navigateur sans contrôle.
 */
export async function asService<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const d = await driver()
  return d.transaction(async (tx) => {
    // Sur Supabase, pgcrypto vit dans le schéma « extensions ».
    await tx.query("set local search_path = public, extensions")
    return fn(tx)
  })
}

// ---------------------------------------------------------------------------
// Erreurs
// ---------------------------------------------------------------------------

export type DbErrorKind = "denied" | "invalid" | "unavailable" | "unknown"

export class AppError extends Error {
  constructor(
    public kind: DbErrorKind,
    message: string,
  ) {
    super(message)
  }
}

/**
 * Traduit une erreur PostgreSQL en message montrable. Les fonctions SQL
 * d'Engagement lèvent des messages écrits pour l'utilisateur (codes P0001,
 * 22023) ; tout le reste est journalisé côté serveur et remplacé par un
 * message générique, sans détail technique.
 */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  const e = error as { code?: string; message?: string }
  if (e?.code === "42501") return new AppError("denied", e.message ?? "Accès refusé.")
  if (e?.code === "P0001" || e?.code === "22023") return new AppError("invalid", e.message ?? "")
  if (e?.code === "ECONNREFUSED" || e?.code === "57P01" || e?.code === "08006") {
    console.error("[base] indisponible", error)
    return new AppError("unavailable", "")
  }
  console.error("[base] erreur inattendue", error)
  return new AppError("unknown", "")
}
