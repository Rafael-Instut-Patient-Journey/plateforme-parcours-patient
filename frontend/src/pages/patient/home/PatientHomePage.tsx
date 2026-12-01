import { ArrowRight, CalendarDays, Check, ClipboardList, MessageCircle, Route } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useMe } from "../../../api/identity_access";
import type { Schemas } from "../../../api/core/client";
import { useMyPathways } from "../../../api/pathways";
import { useDueQuestionnaires } from "../../../api/questionnaires";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "../../../app/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { ActionRow } from "../../../components/home/ActionRow";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { TodayHeader } from "../../../components/home/TodayHeader";
import { formatDate, formatTime, formatWeekday } from "../../../lib/format";

function NextAppointment({ appointment }: { appointment: Appointment | undefined }) {
  const { t } = useTranslation();
  return (
    <section className="rf-hero" aria-labelledby="next-title">
      <div className="rf-hero__label">
        <h2 id="next-title">{t("patientHome.nextTitle")}</h2>
        <CalendarDays size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      {appointment ? (
        <>
          <h3 className="rf-hero__title">{t("patientHome.appointmentLabel")}</h3>
          <div className="rf-appointment-person">
            <span className="rf-avatar rf-avatar--lg" aria-hidden="true">
              {appointment.professional_name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0].toUpperCase())
                .join("")}
            </span>
            <div>
              <p className="rf-person-name">{t("patientHome.with", { name: appointment.professional_name })}</p>
              <p className="rf-muted">{t("patientHome.practitioner")}</p>
            </div>
          </div>
          <div className="rf-appointment-date">
            <CalendarDays size={23} strokeWidth={1.65} aria-hidden="true" />
            <div>
              <p className="rf-capitalize">{formatWeekday(appointment.starts_at)}</p>
              <p className="rf-muted">
                {formatTime(appointment.starts_at)} – {formatTime(appointment.ends_at)}
              </p>
            </div>
            <div className="rf-appointment-status">
              <StatusBadge status={appointment.status} />
            </div>
          </div>
          <Link to={paths.patient.appointments} className="rf-appointment-link">
            {t("patientHome.allAppointments")} <ArrowRight size={18} strokeWidth={1.7} aria-hidden="true" />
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

const MILESTONES = ["intake", "review", "final"] as const;

function PathwayPreview({ pathway }: { pathway: Schemas["PatientPathway"] | undefined }) {
  const { t } = useTranslation();
  const next = MILESTONES.find((kind) => !pathway?.milestones.some((milestone) => milestone.kind === kind));
  return (
    <section className="rf-hero rf-pathway-preview" aria-labelledby="pathway-preview-title">
      <div className="rf-hero__label">
        <h2 id="pathway-preview-title">{t("patientHome.pathwayTitle")}</h2>
        <Route size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      <h3 className="rf-hero__title">{t("patientHome.pathwayHeadline")}</h3>
      {pathway ? (
        <>
          <ol className="rf-care-steps">
            {MILESTONES.map((kind) => {
              const recorded = pathway.milestones.find((milestone) => milestone.kind === kind);
              const upcoming = !recorded && next === kind && pathway.status === "open";
              return (
                <li key={kind} data-state={recorded ? "complete" : upcoming ? "next" : "pending"}>
                  <span className="rf-care-steps__node" aria-hidden="true">
                    {recorded && <Check size={14} />}
                  </span>
                  <div>
                    <strong>{t(`labels.milestone.${kind}`)}</strong>
                    <span>
                      {recorded
                        ? formatDate(recorded.recorded_at)
                        : t(upcoming ? "patientHome.nextMilestone" : "patientHome.notRecorded")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="rf-muted rf-care-start">
            {t("patientHome.pathwayDetail", { name: pathway.coordinator_name, date: formatDate(pathway.opened_at) })}
          </p>
        </>
      ) : (
        <p className="rf-muted">{t("patientHome.pathwayNotStarted")}</p>
      )}
      <Link to={paths.patient.pathway} className="rf-appointment-link">
        {t("patientHome.viewPathway")} <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </section>
  );
}

function CareContacts({
  pathway,
  appointments,
}: {
  pathway: Schemas["PatientPathway"] | undefined;
  appointments: Appointment[];
}) {
  const { t } = useTranslation();
  const byPractitioner = new Map<string, Appointment>();
  for (const appointment of appointments) {
    const previous = byPractitioner.get(appointment.professional_id);
    if (!previous || appointment.starts_at < previous.starts_at)
      byPractitioner.set(appointment.professional_id, appointment);
  }
  const contacts = [
    ...(pathway
      ? [{ id: `coordinator-${pathway.id}`, name: pathway.coordinator_name, detail: t("patientPathway.coordinator") }]
      : []),
    ...[...byPractitioner.values()].slice(0, 3).map((appointment) => ({
      id: appointment.professional_id,
      name: appointment.professional_name,
      detail: t("patientHome.contactAppointment", { date: formatWeekday(appointment.starts_at) }),
    })),
  ];
  return (
    <div className="rf-panel rf-contact-panel">
      {contacts.length === 0 && <p className="rf-muted">{t("patientHome.contactsEmpty")}</p>}
      <ul className="rf-contact-list">
        {contacts.map(({ id, name, detail }) => (
          <li key={id} className="rf-appointment-person">
            <span className="rf-avatar" aria-hidden="true">
              {name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0].toUpperCase())
                .join("")}
            </span>
            <div>
              <p className="rf-person-name">{name}</p>
              <p className="rf-muted">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <Link to={paths.patient.messages} className="rf-appointment-link">
        {t("patientHome.contactTeam")} <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </div>
  );
}

export function PatientHomePage() {
  const { t } = useTranslation();
  const me = useMe();
  const due = useDueQuestionnaires();
  const appointments = useMyAppointments();
  const pathways = useMyPathways();
  const firstName = me.data?.full_name.split(" ")[0];
  const hasDue = (due.data?.length ?? 0) > 0;

  return (
    <>
      <TodayHeader
        documentTitle={t("patientHome.title")}
        greeting={firstName ? t("patientHome.greeting", { name: firstName }) : t("patientHome.title")}
        summary={hasDue ? t("patientHome.summaryDue") : t("patientHome.connectedSummary")}
      />
      <div className="rf-connected-home">
        <div className="rf-connected-grid">
          <QueryState query={pathways}>{(list) => <PathwayPreview pathway={list[0]} />}</QueryState>
          <QueryState query={appointments}>{(list) => <NextAppointment appointment={list[0]} />}</QueryState>
        </div>
        <div className="rf-connected-grid rf-connected-grid--lower">
          <section className="rf-connected-section" aria-labelledby="contacts-title">
            <h2 id="contacts-title" className="rf-title">
              {t("patientHome.contactsTitle")}
            </h2>
            <QueryState query={pathways}>
              {(list) => (
                <QueryState query={appointments}>
                  {(items) => <CareContacts pathway={list[0]} appointments={items} />}
                </QueryState>
              )}
            </QueryState>
          </section>
          <section className="rf-connected-section" aria-labelledby="for-you">
            <h2 id="for-you" className="rf-title">
              {t("patientHome.activityTitle")}
            </h2>
            <div className="rf-panel rf-activity-panel">
              <QueryState query={due}>
                {(list) =>
                  list.length > 0 ? (
                    <ul className="rf-rows">
                      <ActionRow
                        to={paths.patient.questionnaires}
                        icon={ClipboardList}
                        title={t("patientHome.dueTitle")}
                        detail={t("patientHome.dueText")}
                      />
                    </ul>
                  ) : null
                }
              </QueryState>
              <ul className="rf-rows">
                <ActionRow
                  to={paths.patient.messages}
                  icon={MessageCircle}
                  title={t("nav.patientMessages")}
                  detail={t("patientHome.messagesDetail")}
                />
              </ul>
              <section className="rf-connected-upcoming" aria-labelledby="upcoming-title">
                <h3 id="upcoming-title">{t("patientHome.laterTitle")}</h3>
                <QueryState query={appointments}>
                  {(list) =>
                    list.length > 1 ? (
                      <ul className="rf-upcoming__list">
                        {list.slice(1, 4).map((appointment) => (
                          <li key={appointment.id}>
                            <div className="rf-upcoming__date">
                              <CalendarDays size={20} aria-hidden="true" />
                            </div>
                            <div className="rf-upcoming__text">
                              <strong>{appointment.professional_name}</strong>
                              <span className="rf-muted rf-capitalize">
                                {formatWeekday(appointment.starts_at)} · {formatTime(appointment.starts_at)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="rf-muted">{t("patientHome.laterEmpty")}</p>
                    )
                  }
                </QueryState>
              </section>
              <Link to={paths.patient.appointments} className="rf-appointment-link">
                {t("patientHome.viewActivityAppointments")} <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

// React Router loads a lazy route's component from this export.
export { PatientHomePage as Component };
