"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"
import { verifyPassword } from "@/lib/auth"
import { asService, toAppError } from "@/lib/server/db"
import { endSession, startSession } from "@/lib/server/session"

export type LoginState = { error: string | null; email: string }

// Limite les essais : 5 échecs par adresse et par poste en 10 minutes.
// En mémoire du serveur : suffisant pour un seul serveur ; à remplacer par
// le limiteur de Supabase Auth en production.
const WINDOW_MS = 10 * 60 * 1000
const MAX_FAILURES = 5
type Bucket = { failures: number; first: number }
const g = globalThis as typeof globalThis & { __loginBuckets?: Map<string, Bucket> }
const buckets = (g.__loginBuckets ??= new Map())

function bucketKey(email: string, ip: string) {
  return `${email.toLowerCase()}|${ip}`
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const t = dictionaries[await getLang()]
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  if (!email || !password) return { error: t.auth.missing, email }
  if (email.length > 254 || password.length > 200) return { error: t.auth.invalid, email }

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"
  const key = bucketKey(email, ip)
  const bucket = buckets.get(key)
  if (bucket && Date.now() - bucket.first < WINDOW_MS && bucket.failures >= MAX_FAILURES) {
    return { error: t.auth.tooMany, email }
  }

  let userId: string | null
  try {
    userId = await verifyPassword(email, password)
  } catch (error) {
    const e = toAppError(error)
    return { error: e.kind === "unavailable" ? t.errors.unavailable : t.errors.generic, email }
  }

  if (!userId) {
    const fresh = !bucket || Date.now() - bucket.first >= WINDOW_MS
    buckets.set(key, fresh ? { failures: 1, first: Date.now() } : { ...bucket!, failures: bucket!.failures + 1 })
    // Message volontairement vague : ne pas révéler si l'adresse existe.
    return { error: t.auth.invalid, email }
  }

  buckets.delete(key)
  await asService((tx) =>
    tx.query(`insert into engagement.audit_log (actor_id, action, entity, entity_id) values ($1, 'sign_in', 'session', $1)`, [
      userId,
    ]),
  ).catch(() => {})
  await startSession(userId)
  redirect("/")
}

export async function signOut() {
  await endSession()
  redirect("/connexion")
}
