import { en } from "./en"
import { fr, type Dict } from "./fr"

export type Lang = "fr" | "en"
export type { Dict }

export const LANG_COOKIE = "lang"
export const dictionaries: Record<Lang, Dict> = { fr, en }

export function isLang(value: unknown): value is Lang {
  return value === "fr" || value === "en"
}

/**
 * Contenu institutionnel stocké en base dans les deux langues (title / title_en…) :
 * l'anglais s'il existe, sinon le français. Jamais de traduction automatique.
 */
export function pick(lang: Lang, frText: string | null | undefined, enText: string | null | undefined): string {
  if (lang === "en" && enText) return enText
  return frText ?? ""
}
