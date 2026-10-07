import type { AppointmentStatus, Institute } from "@/generated/prisma/enums";
import type { CurrentUser } from "@/modules/auth/types";
import type { WaitingRoomView } from "./types";

export type VisitInput = {
  id: string;
  startsAt: Date;
  motive: string;
  status: AppointmentStatus;
  arrivedAt: Date | null;
  calledAt: Date | null;
  startedAt: Date | null;
  doctorId: string;
  patient: { id: string; firstName: string; lastName: string; institute: Institute };
  doctor: { id: string; name: string };
};

const minutes = (from: Date, to: Date) => (to.getTime() - from.getTime()) / 60_000;

/** Pure projection of today's visits into the live waiting-room view. */
export function buildWaitingRoomView(
  visits: VisitInput[],
  user: CurrentUser,
  now: Date,
): WaitingRoomView {
  const mayAct = (doctorId: string) => user.role === "SECRETARIAT" || doctorId === user.id;
  const name = (v: VisitInput) => `${v.patient.firstName} ${v.patient.lastName}`;

  const waiting = visits
    .filter((v) => v.status === "ARRIVED" && v.arrivedAt)
    .sort((a, b) => a.arrivedAt!.getTime() - b.arrivedAt!.getTime())
    .map((v) => ({
      appointmentId: v.id,
      patientId: v.patient.id,
      patientName: name(v),
      institute: v.patient.institute,
      doctorId: v.doctor.id,
      doctorName: v.doctor.name,
      motive: v.motive,
      startsAt: v.startsAt.toISOString(),
      arrivedAt: v.arrivedAt!.toISOString(),
      canCall: user.role !== "PATIENT" && mayAct(v.doctorId),
    }));

  const inConsultation = visits
    .filter((v) => v.status === "IN_CONSULTATION" && v.startedAt)
    .sort((a, b) => a.startedAt!.getTime() - b.startedAt!.getTime())
    .map((v) => ({
      appointmentId: v.id,
      patientId: v.patient.id,
      patientName: name(v),
      doctorId: v.doctor.id,
      doctorName: v.doctor.name,
      startedAt: v.startedAt!.toISOString(),
      canFinish: user.role !== "PATIENT" && mayAct(v.doctorId),
    }));

  const waits = visits
    .filter((v) => v.arrivedAt && v.calledAt)
    .map((v) => minutes(v.arrivedAt!, v.calledAt!));
  const currentWaits = visits
    .filter((v) => v.status === "ARRIVED" && v.arrivedAt)
    .map((v) => minutes(v.arrivedAt!, now));

  return {
    generatedAt: now.toISOString(),
    waiting,
    inConsultation,
    stats: {
      waitingCount: waiting.length,
      inConsultationCount: inConsultation.length,
      seenToday: visits.filter((v) => v.calledAt).length,
      averageWaitTodayMinutes: waits.length
        ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length)
        : null,
      longestCurrentWaitMinutes: currentWaits.length ? Math.round(Math.max(...currentWaits)) : null,
    },
  };
}
