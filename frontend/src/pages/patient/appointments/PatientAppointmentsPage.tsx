import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useMyAppointments } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatTime, formatWeekday } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { MyGroupSessions } from "./MyGroupSessions";
import { RateSessions } from "./RateSessions";

export function PatientAppointmentsPage() {
  const { t } = useTranslation();
  const appointments = useMyAppointments();

  return (
    <div className="rf-readable-page">
      <PageHeader title={t("patientAppointments.title")} />
      <QueryState
        query={appointments}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("patientAppointments.empty"),
          children: <p className="rf-lead">{t("patientAppointments.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <section className="rf-section rf-stack" aria-label={t("patientAppointments.title")}>
            <p className="rf-muted">{t("patientAppointments.intro")}</p>
            <div className="rf-appointment-list">
              {list.map((a) => (
                <div key={a.id} className="rf-appointment-list__row">
                  <div className="rf-appointment-list__date">
                    <CalendarDays size={20} strokeWidth={1.7} aria-hidden="true" />
                    <div>
                      <strong className="rf-capitalize">{formatWeekday(a.starts_at)}</strong>
                      <span className="rf-muted">
                        {formatTime(a.starts_at)} – {formatTime(a.ends_at)}
                      </span>
                    </div>
                  </div>
                  <div>
                    <strong>{a.professional_name}</strong>
                    <span className="rf-muted">{t("patientHome.appointmentLabel")}</span>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </section>
        )}
      </QueryState>
      <MyGroupSessions />
      <RateSessions />
    </div>
  );
}

// React Router loads a lazy route's component from this export.
export { PatientAppointmentsPage as Component };
