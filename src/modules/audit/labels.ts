/** Audited actions (PLAN.md §11): logins, file consultations, exports and sensitive writes. */
export const AUDIT_ACTIONS = {
  LOGIN: "Connexion",
  PATIENT_FILE_VIEW: "Consultation d'un dossier patient",
  RESPONSE_VIEW: "Consultation d'une réponse à un questionnaire",
  PATIENT_CREATE: "Création d'un patient",
  PATIENT_UPDATE: "Modification d'un dossier patient",
  PATIENT_ARCHIVE: "Archivage d'un patient",
  PATIENT_RESTORE: "Restauration d'un patient",
  MEASURE_CREATE: "Saisie d'une mesure",
  NOTE_CREATE: "Saisie d'un compte rendu",
  PATIENT_REPORT: "Édition d'un rapport patient",
  CARE_TEAM_ADD: "Ajout d'un soignant à l'équipe de soin",
  CARE_TEAM_REMOVE: "Retrait d'un soignant de l'équipe de soin",
  CHARTER_RECORD: "Enregistrement de la charte patient",
  REFERRAL_CREATE: "Enregistrement d'une demande d'entrée",
  REFERRAL_DECISION: "Décision sur une demande d'entrée",
  HDJ_SCHEDULE: "Planification d'un hôpital de jour",
  HDJ_CONVOKE: "Convocation à l'hôpital de jour",
  REVIEW_RECORD: "Saisie d'un bilan d'évaluation",
  PATHWAY_UPDATE: "Modification d'un parcours",
  APPOINTMENT_CREATE: "Prise de rendez-vous",
  APPOINTMENT_NO_SHOW: "Absence enregistrée",
  APPOINTMENT_CANCEL: "Annulation d'un rendez-vous",
  APPOINTMENT_REASSIGN: "Réaffectation d'un rendez-vous",
  QUESTIONNAIRE_SEND: "Envoi d'un questionnaire",
  QUESTIONNAIRE_PUBLISH: "Publication d'un questionnaire",
  RESPONSE_SUBMIT: "Réponse d'un patient à un questionnaire",
  FAQ_UPDATE: "Modification de la FAQ publiée",
  ABSENCE_CONFIRM: "Confirmation après une absence",
  RECALL_UPDATE: "Suivi d'un patient à rappeler",
  DOCUMENT_UPLOAD: "Dépôt d'un document",
  DOCUMENT_VIEW: "Consultation d'un document",
  RESEARCH_EXPORT: "Export anonymisé pour la recherche",
  MESSAGES_VIEW: "Consultation de la messagerie d'un patient",
  MESSAGE_SEND: "Envoi d'un message",
  RCT_ITEM_ADD: "Inscription en concertation",
  RCT_ITEM_REMOVE: "Retrait de l'ordre du jour de la concertation",
  RCT_DECISION: "Décision de concertation",
  USER_CREATE: "Création d'un compte utilisateur",
  PATIENT_LIST_EXPORT: "Export de la liste des patients",
  AUDIT_EXPORT: "Export du journal d'audit",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

export const AUDIT_ACTION_KEYS = Object.keys(AUDIT_ACTIONS) as AuditAction[];

/** What an entry points to. Anything about a patient points to the patient record. */
export type AuditEntityType =
  "Patient" | "User" | "AuditLog" | "Referral" | "Research" | "Questionnaire" | "Faq";

export function isAuditAction(value: unknown): value is AuditAction {
  return typeof value === "string" && Object.hasOwn(AUDIT_ACTIONS, value);
}
