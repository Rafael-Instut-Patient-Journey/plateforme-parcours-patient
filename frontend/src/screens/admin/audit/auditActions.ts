// Plain names for the audit trail's action codes ("patient.read", "care_team.assign.denied"…).
// The codes are written by the backend services; this list follows them. A code that is not
// listed keeps showing as its code, so a new action is never hidden, only less readable.

const KNOWN = [
  "appointment.arrived",
  "appointment.availability",
  "appointment.cancel",
  "appointment.cancelled",
  "appointment.create",
  "appointment.done",
  "appointment.in_session",
  "appointment.list",
  "appointment.no_show",
  "appointment.note",
  "appointment.reschedule",
  "appointment.scheduled",
  "assessment.read",
  "assessment.record",
  "audit.read",
  "care_team.assign",
  "care_team.read",
  "care_team.remove",
  "group_session.attendance",
  "group_session.cancel",
  "group_session.create",
  "group_session.enroll",
  "group_session.list",
  "group_session.read",
  "group_session.unenroll",
  "message.read",
  "message.send",
  "pathway.close",
  "pathway.final",
  "pathway.intake",
  "pathway.list",
  "pathway.milestone",
  "pathway.need",
  "pathway.need.list",
  "pathway.need.resolve",
  "pathway.open",
  "pathway.read",
  "pathway.review",
  "patient.clinical.read",
  "patient.clinical.update",
  "patient.create",
  "patient.list",
  "patient.read",
  "patient.update",
  "planning.read",
  "questionnaire.due.read",
  "questionnaire.quality_of_life",
  "questionnaire.read",
  "questionnaire.satisfaction",
  "reception",
  "reception.call_backs.read",
  "reception.read",
  "session_evaluation.due.read",
  "session_evaluation.patient",
  "session_evaluation.practitioner",
  "session_evaluation.rate",
  "session_evaluation.read",
  "task.create",
  "task.delete",
  "task.list",
  "task.update",
  "user.create",
] as const;

type KnownAction = (typeof KNOWN)[number];
/** The locale key of a known action: its code with dots turned into underscores. */
export type ActionLabelKey = KnownAction extends infer A extends string ? Underscored<A> : never;
type Underscored<S extends string> = S extends `${infer Head}.${infer Tail}` ? `${Head}_${Underscored<Tail>}` : S;

const DENIED = ".denied";

export type ReadAction = {
  /** The code as recorded, shown beside the label for precision. */
  code: string;
  denied: boolean;
  /** The key under `audit.actions` naming it, or null for a code this list doesn't know yet. */
  labelKey: ActionLabelKey | null;
};

export function readAction(code: string): ReadAction {
  const denied = code.endsWith(DENIED);
  const base = denied ? code.slice(0, -DENIED.length) : code;
  const known = (KNOWN as readonly string[]).includes(base);
  return { code, denied, labelKey: known ? (base.replaceAll(".", "_") as ActionLabelKey) : null };
}
