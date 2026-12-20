import type { Schemas } from "../../../api/core/client";
import type { Appointment, AppointmentKind } from "../../../api/scheduling";
import { instituteDate, instituteToday } from "../../../lib/time";

type GroupSession = Schemas["GroupSessionOut"];

/**
 * An appointment or a group class, as the patient lives it: someone to meet at a given time.
 * The two come from different endpoints; the patient's agenda shows them together.
 */
export type Encounter = {
  id: string;
  kind: "individual" | "group";
  /** The class's name for a group session, the practitioner's discipline ("Sophrologie") for an
   * appointment; null when the practitioner has no discipline on file. */
  title: string | null;
  /** On site or by phone. Group classes happen at the Institute. */
  mode: AppointmentKind;
  professionalId: string;
  professionalName: string;
  startsAt: string;
  endsAt: string;
  /** An individual appointment's status; a group session is only "scheduled" or "cancelled". */
  status: Appointment["status"];
  /** The patient can still move or cancel it from their space (an appointment, a day ahead). */
  patientCanChange: boolean;
};

/** Appointments and group sessions in one list, earliest first. */
export function toEncounters(appointments: Appointment[], sessions: GroupSession[] = []): Encounter[] {
  return [
    ...appointments.map((a): Encounter => ({
      id: a.id,
      kind: "individual",
      title: a.professional_discipline ?? null,
      mode: a.kind,
      professionalId: a.professional_id,
      professionalName: a.professional_name,
      startsAt: a.starts_at,
      endsAt: a.ends_at,
      status: a.status,
      patientCanChange: a.patient_can_change,
    })),
    ...sessions.map((s): Encounter => ({
      id: s.id,
      kind: "group",
      title: s.title,
      mode: "on_site",
      professionalId: s.professional_id,
      professionalName: s.professional_name,
      startsAt: s.starts_at,
      endsAt: s.ends_at,
      status: s.status,
      patientCanChange: false,
    })),
  ].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

export function isCancelled(encounter: Encounter): boolean {
  return encounter.status === "cancelled";
}

/** Whole days from today (at the Institute) to the day the encounter starts: 0 today, 1 tomorrow. */
export function daysUntil(startsAt: string, today = instituteToday()): number {
  const day = Date.parse(`${instituteDate(startsAt)}T12:00:00Z`);
  return Math.round((day - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

/** Encounters grouped by their day at the Institute ("2026-12-07"), in order. */
export function groupByDay(encounters: Encounter[]): [string, Encounter[]][] {
  const days = new Map<string, Encounter[]>();
  for (const encounter of encounters) {
    const day = instituteDate(encounter.startsAt);
    days.set(day, [...(days.get(day) ?? []), encounter]);
  }
  return [...days];
}

/** The anchor of an encounter on the appointments page, so the home can link straight to it. */
export function encounterAnchor(id: string): string {
  return `rdv-${id}`;
}
