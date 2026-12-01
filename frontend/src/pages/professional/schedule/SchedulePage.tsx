import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatTime, formatWeekday } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { addDays, instituteDateTime, instituteToday } from "../../../lib/time";
import { paths } from "../../../app/paths";

const DAYS_SHOWN = 7;
const REFRESH_MS = 60_000;

function thisWeek() {
  const today = instituteToday();
  return {
    start: instituteDateTime(today).toISOString(),
    end: instituteDateTime(addDays(today, DAYS_SHOWN)).toISOString(),
  };
}

function byDay(appointments: Appointment[]): [string, Appointment[]][] {
  const days = new Map<string, Appointment[]>();
  for (const a of appointments) {
    const day = formatWeekday(a.starts_at);
    days.set(day, [...(days.get(day) ?? []), a]);
  }
  return [...days];
}

export function SchedulePage() {
  const { t } = useTranslation();
  const [range] = useState(thisWeek);
  const appointments = useMyAppointments(range, REFRESH_MS);

  return (
    <div className="rf-readable-page">
      <PageHeader title={t("schedule.title")} />
      <QueryState query={appointments} empty={{ isEmpty: (list) => list.length === 0, title: t("schedule.empty") }}>
        {(list) =>
          byDay(list).map(([day, items]) => (
            <section key={day} className="rf-section" aria-label={day}>
              <h2 className="rf-title rf-capitalize">{day}</h2>
              <div className="rf-appointment-list rf-schedule-list">
                {items.map((a) => (
                  <div key={a.id} className="rf-appointment-list__row">
                    <div>
                      <strong>{formatTime(a.starts_at)}</strong>
                      <span className="rf-muted">{formatTime(a.ends_at)}</span>
                    </div>
                    <Link className="rf-link" to={paths.pro.patient(a.patient_id)}>
                      {a.patient_name}
                    </Link>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </section>
          ))
        }
      </QueryState>
    </div>
  );
}

export { SchedulePage as Component };
