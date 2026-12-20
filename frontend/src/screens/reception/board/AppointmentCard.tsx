import type { TFunction } from "i18next";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { ApiError } from "../../../api/core/client";
import { useChangeStatus } from "../../../api/reception";
import type { Appointment } from "../../../api/scheduling";
import { AppointmentKindTag } from "../../../components/appointments/AppointmentKindTag";
import { ManageAppointment } from "../../../components/appointments/ManageAppointment";
import { Button } from "../../../components/forms/Button";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { cn } from "cn";
import { formatMinutes, formatTime } from "../../../lib/format";
import { minutesBetween } from "../../../lib/time";
import { paths } from "@/lib/paths";
import { LONG_WAIT_MINUTES, minutesLate, type StatusAction } from "./board";

type Props = {
  appointment: Appointment;
  now: Date;
  /** Today's board: waiting times and lateness count. Other days show none. */
  live: boolean;
  /** The steps reception can record from here (see `actionsFor`). */
  actions: StatusAction[];
  /** Move, cancel and annotate: off in the closed lists (done, no-show, cancelled). */
  manageable?: boolean;
  /** A row inside today's board lanes; otherwise a standalone card in a grid (other days). */
  row?: boolean;
  /** The confirmed room, when rooms are allocated. */
  room?: string;
};

/** One appointment on the board: who, when, how long they've waited, and the next step. */
export function AppointmentCard({ appointment: a, now, live, actions, manageable, row = false, room }: Props) {
  // One status change per card: clicks on two cards never cancel each other's progress.
  const { t } = useTranslation();
  const change = useChangeStatus();
  const signal = live ? timeSignal(a, now, t) : null;
  const steps = a.kind === "phone" ? phoneSteps(actions) : actions;
  // Move, cancel and note stay one click away so the board reads as names and next steps.
  const [managing, setManaging] = useState(false);
  const manageId = useId();
  // With a "more" menu, only the main next step stays on the card; undos live in the menu.
  const visible = manageable ? steps.filter((action) => action.primary) : steps;
  const tucked = manageable ? steps.filter((action) => !action.primary) : [];
  // No step to record (a day still to come): move, cancel and note go straight on the card.
  const direct = manageable && steps.length === 0;
  const hasMenu = manageable && !direct;

  const buttons = (list: StatusAction[]) =>
    list.map((action) => (
      <Button
        key={action.status}
        variant={action.primary ? "primary" : "secondary"}
        size="sm"
        className="max-lg:h-11 max-lg:px-4"
        pending={change.isPending && change.variables.status === action.status}
        disabled={change.isPending}
        onClick={() => change.mutate({ appointmentId: a.id, status: action.status })}
      >
        {t(action.label)}
        <span className="sr-only"> · {a.patient_name}</span>
      </Button>
    ));

  // Rows span the lane: time, person, what the clock says and the next step on one line; notes and menus below.
  const full = row ? "lg:col-span-12" : undefined;

  return (
    <li
      data-status={a.status}
      data-attention={signal?.attention || undefined}
      className={cn(
        "grid min-w-0 gap-2",
        row
          ? "py-3.5 lg:grid-cols-12 lg:items-center lg:gap-x-5 lg:gap-y-2"
          : "rounded-card border border-border bg-card p-4 shadow-card transition-colors hover:border-border-strong",
        !row && signal?.attention && "border-warning",
      )}
    >
      {/* Wide rows: this wrapper dissolves (contents) so time and clock badge each take their own column. */}
      <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1", row && "lg:contents")}>
        <span
          className={cn(
            "font-heading text-sm font-semibold text-foreground tabular-nums",
            row && "lg:col-span-2 lg:row-start-1 lg:text-base",
          )}
        >
          {formatTime(a.starts_at)}
          <span className={cn("font-normal text-muted-foreground", row && "lg:block lg:text-sm")}>
            <span className={cn(row && "lg:hidden")}> – </span>
            {formatTime(a.ends_at)}
          </span>
        </span>
        {signal && (
          <Badge
            variant={signal.tone}
            className={cn(
              "whitespace-normal",
              signal.attention && "font-semibold",
              row && "lg:col-span-3 lg:col-start-7 lg:row-start-1 lg:justify-self-start",
            )}
          >
            {signal.text}
          </Badge>
        )}
      </div>
      <div
        className={cn(
          "flex min-w-0 flex-col gap-0.5 break-words",
          row && "lg:col-span-4 lg:col-start-3 lg:row-start-1",
        )}
      >
        <span className="text-base leading-snug font-semibold">
          <Link
            className="rounded-sm text-foreground decoration-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={paths.reception.patient(a.patient_id)}
          >
            {a.patient_name}
          </Link>
        </span>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>
            {t("board.with", { name: a.professional_name })}
            {room && ` · ${room}`}
            {a.cancel_reason && ` · ${t(`labels.cancelReason.${a.cancel_reason}`)}`}
          </span>
          <AppointmentKindTag kind={a.kind} />
        </p>
      </div>
      {a.note && (
        <p className={cn("rounded-md bg-muted px-3 py-2 text-sm leading-normal break-words", full)}>
          <span className="sr-only">{t("board.notePrefix")}</span>
          {a.note}
        </p>
      )}
      {change.isError && <FieldError className={full}>{statusErrorMessage(change.error, t)}</FieldError>}
      {direct && (
        <div className={full}>
          <ManageAppointment appointment={a} />
        </div>
      )}
      {(visible.length > 0 || hasMenu) && (
        <div
          className={cn(
            "flex flex-wrap items-center gap-2 pt-2",
            row && "lg:col-span-3 lg:justify-end lg:pt-0",
            // Notes and errors sit between the person and the buttons on small screens only.
            row && "lg:row-start-1 lg:col-start-10",
          )}
        >
          {buttons(visible)}
          {hasMenu && (
            <Button
              variant="quiet"
              size="sm"
              className={row ? undefined : "ml-auto"}
              aria-expanded={managing}
              aria-controls={managing ? manageId : undefined}
              onClick={() => setManaging(!managing)}
            >
              {managing ? t("board.fewerOptions") : t("board.moreOptions")}
              <span className="sr-only"> · {a.patient_name}</span>
            </Button>
          )}
        </div>
      )}
      {managing && (
        <div id={manageId} className={cn("mt-2 flex flex-col gap-2 border-t border-border pt-2", full)}>
          {tucked.length > 0 && <div className="flex flex-wrap items-center gap-2">{buttons(tucked)}</div>}
          <ManageAppointment appointment={a} />
        </div>
      )}
    </li>
  );
}

/**
 * A phone session has no check-in at the desk (the API refuses one): where the board would
 * offer "Arrivé", it offers starting the call or closing it, and the undo of a started call
 * goes back to scheduled rather than to the waiting room.
 */
export function phoneSteps(actions: StatusAction[]): StatusAction[] {
  return actions.flatMap((action): StatusAction[] => {
    if (action.status !== "arrived") return [action];
    if (action.primary) {
      return [
        { status: "in_session", label: "board.action.startCall", primary: true },
        { status: "done", label: "board.action.finished" },
      ];
    }
    return [{ status: "scheduled", label: "board.action.undoCall" }];
  });
}

function statusErrorMessage(error: Error, t: TFunction): string {
  return error instanceof ApiError && error.status === 409 ? t("board.statusConflict") : t("board.statusFailed");
}

/** What the clock says about this appointment, if anything worth reading at a glance. */
type Signal = { text: string; attention: boolean; tone: "info" | "warning" | "neutral" };

function timeSignal(a: Appointment, now: Date, t: TFunction): Signal | null {
  if (a.status === "arrived" && a.arrived_at) {
    const waited = minutesBetween(a.arrived_at, now);
    return {
      text: t("board.waitingFor", { duration: formatMinutes(waited) }),
      attention: waited >= LONG_WAIT_MINUTES,
      // An ordinary wait is information; only a long one asks for attention.
      tone: waited >= LONG_WAIT_MINUTES ? "warning" : "info",
    };
  }
  if (a.status === "in_session" && a.called_in_at) {
    return {
      text: t("board.inSessionFor", { duration: formatMinutes(minutesBetween(a.called_in_at, now)) }),
      attention: false,
      tone: "neutral",
    };
  }
  // The patient said from their phone that they're here: reception confirms with "Arrivé".
  if (a.status === "scheduled" && a.patient_reported_at) {
    return {
      text: t("board.reportedArrival", { time: formatTime(a.patient_reported_at) }),
      attention: false,
      tone: "info",
    };
  }
  // Nobody is expected at the desk for a phone session, so it is never "late" here.
  const late = a.kind === "phone" ? 0 : minutesLate(a, now);
  if (late > 0) return { text: t("board.late", { duration: formatMinutes(late) }), attention: true, tone: "warning" };
  return null;
}
