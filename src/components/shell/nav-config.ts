import {
  Activity,
  Armchair,
  CalendarCheck,
  ClipboardList,
  House,
  LayoutDashboard,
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
    { href: "/patient/profil", label: "Profil", icon: UserRound },
  ],
  medecin: [
    { href: "/medecin", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    { href: "/medecin/patients", label: "Mes patients", icon: Users },
  ],
  secretariat: [
    { href: "/secretariat", label: "Accueil du jour", icon: CalendarCheck, exact: true },
    { href: "/secretariat/salle-attente", label: "Salle d'attente", icon: Armchair },
    { href: "/secretariat/patients", label: "Patients", icon: Users },
    { href: "/secretariat/questionnaires", label: "Questionnaires", icon: ClipboardList },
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
