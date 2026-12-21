import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useMe, usePermissions } from "../../api/identity_access";
import { usePatientAppointments, type Appointment } from "../../api/scheduling";
import { ManageAppointment } from "../appointments/ManageAppointment";
import { QueryState } from "../feedback/QueryState";
import { StatusBadge } from "../feedback/StatusBadge";
import { BookingForm } from "../forms/BookingForm";
import { ActionSection } from "../layout/ActionSection";
import { formatTime, formatWeekday } from "../../lib/format";

/** Split into what's still ahead (soonest first) and the history (latest first). */
export function splitAppointments(list: Appointment[], now: Date) {
  const isAhead = (a: Appointment) => a.status !== "cancelled" && new Date(a.ends_at) >= now;
  const byStart = (a: Appointment, b: Appointment) => a.starts_at.localeCompare(b.starts_at);
  return {
    upcoming: list.filter(isAhead).sort(byStart),
    history: list
      .filter((a) => !isAhead(a))
      .sort(byStart)
      .reverse(),
  };
}

type Props = {
  patientId: string;
  /** The section's title when the page needs another one than "Rendez-vous". */
  title?: string;
  /** False on a page that has its own way to book. */
  booking?: boolean;
};

/**
 * A patient's appointments. Coordinators and reception book, move, cancel and annotate any of
 * them; a practitioner books follow-ups with themselves and manages their own sessions.
 */
export function AppointmentsSection({ patientId, title, booking = true }: Props) {
  const { t } = useTranslation();
  const appointments = usePatientAppointments(patientId);
  const can = usePermissions();
  const me = useMe().data;
  const ownSessions = can.manageOwnSessions && me !== undefined;
  const canBook = booking && (can.bookAppointments || ownSessions);
  const canManage = (a: Appointment) => can.bookAppointments || (ownSessions && a.professional_id === me.id);

  return (
    <ActionSection
      id="appointments-title"
      className="rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      title={title ?? t("appointments.title")}
      action={t("appointments.book")}
      form={
        canBook
          ? () => (
              <BookingForm
                patientId={patientId}
                practitioner={ownSessions && !can.bookAppointments ? { id: me.id, name: me.full_name } : undefined}
              />
            )
          : undefined
      }
    >
      <QueryState query={appointments} empty={{ isEmpty: (list) => list.length === 0, title: t("appointments.empty") }}>
        {(list) => {
          const { upcoming, history } = splitAppointments(list, new Date());
          return (
            <>
              {upcoming.length === 0 ? (
                <p className="text-muted-foreground">{t("appointments.noUpcoming")}</p>
              ) : (
                <ul className="divide-y divide-border" aria-label={t("appointments.upcoming")}>
                  {upcoming.map((a) => (
                    <AppointmentItem key={a.id} appointment={a} manageable={canManage(a)} />
                  ))}
                </ul>
              )}
              {history.length > 0 && (
                <details className="group -mb-2 border-t border-border pt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded-md text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    {t("appointments.history", { count: history.length })}
                    <ChevronDown
                      className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <ul className="divide-y divide-border pt-2">
                    {history.map((a) => (
                      <AppointmentItem key={a.id} appointment={a} manageable={false} />
                    ))}
                  </ul>
                </details>
              )}
            </>
          );
        }}
      </QueryState>
    </ActionSection>
  );
}

function AppointmentItem({ appointment: a, manageable }: { appointment: Appointment; manageable: boolean }) {
  const { t } = useTranslation();
  return (
    <li className="flex min-w-0 flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="inline-block font-bold tabular-nums first-letter:uppercase">
          {formatWeekday(a.starts_at)} · {formatTime(a.starts_at)}
        </span>
        <StatusBadge status={a.status} />
      </div>
      <p className="text-sm text-muted-foreground">
        {t("appointments.with", { name: a.professional_name })}
        {a.cancel_reason && ` · ${t(`labels.cancelReason.${a.cancel_reason}`)}`}
      </p>
      {a.note && (
        <p className="rounded-md bg-muted px-3 py-2 text-sm leading-normal break-words">
          <span className="sr-only">{t("appointments.notePrefix")}</span>
          {a.note}
        </p>
      )}
      {manageable && <ManageAppointment appointment={a} />}
    </li>
  );
}
