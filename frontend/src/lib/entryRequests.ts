// Entry requests (a patient's way into the Institute, up to the day-hospital assessment) as the
// reception and coordination screens show them. The allowed steps come from the API
// (`next_statuses`); nothing here decides what a request may become.
import type { EntryRequest, EntryRoute, EntryStatus } from "../api/patients";
import { formatDate } from "./format";
import { i18n } from "../i18n";

export const ENTRY_ROUTES: readonly EntryRoute[] = [
  "institute_oncologist",
  "partner_physician",
  "partner_institute",
  "website",
];

/** Statuses of a request still on its way; the others are closed. */
export const OPEN_STATUSES: readonly EntryStatus[] = ["received", "awaiting_commission", "hdj_planned"];

export function isOpen(request: EntryRequest): boolean {
  return OPEN_STATUSES.includes(request.status);
}

// The words carry the meaning; the tint only reinforces it.
export const STATUS_VARIANT: Record<EntryStatus, "neutral" | "info" | "success"> = {
  received: "info",
  awaiting_commission: "neutral",
  hdj_planned: "info",
  pathway_started: "success",
  declined: "neutral",
  withdrawn: "neutral",
};

/** What happens next for this request, in words: "Planifier l’HDJ", "HDJ le 12 décembre 2026"… */
export function nextStep(request: EntryRequest): string {
  switch (request.status) {
    case "received":
      return request.route === "website" ? i18n.t("intake.next.toCommission") : i18n.t("intake.next.planHdj");
    case "awaiting_commission":
      return i18n.t("intake.next.commission");
    case "hdj_planned":
      return request.hdj_date ? i18n.t("intake.next.hdjOn", { date: formatDate(request.hdj_date) }) : "";
    case "pathway_started":
      return i18n.t("intake.next.started");
    default:
      return i18n.t("intake.next.closed");
  }
}

/** The label of a step offered to move a request on, as a verb. */
export function actionLabel(request: EntryRequest, status: EntryStatus): string {
  if (status === "hdj_planned" && request.status === "hdj_planned") return i18n.t("intake.action.replan");
  if (status === "received") return i18n.t("intake.status.received");
  return i18n.t(`intake.action.${status}`);
}
