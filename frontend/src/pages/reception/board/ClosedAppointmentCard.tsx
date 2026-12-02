import { Ban, CircleCheck, Clock, Ellipsis, LogIn, Timer, UserX, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useChangeStatus } from "../../../api/reception";
import type { Appointment } from "../../../api/scheduling";
import { paths } from "../../../app/paths";
import { Button } from "../../../components/forms/Button";
import { formatMinutes, formatTime } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { minutesBetween } from "../../../lib/time";
import type { StatusAction } from "./board";

const STATUS_ICON: Partial<Record<Appointment["status"], LucideIcon>> = {
  done: CircleCheck,
  no_show: UserX,
  cancelled: Ban,
};

type Props = { appointment: Appointment; actions: StatusAction[] };

/** A finished, missed or cancelled appointment: read at a glance, with its undo tucked behind "⋯". */
export function ClosedAppointmentCard({ appointment: a, actions }: Props) {
  const { t } = useTranslation();
  const change = useChangeStatus();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const StatusIcon = STATUS_ICON[a.status] ?? CircleCheck;
  const detail = a.cancel_reason
    ? t(`labels.cancelReason.${a.cancel_reason}`)
    : a.arrived_at
      ? t("board.arrivedAt", { time: formatTime(a.arrived_at) })
      : null;

  return (
    <li className="rf-closed-card" data-status={a.status}>
      <div className="rf-closed-card__top">
        <span className="rf-meta-chip rf-meta-chip--status">
          <StatusIcon size={14} strokeWidth={2} aria-hidden="true" />
          {t(`labels.status.${a.status}`)}
        </span>
        <span className="rf-meta-chip">
          <Timer size={14} strokeWidth={2} aria-hidden="true" />
          {formatMinutes(minutesBetween(a.starts_at, a.ends_at))}
        </span>
        {actions.length > 0 && (
          <button
            type="button"
            className="rf-icon-btn"
            aria-label={`${t("board.moreOptions")} · ${a.patient_name}`}
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            onClick={() => setOpen(!open)}
          >
            <Ellipsis size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="rf-closed-card__who">
        <span className="rf-avatar" aria-hidden="true">
          {initials(a.patient_name)}
        </span>
        <div className="rf-closed-card__names">
          <Link className="rf-closed-card__name" to={paths.reception.patient(a.patient_id)}>
            {a.patient_name}
          </Link>
          <span className="rf-closed-card__with">{t("board.with", { name: a.professional_name })}</span>
        </div>
      </div>

      {a.note && <p className="rf-closed-card__note">{a.note}</p>}

      <div className="rf-closed-card__foot">
        <span>
          <Clock size={14} strokeWidth={2} aria-hidden="true" />
          {formatTime(a.starts_at)} – {formatTime(a.ends_at)}
        </span>
        {detail && (
          <span>
            {a.arrived_at && !a.cancel_reason && <LogIn size={14} strokeWidth={2} aria-hidden="true" />}
            {detail}
          </span>
        )}
      </div>

      {open && (
        <div id={menuId} className="rf-closed-card__menu">
          {actions.map((action) => (
            <Button
              key={action.status}
              variant="secondary"
              className="rf-btn--compact"
              pending={change.isPending && change.variables.status === action.status}
              disabled={change.isPending}
              onClick={() => change.mutate({ appointmentId: a.id, status: action.status })}
            >
              {t(action.label)}
              <span className="rf-visually-hidden"> · {a.patient_name}</span>
            </Button>
          ))}
        </div>
      )}
      {change.isError && (
        <p className="rf-field__error" role="alert">
          {t("board.statusFailed")}
        </p>
      )}
    </li>
  );
}
