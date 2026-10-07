import type { Institute } from "@/generated/prisma/enums";

/** JSON shape served by GET /api/waiting-room (dates as ISO strings). */
export type WaitingEntry = {
  appointmentId: string;
  patientId: string;
  patientName: string;
  institute: Institute;
  doctorId: string;
  doctorName: string;
  motive: string;
  startsAt: string;
  arrivedAt: string;
  /** Current user may call this patient (own patient, or secretariat). */
  canCall: boolean;
};

export type ConsultationEntry = {
  appointmentId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  startedAt: string;
  canFinish: boolean;
};

export type WaitingRoomView = {
  generatedAt: string;
  waiting: WaitingEntry[];
  inConsultation: ConsultationEntry[];
  stats: {
    waitingCount: number;
    inConsultationCount: number;
    seenToday: number;
    averageWaitTodayMinutes: number | null;
    longestCurrentWaitMinutes: number | null;
  };
};
