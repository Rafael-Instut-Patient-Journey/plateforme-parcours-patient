import { Clock, Ellipsis, LogIn, Timer } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useChangeStatus } from "../../../api/reception";
import type { Appointment } from "../../../api/scheduling";
import { paths } from "@/lib/paths";
import { Button } from "../../../components/forms/Button";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { formatMinutes, formatTime } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { minutesBetween } from "../../../lib/time";
import type { StatusAction } from "./board";

type Props = { appointment: Appointment; actions: StatusAction[] };

/** A finished, missed or cancelled appointment: read at a glance, with its undo tucked behind "⋯". */
export function ClosedAppointmentCard({ appointment: a, actions }: Props) {
  const { t } = useTranslation();
  const change = useChangeStatus();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const detail = a.cancel_reason
    ? t(`labels.cancelReason.${a.cancel_reason}`)
    : a.arrived_at
      ? t("board.arrivedAt", { time: formatTime(a.arrived_at) })
      : null;

  return (
    <li
      className="grid min-w-0 gap-3 rounded-card border border-border bg-card px-4 py-3.5 shadow-card"
      data-status={a.status}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <StatusBadge status={a.status} />
        <Badge variant="tag" className="tabular-nums">
          <Timer strokeWidth={2} aria-hidden="true" />
          {formatMinutes(minutesBetween(a.starts_at, a.ends_at))}
        </Badge>
        {actions.length > 0 && (
          <Button
            variant="quiet"
            size="icon-sm"
            className="ml-auto text-muted-foreground aria-expanded:text-foreground"
            aria-label={`${t("board.moreOptions")} · ${a.patient_name}`}
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => setOpen(!open)}
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-3">
        <Avatar className="size-11" aria-hidden="true">
          <AvatarFallback className="font-semibold">{initials(a.patient_name)}</AvatarFallback>
        </Avatar>
        <div className="grid min-w-0 gap-0.5">
          <Link
            className="truncate rounded-sm text-base font-semibold text-foreground decoration-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href={paths.reception.patient(a.patient_id)}
          >
            {a.patient_name}
          </Link>
          <span className="truncate text-sm text-muted-foreground">
            {t("board.with", { name: a.professional_name })}
          </span>
        </div>
      </div>

      {a.note && <p className="rounded-md bg-muted px-3 py-1.5 text-sm text-muted-foreground break-words">{a.note}</p>}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-dashed border-border-strong pt-3 text-sm text-muted-foreground tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Clock size={14} strokeWidth={2} aria-hidden="true" />
          {formatTime(a.starts_at)} – {formatTime(a.ends_at)}
        </span>
        {detail && (
          <span className="inline-flex items-center gap-1.5">
            {a.arrived_at && !a.cancel_reason && <LogIn size={14} strokeWidth={2} aria-hidden="true" />}
            {detail}
          </span>
        )}
      </div>

      {open && (
        <div id={menuId} className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <Button
              key={action.status}
              variant="secondary"
              size="sm"
              pending={change.isPending && change.variables.status === action.status}
              disabled={change.isPending}
              onClick={() => change.mutate({ appointmentId: a.id, status: action.status })}
            >
              {t(action.label)}
              <span className="sr-only"> · {a.patient_name}</span>
            </Button>
          ))}
        </div>
      )}
      {change.isError && <FieldError>{t("board.statusFailed")}</FieldError>}
    </li>
  );
}
