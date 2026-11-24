import type {
  AppointmentMode,
  RecallChannel,
  RecallOutcome,
  RecallReason,
} from "@/generated/prisma/enums";

export const RECALL_REASON_LABELS: Record<RecallReason, string> = {
  ABSENCE: "Absence sans prévenir",
  INJOIGNABLE: "Injoignable",
  RDV_A_FIXER: "Rendez-vous à fixer",
  AUTRE: "Autre",
};

export const RECALL_CHANNEL_LABELS: Record<RecallChannel, string> = {
  APPEL: "Appel",
  SMS: "SMS",
  EMAIL: "E-mail",
};

export const RECALL_OUTCOME_LABELS: Record<RecallOutcome, string> = {
  JOINT: "Patient joint",
  MESSAGE_LAISSE: "Message laissé",
  INJOIGNABLE: "Pas de réponse",
};

export const APPOINTMENT_MODE_LABELS: Record<AppointmentMode, string> = {
  SUR_PLACE: "Sur place",
  TELEPHONE: "Par téléphone",
};

export const RECALL_REASONS = Object.keys(RECALL_REASON_LABELS) as RecallReason[];
export const RECALL_CHANNELS = Object.keys(RECALL_CHANNEL_LABELS) as RecallChannel[];
export const RECALL_OUTCOMES = Object.keys(RECALL_OUTCOME_LABELS) as RecallOutcome[];

export type PriorityLevel = "HAUTE" | "MOYENNE" | "BASSE";

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  HAUTE: "Priorité haute",
  MOYENNE: "Priorité moyenne",
  BASSE: "Priorité basse",
};
