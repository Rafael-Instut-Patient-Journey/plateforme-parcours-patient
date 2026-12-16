// Session : un cookie httpOnly signé (HMAC-SHA256) qui porte l'identifiant
// de l'utilisateur et une expiration. Le serveur le vérifie à chaque requête ;
// le navigateur ne peut ni le lire (httpOnly) ni le falsifier (signature).
//
// Secret : SESSION_SECRET (obligatoire avec une base distante). En mode local
// seulement, un secret aléatoire est créé une fois dans .data/ (ignoré par
// git) : aucun secret n'est écrit dans le code.

import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { cookies } from "next/headers"
import { dbMode } from "./db"

export const SESSION_COOKIE = "engagement_session"
const MAX_AGE_SECONDS = 8 * 60 * 60

let cachedSecret: Buffer | undefined

function secret(): Buffer {
  if (cachedSecret) return cachedSecret
  const fromEnv = process.env.SESSION_SECRET
  if (fromEnv && fromEnv.length >= 32) {
    cachedSecret = Buffer.from(fromEnv)
    return cachedSecret
  }
  if (dbMode === "postgres") {
    throw new Error("SESSION_SECRET (32 caractères au moins) est obligatoire avec DATABASE_URL.")
  }
  const file = path.join(process.cwd(), ".data", "session-secret")
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, crypto.randomBytes(48).toString("base64url"), { mode: 0o600 })
  }
  cachedSecret = Buffer.from(fs.readFileSync(file, "utf8").trim())
  return cachedSecret
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url")
}

export function encodeSession(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS }),
  ).toString("base64url")
  return `${payload}.${sign(payload)}`
}

export function decodeSession(token: string | undefined): string | null {
  if (!token) return null
  const [payload, signature] = token.split(".")
  if (!payload || !signature) return null
  const expected = sign(payload)
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub?: string; exp?: number }
    if (!data.sub || !data.exp || data.exp < Date.now() / 1000) return null
    return /^[0-9a-f-]{36}$/i.test(data.sub) ? data.sub : null
  } catch {
    return null
  }
}

export async function startSession(userId: string) {
  const store = await cookies()
  store.set(SESSION_COOKIE, encodeSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function endSession() {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

export async function sessionUserId(): Promise<string | null> {
  const store = await cookies()
  return decodeSession(store.get(SESSION_COOKIE)?.value)
}
