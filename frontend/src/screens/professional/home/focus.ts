import type { Appointment } from "../../../api/scheduling";
import { instituteDate } from "../../../lib/time";
import { FINISHED } from "../schedule/agenda";

/**
 * What "Ma journée" puts first. A consultation in session wins, even when it runs past its planned
 * end; otherwise the next one that hasn't ended, today or later; otherwise, when today's
 * consultations are all closed, the last one of the day; otherwise nothing.
 */
export type Focus =
  | { kind: "current"; appointment: Appointment; then?: Appointment }
  | { kind: "next"; appointment: Appointment }
  | { kind: "dayDone"; last: Appointment }
  | { kind: "none" };

export function focusOf(appointments: Appointment[], now: Date, today: string): Focus {
  const sorted = [...appointments].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const upcoming = sorted.filter(
    (a) => !FINISHED.has(a.status) && a.status !== "in_session" && new Date(a.ends_at) > now,
  );
  const current = sorted.find((a) => a.status === "in_session");
  if (current) return { kind: "current", appointment: current, then: upcoming.find((a) => a !== current) };
  if (upcoming.length > 0) return { kind: "next", appointment: upcoming[0] };
  const todays = sorted.filter((a) => instituteDate(a.starts_at) === today && a.status !== "cancelled");
  if (todays.length > 0 && todays.every((a) => FINISHED.has(a.status))) {
    return { kind: "dayDone", last: todays[todays.length - 1] };
  }
  return { kind: "none" };
}

/** The consultation the timeline marks "À suivre": the next one, not the one in session. */
export function upNextId(focus: Focus): string | undefined {
  if (focus.kind === "current") return focus.then?.id;
  if (focus.kind === "next") return focus.appointment.id;
  return undefined;
}
