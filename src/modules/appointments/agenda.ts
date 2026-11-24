import type { AppointmentMode, AppointmentStatus, Institute } from "@/generated/prisma/enums";
import type { AppointmentItem } from "./service";

/** JSON shape served by GET /api/agenda (dates as ISO strings). */
export type AgendaItem = {
  id: string;
  startsAt: string;
  motive: string;
  mode: AppointmentMode;
  status: AppointmentStatus;
  arrivedAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  patient: { id: string; firstName: string; lastName: string; institute: Institute };
  doctor: { id: string; name: string };
};

export function toAgendaItem(item: AppointmentItem): AgendaItem {
  return {
    id: item.id,
    startsAt: item.startsAt.toISOString(),
    motive: item.motive,
    mode: item.mode,
    status: item.status,
    arrivedAt: item.arrivedAt?.toISOString() ?? null,
    startedAt: item.startedAt?.toISOString() ?? null,
    endedAt: item.endedAt?.toISOString() ?? null,
    patient: item.patient,
    doctor: item.doctor,
  };
}
