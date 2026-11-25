import {
  Armchair,
  CalendarCheck,
  CalendarRange,
  ChartLine,
  CircleHelp,
  FlaskConical,
  Gauge,
  MessagesSquare,
  Hospital,
  Inbox,
  ClipboardList,
  House,
  LayoutDashboard,
  PhoneCall,
  Route,
  ScrollText,
  UserCog,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Area } from "@/modules/auth/roles";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Match the exact path only (used for space home pages). */
  exact?: boolean;
  /** Shorter label for the mobile tab bar. */
  short?: string;
  /** Left out of the mobile tab bar (five entries at most), still linked elsewhere. */
  tabbar?: false;
};

export const NAV: Record<Area, NavItem[]> = {
  patient: [
    { href: "/patient", label: "Accueil", icon: House, exact: true },
    { href: "/patient/parcours", label: "Mon parcours", short: "Parcours", icon: Route },
    { href: "/patient/messages", label: "Messages", icon: MessagesSquare },
    { href: "/patient/questionnaires", label: "Questionnaires", icon: ClipboardList },
    { href: "/patient/faq", label: "FAQ", icon: CircleHelp, tabbar: false },
    { href: "/patient/profil", label: "Profil", icon: UserRound },
  ],
  soignant: [
    { href: "/soignant", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    { href: "/soignant/patients", label: "Mes patients", icon: Users },
    { href: "/soignant/planning", label: "Mon planning", icon: CalendarRange },
    { href: "/soignant/messages", label: "Messages", icon: MessagesSquare },
    { href: "/soignant/concertation", label: "Concertation", icon: UsersRound },
    { href: "/soignant/experience", label: "Expérience patient", icon: ChartLine },
    { href: "/soignant/faq", label: "FAQ patients", icon: CircleHelp },
  ],
  coordination: [
    { href: "/coordination", label: "Tableau de bord", icon: LayoutDashboard, exact: true },
    { href: "/coordination/parcours", label: "Parcours", icon: Route },
    { href: "/coordination/planning", label: "Planning", icon: CalendarRange },
    { href: "/coordination/rappels", label: "À rappeler", icon: PhoneCall },
    { href: "/coordination/messages", label: "Messages", icon: MessagesSquare },
    { href: "/coordination/concertation", label: "Concertation", icon: UsersRound },
    { href: "/coordination/demandes", label: "Demandes d'entrée", icon: Inbox },
    { href: "/coordination/hdj", label: "Hôpital de jour", icon: Hospital },
    { href: "/coordination/patients", label: "Patients", icon: Users },
    { href: "/coordination/pilotage", label: "Pilotage", icon: Gauge },
    { href: "/coordination/experience", label: "Expérience patient", icon: ChartLine },
    { href: "/coordination/recherche", label: "Recherche", icon: FlaskConical },
    { href: "/coordination/faq", label: "FAQ patients", icon: CircleHelp },
  ],
  secretariat: [
    { href: "/secretariat", label: "Accueil du jour", icon: CalendarCheck, exact: true },
    { href: "/secretariat/salle-attente", label: "Salle d'attente", icon: Armchair },
    { href: "/secretariat/planning", label: "Planning", icon: CalendarRange },
    { href: "/secretariat/rappels", label: "À rappeler", icon: PhoneCall },
    { href: "/secretariat/demandes", label: "Demandes d'entrée", icon: Inbox },
    { href: "/secretariat/hdj", label: "Hôpital de jour", icon: Hospital },
    { href: "/secretariat/patients", label: "Patients", icon: Users },
    { href: "/secretariat/questionnaires", label: "Questionnaires", icon: ClipboardList },
    { href: "/secretariat/pilotage", label: "Pilotage", icon: Gauge },
    { href: "/secretariat/experience", label: "Expérience patient", icon: ChartLine },
    { href: "/secretariat/faq", label: "FAQ", icon: CircleHelp },
    { href: "/secretariat/utilisateurs", label: "Utilisateurs", icon: UserCog },
    { href: "/secretariat/journal", label: "Journal d'audit", icon: ScrollText },
  ],
};

export const AREA_LABELS: Record<Area, string> = {
  patient: "Espace patient",
  soignant: "Espace soignant",
  coordination: "Coordination",
  secretariat: "Secrétariat",
};

export function isActive(item: NavItem, pathname: string): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}
