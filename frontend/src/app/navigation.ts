import type { ParseKeys } from "i18next";
import {
  Armchair,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  CircleHelp,
  ClipboardList,
  Flag,
  House,
  ListChecks,
  MessageCircle,
  PhoneCall,
  Route,
  ScrollText,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "../api/identity_access";
import { paths } from "./paths";

/** `label` is a translation key: menus are translated where they are shown. */
type NavItem = { to: string; label: ParseKeys; icon: LucideIcon };

// The FAQ is written for patients; staff still reach the public page by its address.
const FAQ: NavItem = { to: paths.faq, label: "nav.faq", icon: CircleHelp };
const TASKS: NavItem = { to: paths.tasks, label: "nav.tasks", icon: ListChecks };
const GROUPS = (to: string): NavItem => ({ to, label: "nav.groups", icon: UsersRound });

/** Menu per role. */
export const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  patient: [
    { to: paths.patient.home, label: "nav.patientHome", icon: House },
    { to: paths.patient.appointments, label: "nav.patientAppointments", icon: CalendarDays },
    { to: paths.patient.pathway, label: "nav.patientPathway", icon: Route },
    { to: paths.patient.questionnaires, label: "nav.patientQuestionnaires", icon: ClipboardList },
    { to: paths.patient.messages, label: "nav.patientMessages", icon: MessageCircle },
    FAQ,
  ],
  secretary: [
    { to: paths.reception.board, label: "nav.receptionBoard", icon: Armchair },
    { to: paths.reception.planning, label: "nav.planning", icon: CalendarRange },
    GROUPS(paths.reception.groups),
    { to: paths.reception.patients, label: "nav.receptionPatients", icon: Users },
    { to: paths.reception.callBacks, label: "nav.receptionCallBacks", icon: PhoneCall },
    TASKS,
  ],
  professional: [
    { to: paths.pro.home, label: "nav.staffHome", icon: House },
    { to: paths.pro.schedule, label: "nav.proSchedule", icon: CalendarClock },
    { to: paths.pro.patients, label: "nav.proPatients", icon: Users },
    TASKS,
    GROUPS(paths.pro.groups),
    { to: paths.pro.dashboard, label: "nav.dashboard", icon: ChartColumn },
  ],
  coordinator: [
    { to: paths.pro.home, label: "nav.staffHome", icon: House },
    { to: paths.pro.schedule, label: "nav.proSchedule", icon: CalendarClock },
    { to: paths.pro.patients, label: "nav.proPatients", icon: Users },
    { to: paths.pro.pathways, label: "nav.proPathways", icon: Route },
    { to: paths.pro.needs, label: "nav.proNeeds", icon: Flag },
    TASKS,
    { to: paths.pro.planning, label: "nav.planning", icon: CalendarRange },
    GROUPS(paths.pro.groups),
    { to: paths.pro.dashboard, label: "nav.dashboard", icon: ChartColumn },
  ],
  admin: [
    { to: paths.admin.accounts, label: "nav.adminAccounts", icon: UserCog },
    { to: paths.admin.faq, label: "nav.adminFaq", icon: CircleHelp },
    { to: paths.admin.audit, label: "nav.adminAudit", icon: ScrollText },
    { to: paths.admin.dashboard, label: "nav.dashboard", icon: ChartColumn },
  ],
};

/** Where each role lands after logging in: the first item of its menu. */
export function homeFor(role: Role): string {
  return NAV_BY_ROLE[role][0].to;
}
