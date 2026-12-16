import type { Lang } from "./i18n"

// Dates affichées à l'heure de Paris, quel que soit le fuseau du serveur.
const TZ = "Europe/Paris"
const LOCALE: Record<Lang, string> = { fr: "fr-FR", en: "en-GB" }

function toDate(value: string | Date): Date {
  // Une date seule (« 2026-12-09 ») est lue à midi pour ne pas changer de jour.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(`${value}T12:00:00Z`)
  return new Date(value)
}

export function fmtDate(lang: Lang, value: string | Date | null | undefined, style: "short" | "long" = "short"): string {
  if (!value) return ""
  const options: Intl.DateTimeFormatOptions =
    style === "long"
      ? { day: "numeric", month: "long", year: "numeric", timeZone: TZ }
      : { day: "numeric", month: "short", year: "numeric", timeZone: TZ }
  return new Intl.DateTimeFormat(LOCALE[lang], options).format(toDate(value))
}

export function fmtDay(lang: Lang, value: string | Date | null | undefined): string {
  if (!value) return ""
  return new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(
    toDate(value),
  )
}

export function fmtTime(lang: Lang, value: string | Date | null | undefined): string {
  if (!value) return ""
  return new Intl.DateTimeFormat(LOCALE[lang], { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(toDate(value))
}

export function fmtDateTime(lang: Lang, value: string | Date | null | undefined): string {
  if (!value) return ""
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(toDate(value))
}

/** Jour calendaire à Paris (« 2026-12-17 ») : regroupe des horaires par jour. */
export function dayKey(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: TZ }).format(toDate(value))
}

export function fmtMonth(lang: Lang, value: string | Date): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { month: "short", year: "2-digit", timeZone: TZ }).format(toDate(value))
}

export function fmtNumber(lang: Lang, value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value)) return ""
  return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value)
}

/** Nombre de jours entiers entre aujourd'hui et une date (négatif = passé). */
export function daysFromNow(value: string | Date): number {
  const d = toDate(value)
  const today = new Date()
  const a = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
  const b = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  return Math.round((a - b) / 86_400_000)
}

/** Date du jour + n jours, au format AAAA-MM-JJ (champs <input type="date">). */
export function isoDatePlus(days: number): string {
  const d = new Date(Date.now() + days * 86_400_000)
  return d.toISOString().slice(0, 10)
}

export function initials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}
