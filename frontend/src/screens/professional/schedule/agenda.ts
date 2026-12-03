import type { Appointment, GroupSession } from "../../../api/scheduling";
import { addDays, instituteDate } from "../../../lib/time";

/** One entry of a practitioner's agenda: an individual consultation or a group session they lead. */
export type AgendaItem =
  | { kind: "individual"; id: string; startsAt: string; endsAt: string; appointment: Appointment }
  | { kind: "group"; id: string; startsAt: string; endsAt: string; session: GroupSession };

/** Statuses after which a consultation needs no more preparation. */
export const FINISHED = new Set<Appointment["status"]>(["done", "no_show", "cancelled"]);

/** Consultations and group sessions in one list, in time order. */
export function toAgenda(appointments: Appointment[], groups: GroupSession[] = []): AgendaItem[] {
  const items: AgendaItem[] = [
    ...appointments.map((a) => ({
      kind: "individual" as const,
      id: a.id,
      startsAt: a.starts_at,
      endsAt: a.ends_at,
      appointment: a,
    })),
    ...groups.map((s) => ({ kind: "group" as const, id: s.id, startsAt: s.starts_at, endsAt: s.ends_at, session: s })),
  ];
  return items.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** The items of one Institute day ("2026-12-03"). */
export function itemsOn(items: AgendaItem[], day: string): AgendaItem[] {
  return items.filter((item) => instituteDate(item.startsAt) === day);
}

/** Whether the item still takes place (cancelled ones stay visible but don't count). */
export function isActive(item: AgendaItem): boolean {
  return item.kind === "individual" ? item.appointment.status !== "cancelled" : item.session.status !== "cancelled";
}

/** The consultation to get ready for: the first one that hasn't ended or been closed. */
export function nextConsultation(appointments: Appointment[], now: Date): Appointment | undefined {
  return [...appointments]
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .find((a) => !FINISHED.has(a.status) && new Date(a.ends_at) > now);
}

/**
 * The days a week strip shows: Monday to Friday, plus Saturday or Sunday when something takes
 * place on them or when it is that day.
 */
export function weekDays(monday: string, items: AgendaItem[], today: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter(
    (day, i) => i < 5 || day === today || itemsOn(items, day).some(isActive),
  );
}

/** How many sessions take place on each day, for the strip's dots and labels. */
export function countByDay(items: AgendaItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items.filter(isActive)) {
    const day = instituteDate(item.startsAt);
    counts[day] = (counts[day] ?? 0) + 1;
  }
  return counts;
}
