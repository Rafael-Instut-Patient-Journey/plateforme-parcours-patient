import { revalidatePath } from "next/cache"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"
import { requireProfile } from "@/lib/auth"
import type { ActionResult, AppRole, Profile } from "@/lib/types"
import { toAppError } from "./db"

/**
 * Enveloppe commune des actions serveur : profil vérifié, erreurs de la base
 * traduites en message montrable, pages rafraîchies après une écriture.
 * Une action ne renvoie jamais de détail technique au navigateur.
 */
export async function runAction<T>(
  roles: AppRole[],
  fn: (profile: Profile) => Promise<T>,
  options: { revalidate?: string[]; success?: string | ((value: T) => string) } = {},
): Promise<ActionResult> {
  const t = dictionaries[await getLang()]
  try {
    const profile = await requireProfile(roles)
    const value = await fn(profile)
    for (const path of options.revalidate ?? []) revalidatePath(path, "layout")
    const message = typeof options.success === "function" ? options.success(value) : options.success
    return { ok: true, message, data: value }
  } catch (error) {
    // redirect() lève une erreur que Next doit recevoir telle quelle.
    if (error && typeof error === "object" && "digest" in error && String((error as { digest: unknown }).digest).startsWith("NEXT_")) {
      throw error
    }
    const e = toAppError(error)
    if (e.kind === "denied") return { ok: false, message: t.errors.denied }
    if (e.kind === "invalid" && e.message) return { ok: false, message: e.message }
    if (e.kind === "unavailable") return { ok: false, message: t.errors.unavailable }
    return { ok: false, message: t.errors.generic }
  }
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
