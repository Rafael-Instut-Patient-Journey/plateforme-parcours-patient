import type { AppointmentStatus } from "@/generated/prisma/enums";

/**
 * Visit state machine (PLAN.md §4). The timestamps it sets feed the waiting
 * time indicators: wait = calledAt − arrivedAt.
 *
 *   SCHEDULED ──CHECK_IN──▶ ARRIVED ──CALL──▶ IN_CONSULTATION ──FINISH──▶ DONE
 *       │   ◀─UNDO_CHECK_IN─┘ │
 *       ├──NO_SHOW──▶ NO_SHOW  │
 *       └──CANCEL───▶ CANCELLED ◀┘
 */
export type VisitEvent = "CHECK_IN" | "UNDO_CHECK_IN" | "CALL" | "FINISH" | "NO_SHOW" | "CANCEL";

export const VISIT_TRANSITIONS: Record<
  VisitEvent,
  { from: readonly AppointmentStatus[]; to: AppointmentStatus }
> = {
  CHECK_IN: { from: ["SCHEDULED"], to: "ARRIVED" },
  UNDO_CHECK_IN: { from: ["ARRIVED"], to: "SCHEDULED" },
  CALL: { from: ["ARRIVED"], to: "IN_CONSULTATION" },
  FINISH: { from: ["IN_CONSULTATION"], to: "DONE" },
  NO_SHOW: { from: ["SCHEDULED"], to: "NO_SHOW" },
  CANCEL: { from: ["SCHEDULED", "ARRIVED"], to: "CANCELLED" },
};

export type VisitPatch = {
  status: AppointmentStatus;
  arrivedAt?: Date | null;
  calledAt?: Date | null;
  startedAt?: Date | null;
  endedAt?: Date | null;
};

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: AppointmentStatus,
    readonly event: VisitEvent,
  ) {
    super(`Transition ${event} impossible depuis ${from}`);
    this.name = "InvalidTransitionError";
  }
}

export function canApply(status: AppointmentStatus, event: VisitEvent): boolean {
  return VISIT_TRANSITIONS[event].from.includes(status);
}

/** Returns the fields to update, or throws when the transition is not allowed. */
export function applyVisitEvent(
  status: AppointmentStatus,
  event: VisitEvent,
  now: Date,
): VisitPatch {
  if (!canApply(status, event)) throw new InvalidTransitionError(status, event);
  const to = VISIT_TRANSITIONS[event].to;
  switch (event) {
    case "CHECK_IN":
      return { status: to, arrivedAt: now };
    case "UNDO_CHECK_IN":
      return { status: to, arrivedAt: null };
    case "CALL":
      return { status: to, calledAt: now, startedAt: now };
    case "FINISH":
      return { status: to, endedAt: now };
    case "NO_SHOW":
    case "CANCEL":
      return { status: to };
  }
}

/** User-facing message when a transition is refused. */
export const TRANSITION_ERRORS: Record<VisitEvent, string> = {
  CHECK_IN: "Ce rendez-vous ne peut plus être enregistré comme arrivé.",
  UNDO_CHECK_IN: "Ce patient n'est plus en salle d'attente.",
  CALL: "Ce patient n'est plus en salle d'attente (déjà appelé ?).",
  FINISH: "Cette consultation n'est pas en cours.",
  NO_SHOW: "Seul un rendez-vous prévu peut être marqué absent.",
  CANCEL: "Ce rendez-vous ne peut plus être annulé.",
};
