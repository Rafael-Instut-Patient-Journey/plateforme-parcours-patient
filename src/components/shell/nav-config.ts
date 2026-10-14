import {
  Activity,
  Armchair,
  CalendarCheck,
  ChartLine,
  CircleHelp,
  ClipboardList,
  House,
  LayoutDashboard,
  ScrollText,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Area } from "@/modules/auth/roles";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Match the exact path only (used for space home pages). */
  exact?: boolean;
};

export const NAV: Record<Area, NavItem[]> = {
  patient: [
    { href: "/patient", label: "Accueil", icon: House, exact: true },
    { href: "/patient/suivi", label: "Mon suivi", icon: Activity },
    { href: "/patient/questionnaires", label: "Questionnaires", icon: ClipboardList },
    { href: "/patient/faq", label: "FAQ", icon: CircleHelp },
    { href: "/patient/profil", label: "Profil", icon: UserRound },
  ],
  medecin: [
    { href: "/medecin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    { href: "/medecin/patients", label: "Mes patients", icon: Users },
    { href: "/medecin/experience", label: "Expérience patient", icon: ChartLine },
    { href: "/medecin/faq", label: "FAQ patients", icon: CircleHelp },
  ],
  secretariat: [
    { href: "/secretariat", label: "Accueil du jour", icon: CalendarCheck, exact: true },
    { href: "/secretariat/salle-attente", label: "Salle d'attente", icon: Armchair },
    { href: "/secretariat/patients", label: "Patients", icon: Users },
    { href: "/secretariat/questionnaires", label: "Questionnaires", icon: ClipboardList },
    { href: "/secretariat/experience", label: "Expérience patient", icon: ChartLine },
    { href: "/secretariat/faq", label: "FAQ", icon: CircleHelp },
    { href: "/secretariat/utilisateurs", label: "Utilisateurs", icon: UserCog },
    { href: "/secretariat/journal", label: "Journal d'audit", icon: ScrollText },
  ],
};

export const AREA_LABELS: Record<Area, string> = {
  patient: "Espace patient",
  medecin: "Espace médecin",
  secretariat: "Secrétariat",
};

export function isActive(item: NavItem, pathname: string): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
