import type { Dict } from "@/lib/i18n"
import type { AppRole } from "@/lib/types"

export type IconName =
  | "home"
  | "questionnaires"
  | "cares"
  | "charter"
  | "help"
  | "today"
  | "patients"
  | "alerts"
  | "calls"
  | "indicators"
  | "faq"
  | "catalogue"
  | "rules"
  | "journal"
  | "appointments"
  | "messages"
  | "accounts"

export type NavItem = {
  href: string
  label: string
  icon: IconName
  exact?: boolean
  /** Sur mobile, rangé dans le menu du compte plutôt que dans la barre du bas. */
  secondary?: boolean
  /** Éléments en attente (messages non lus). */
  badge?: number
}

export type Space = "moi" | "cordi" | "thera" | "desk" | "admin"

export function spaceFor(role: AppRole): Space {
  if (role === "patient") return "moi"
  if (role === "coordinator") return "cordi"
  if (role === "practitioner") return "thera"
  if (role === "secretary") return "desk"
  return "admin"
}

/** Navigation par rôle : au plus cinq entrées principales, pour tenir sur une rangée mobile. */
export function navFor(role: AppRole, t: Dict, unread = 0): NavItem[] {
  switch (role) {
    case "patient":
      return [
        { href: "/portail", label: t.nav.home, icon: "home", exact: true },
        { href: "/portail/rendez-vous", label: t.nav.appointments, icon: "appointments" },
        { href: "/portail/messages", label: t.nav.messages, icon: "messages", badge: unread },
        { href: "/portail/questionnaire", label: t.nav.questionnaires, icon: "questionnaires" },
        { href: "/portail/soins", label: t.nav.cares, icon: "cares" },
        { href: "/portail/charte", label: t.nav.charter, icon: "charter", secondary: true },
        { href: "/portail/faq", label: t.nav.help, icon: "help", secondary: true },
      ]
    case "secretary":
      return [
        { href: "/coordination", label: t.nav.today, icon: "today", exact: true },
        { href: "/coordination/patients", label: t.nav.patients, icon: "patients" },
        { href: "/coordination/relances", label: t.nav.calls, icon: "calls" },
        { href: "/coordination/comptes", label: t.nav.accounts, icon: "accounts" },
      ]
    case "coordinator":
    case "practitioner":
      return [
        { href: "/coordination", label: t.nav.today, icon: "today", exact: true },
        {
          href: "/coordination/patients",
          label: role === "practitioner" ? t.nav.myPatients : t.nav.patients,
          icon: "patients",
        },
        { href: "/coordination/messages", label: t.nav.messages, icon: "messages", badge: unread },
        { href: "/coordination/alertes", label: t.nav.alerts, icon: "alerts" },
        { href: "/coordination/relances", label: t.nav.calls, icon: "calls" },
        { href: "/coordination/indicateurs", label: t.nav.indicators, icon: "indicators", secondary: true },
      ]
    case "admin":
      return [
        { href: "/admin", label: t.nav.indicators, icon: "indicators", exact: true },
        { href: "/admin/comptes", label: t.nav.accounts, icon: "accounts" },
        { href: "/admin/faq", label: t.nav.faq, icon: "faq" },
      ]
  }
}
