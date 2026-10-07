import type { AppointmentStatus, Institute } from "@/generated/prisma/enums";

export const INSTITUTE_LABELS: Record<Institute, string> = {
  RAFAEL: "Institut Rafaël",
  HARTMANN: "Institut Hartmann",
};

export const INSTITUTE_SHORT: Record<Institute, string> = {
  RAFAEL: "Rafaël",
  HARTMANN: "Hartmann",
};

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: "Prévu",
  ARRIVED: "En salle d'attente",
  IN_CONSULTATION: "En consultation",
  DONE: "Terminé",
  NO_SHOW: "Absent",
  CANCELLED: "Annulé",
};
