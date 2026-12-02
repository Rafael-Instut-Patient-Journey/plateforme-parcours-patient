import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useMe, usePermissions } from "../../api/identity_access";
import { usePatientAppointments, type Appointment } from "../../api/scheduling";
import { ManageAppointment } from "../appointments/ManageAppointment";
import { QueryState } from "../feedback/QueryState";
import { StatusBadge } from "../feedback/StatusBadge";
import { BookingForm } from "../forms/BookingForm";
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

/**
 * A patient's appointments. Coordinators and reception book, move, cancel and annotate any of
 * them; a practitioner books follow-ups with themselves and manages their own sessions.
 */
export function AppointmentsSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const appointments = usePatientAppointments(patientId);
  const can = usePermissions();
  const me = useMe().data;
  const ownSessions = can.manageOwnSessions && me !== undefined;
  const canBook = can.bookAppointments || ownSessions;
  const canManage = (a: Appointment) => can.bookAppointments || (ownSessions && a.professional_id === me.id);

  return (
    <section className="mb-8" aria-labelledby="appointments-title">
      <h2 id="appointments-title" className="mb-4 text-lg font-semibold tracking-tight">
        {t("appointments.title")}
      </h2>
      {canBook && (
        <details className="group mb-2 rounded-card border border-border bg-card transition-colors open:border-border-strong mb-8">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-semibold [&::-webkit-details-marker]:hidden">
            {t("appointments.book")}
            <ChevronDown
              className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="px-5 pb-5">
            <BookingForm
              patientId={patientId}
              practitioner={ownSessions && !can.bookAppointments ? { id: me.id, name: me.full_name } : undefined}
            />
          </div>
        </details>
      )}
      <QueryState query={appointments} empty={{ isEmpty: (list) => list.length === 0, title: t("appointments.empty") }}>
        {(list) => {
          const { upcoming, history } = splitAppointments(list, new Date());
          return (
            <>
              <h3 className="mb-2 text-xs font-semibold">{t("appointments.upcoming")}</h3>
              {upcoming.length === 0 ? (
                <p className="mb-8 text-sm text-muted-foreground">{t("appointments.noUpcoming")}</p>
              ) : (
                <ul className="mb-8 flex flex-col gap-3">
                  {upcoming.map((a) => (
                    <AppointmentItem key={a.id} appointment={a} manageable={canManage(a)} />
                  ))}
                </ul>
              )}
              {history.length > 0 && (
                <details className="group mb-2 rounded-card border border-border bg-card transition-colors open:border-border-strong">
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 font-semibold [&::-webkit-details-marker]:hidden text-sm tracking-wide uppercase">
                    {t("appointments.history", { count: history.length })}
                    <ChevronDown
                      className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <ul className="flex flex-col gap-3 px-5 pb-5">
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
    </section>
  );
}

function AppointmentItem({ appointment: a, manageable }: { appointment: Appointment; manageable: boolean }) {
  const { t } = useTranslation();
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-card border border-border bg-card p-4 transition-colors hover:border-border-strong">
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
