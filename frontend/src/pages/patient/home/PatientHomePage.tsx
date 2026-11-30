import { CalendarDays, ClipboardList, MessageCircle, Route } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useMe } from "../../../api/identity_access";
import { useMyPathways } from "../../../api/pathways";
import { useDueQuestionnaires, useMyScores } from "../../../api/questionnaires";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "../../../app/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { ActionRow } from "../../../components/home/ActionRow";
import { TodayHeader } from "../../../components/home/TodayHeader";
import { formatChange, formatDate, formatNumber, formatTime, formatWeekday } from "../../../lib/format";

const TREND_MONTHS = 6;

function NextAppointment({ appointment }: { appointment: Appointment | undefined }) {
  const { t } = useTranslation();
  return (
    <section className="rf-hero" aria-labelledby="next-title">
      <p id="next-title" className="rf-hero__label">
        {t("patientHome.nextTitle")}
        <CalendarDays size={20} strokeWidth={1.75} aria-hidden="true" />
      </p>
      {appointment ? (
        <>
          <p className="rf-hero__title rf-capitalize">{formatWeekday(appointment.starts_at)}</p>
          <p className="rf-hero__meta">
            {t("patientHome.nextMeta", {
              start: formatTime(appointment.starts_at),
              end: formatTime(appointment.ends_at),
              name: appointment.professional_name,
            })}
          </p>
          <Link to={paths.patient.appointments} className="rf-btn">
            {t("patientHome.allAppointments")}
          </Link>
        </>
      ) : (
        <>
          <p className="rf-hero__title">{t("patientHome.noAppointments")}</p>
          <Link to={paths.patient.messages} className="rf-btn rf-btn--secondary">
            {t("patientHome.askTeam")}
          </Link>
        </>
      )}
    </section>
  );
}

function QualityOfLife() {
  const { t } = useTranslation();
  const scores = useMyScores();
  return (
    <section className="rf-panel" aria-labelledby="score-title">
      <h2 id="score-title" className="rf-title">
        {t("patientHome.scoreTitle")}
      </h2>
      <QueryState query={scores} empty={{ isEmpty: (list) => list.length === 0, title: t("patientHome.scoreEmpty") }}>
        {(list) => {
          const latest = list[list.length - 1];
          const recent = list.slice(-TREND_MONTHS);
          return (
            <>
              <p className="rf-score">
                <span className="rf-score__value">{formatNumber(latest.score)}</span>
                <span className="rf-muted">{t("patientHome.outOf100")}</span>
              </p>
              {recent.length > 1 && (
                <div className="rf-trend" aria-hidden="true">
                  {recent.map((s) => (
                    <span key={s.period} className="rf-trend__bar" style={{ height: `${Math.max(s.score, 4)}%` }} />
                  ))}
                </div>
              )}
              <p className="rf-muted">
                {latest.change === null
                  ? t("patientHome.scoreFirst")
                  : t("patientHome.changeSinceLastMonth", { change: formatChange(latest.change) })}
              </p>
            </>
          );
        }}
      </QueryState>
    </section>
  );
}

/** A patient's home: the next appointment first, then what is waiting for them, gently. */
export function PatientHomePage() {
  const { t } = useTranslation();
  const me = useMe();
  const due = useDueQuestionnaires();
  const appointments = useMyAppointments();
  const pathways = useMyPathways();
  const firstName = me.data?.full_name.split(" ")[0];
  const current = pathways.data?.[0];
  const hasDue = (due.data?.length ?? 0) > 0;

  return (
    <>
      <TodayHeader
        documentTitle={t("patientHome.title")}
        greeting={firstName ? t("patientHome.greeting", { name: firstName }) : t("patientHome.title")}
        summary={hasDue ? t("patientHome.summaryDue") : t("patientHome.summary")}
      />

      <div className="rf-home">
        <div className="rf-home__main">
          <QueryState query={appointments}>{(list) => <NextAppointment appointment={list[0]} />}</QueryState>

          <section className="rf-home-section" aria-labelledby="for-you">
            <h2 id="for-you" className="rf-title">
              {t("patientHome.forYou")}
            </h2>
            <ul className="rf-rows">
              {hasDue && (
                <ActionRow
                  to={paths.patient.questionnaires}
                  icon={ClipboardList}
                  title={t("patientHome.dueTitle")}
                  detail={t("patientHome.dueText")}
                />
              )}
              <ActionRow
                to={paths.patient.pathway}
                icon={Route}
                title={t("patientHome.pathwayTitle")}
                detail={
                  current
                    ? t("patientHome.pathwayDetail", {
                        name: current.coordinator_name,
                        date: formatDate(current.opened_at),
                      })
                    : t("patientHome.pathwayNotStarted")
                }
              />
              <ActionRow
                to={paths.patient.messages}
                icon={MessageCircle}
                title={t("patientHome.messagesTitle")}
                detail={t("patientHome.messagesDetail")}
              />
            </ul>
          </section>
        </div>

        <aside className="rf-home__aside" aria-label={t("patientHome.asideLabel")}>
          <QualityOfLife />
        </aside>
      </div>
    </>
  );
}

// React Router loads a lazy route's component from this export.
export { PatientHomePage as Component };
