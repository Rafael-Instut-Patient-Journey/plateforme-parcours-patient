import { redirect } from "next/navigation"
import { cache } from "react"
import { asService, asUser } from "@/lib/server/db"
import { sessionUserId } from "@/lib/server/session"
import type { AppRole, Profile } from "@/lib/types"

/**
 * Profil du compte connecté. Le rôle est lu en base (sous RLS, au nom de
 * l'utilisateur), jamais dans un cookie ou un champ caché : un rôle qui vient
 * du navigateur se falsifie. Mis en cache pour la durée d'une requête.
 */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const userId = await sessionUserId()
  if (!userId) return null
  const rows = await asUser(userId, (tx) =>
    tx.query<Profile>(
      `select id, role, full_name, patient_id, is_active
       from engagement.profiles where id = $1`,
      [userId],
    ),
  )
  return rows[0] ?? null
})

/** Idem, mais redirige si l'accès n'est pas autorisé. */
export async function requireProfile(autorises?: AppRole[]): Promise<Profile> {
  const profile = await getProfile()
  if (!profile) redirect("/connexion")
  if (!profile.is_active) redirect("/connexion?erreur=inactif")
  if (autorises && !autorises.includes(profile.role)) redirect("/")
  return profile
}

/**
 * Vérifie un couple e-mail / mot de passe contre auth.users. Le hachage est
 * bcrypt, le format de Supabase Auth : la même vérification marche sur la
 * base locale et sur Supabase. Quand l'adresse n'existe pas, on calcule quand
 * même un hachage, pour que le temps de réponse ne révèle rien.
 */
export async function verifyPassword(email: string, password: string): Promise<string | null> {
  return asService(async (tx) => {
    const rows = await tx.query<{ id: string; ok: boolean }>(
      `select u.id,
              u.encrypted_password = crypt($2, u.encrypted_password) as ok
       from auth.users u
       join engagement.profiles p on p.id = u.id and p.is_active
       where lower(u.email) = lower($1) and u.encrypted_password is not null`,
      [email, password],
    )
    if (!rows[0]) {
      await tx.query(`select crypt($1, gen_salt('bf', 8))`, [password])
      return null
    }
    if (!rows[0].ok) return null
    await tx.query(`update auth.users set last_sign_in_at = now() where id = $1`, [rows[0].id])
    return rows[0].id
  })
}

export type InvitationStatus = "valid" | "used" | "expired" | "revoked" | "unknown"

/** État d'un lien de création de compte. Ouvrir la page ne change rien en base. */
export async function checkInvitation(token: string): Promise<{ status: InvitationStatus; email?: string | null }> {
  if (!/^[0-9a-f]{64}$/.test(token)) return { status: "unknown" }
  return asService(async (tx) => {
    const [row] = await tx.query<{ r: { status: InvitationStatus; email?: string | null } }>(
      `select engagement.check_invitation($1) as r`,
      [token],
    )
    return row!.r
  })
}

/** Crée le compte du patient. Toutes les vérifications sont faites en base. */
export async function activateAccount(token: string, birthDate: string, email: string, password: string) {
  return asService(async (tx) => {
    const [row] = await tx.query<{ r: { status: string; user_id?: string } }>(
      `select engagement.activate_account($1, $2::date, $3, $4) as r`,
      [token, birthDate, email, password],
    )
    return row!.r
  })
}
