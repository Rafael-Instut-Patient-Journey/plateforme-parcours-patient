import { ArrowRight, Bell, CalendarDays, Flag, ListChecks, Route, Users } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import type { Schemas } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useNotifications } from "../../../api/notifications";
import { useLedPathways, useOpenNeeds, useTasks } from "../../../api/pathways";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "../../../app/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { ActionRow } from "../../../components/home/ActionRow";
import { TodayHeader } from "../../../components/home/TodayHeader";
import { formatDate, formatTime } from "../../../lib/format";
import { addDays, instituteDateTime, instituteToday } from "../../../lib/time";

const REFRESH_MS = 60_000;
const FINISHED = new Set(["done", "no_show", "cancelled"]);

function today() {
  const day = instituteToday();
  return { start: instituteDateTime(day).toISOString(), end: instituteDateTime(addDays(day, 1)).toISOString() };
}

/** The session to get ready for: the first one of the day that hasn't ended or been closed. */
function nextSession(list: Appointment[], now: Date): Appointment | undefined {
  return list.find((a) => !FINISHED.has(a.status) && new Date(a.ends_at) > now);
}

function Agenda({ appointments, coordinator }: { appointments: Appointment[]; coordinator: boolean }) {
  const { t } = useTranslation();
  const now = new Date();
  const next = nextSession(appointments, now);
  return (
    <ol className="rf-agenda">
      {appointments.map((a) => {
        const isNext = a.id === next?.id;
        const isPast = !isNext && (FINISHED.has(a.status) || new Date(a.ends_at) <= now);
        const classes = ["rf-agenda__item", isNext && "rf-agenda__item--next", isPast && "rf-agenda__item--past"];
        return (
          <li key={a.id} className={classes.filter(Boolean).join(" ")}>
            <span className="rf-agenda__time">
              {formatTime(a.starts_at)}
              <span className="rf-muted">{formatTime(a.ends_at)}</span>
            </span>
            <span className="rf-agenda__who">
              {isNext && <span className="rf-agenda__next-label">{t("staffHome.next")}</span>}
              <Link to={paths.pro.patient(a.patient_id)}>{a.patient_name}</Link>
            </span>
            <div className="rf-agenda__actions">
              <StatusBadge status={a.status} />
              {!coordinator && (a.status === "done" || isNext) && (
                <Link
                  className="rf-btn rf-btn--secondary"
                  to={`${paths.pro.patient(a.patient_id)}${a.status === "done" ? `#session-${encodeURIComponent(a.id)}` : ""}`}
                  aria-label={`${t(a.status === "done" ? "staffHome.evaluate" : "staffHome.prepare")} · ${a.patient_name}`}
                >
                  {t(a.status === "done" ? "staffHome.evaluate" : "staffHome.prepare")}
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

function WorkQueue({ tasks }: { tasks: Schemas["TaskOut"][] }) {
  const { t } = useTranslation();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const open = tasks
    .filter((task) => task.status !== "done")
    .sort(
      (a, b) =>
        (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2) ||
        (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"),
    );
  const selected = open.slice(0, 5).find((task) => task.id === selectedId);
  return (
    <section className="rf-work-queue" aria-labelledby="work-queue-title">
      <div className="rf-home-section__head">
        <h2 id="work-queue-title" className="rf-title">
          {t("staffHome.workQueue")}
        </h2>
        <Link to={paths.tasks}>
          {t("nav.tasks")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {open.length ? (
        <ul className="rf-work-queue__list">
          {open.slice(0, 5).map((task) => (
            <li key={task.id}>
              <div>
                <strong>{task.title}</strong>
                {task.patient_name && <span className="rf-muted">{task.patient_name}</span>}
                {task.assigned_to_name && <span className="rf-muted">{task.assigned_to_name}</span>}
              </div>
              <div className="rf-work-queue__meta">
                {task.priority && <span data-priority={task.priority}>{t(`tasks.priorities.${task.priority}`)}</span>}
                {task.due_on && <span className="rf-muted">{formatDate(task.due_on)}</span>}
              </div>
              <button
                type="button"
                className="rf-btn rf-btn--secondary"
                aria-expanded={selected?.id === task.id}
                aria-controls={selected?.id === task.id ? "work-queue-details" : undefined}
                onClick={() => setSelectedId((previous) => (previous === task.id ? null : task.id))}
                aria-label={`${t("staffHome.inspectTask")} · ${task.title}`}
              >
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rf-muted">{t("staffHome.noOpenTasks")}</p>
      )}
      {selected && (
        <section id="work-queue-details" className="rf-work-queue__detail" aria-labelledby="selected-task-title">
          <div>
            <p className="rf-muted">{t("staffHome.taskDetails")}</p>
            <h3 id="selected-task-title" className="rf-title">
              {selected.title}
            </h3>
            {selected.note && <p className="rf-task-note">{selected.note}</p>}
          </div>
          <dl className="rf-dl">
            {selected.assigned_to_name && (
              <>
                <dt>{t("staffHome.assignedTo")}</dt>
                <dd>{selected.assigned_to_name}</dd>
              </>
            )}
            {selected.due_on && (
              <>
                <dt>{t("tasks.dueOn")}</dt>
                <dd>{formatDate(selected.due_on)}</dd>
              </>
            )}
          </dl>
          <div className="rf-work-queue__links">
            {selected.patient_id && (
              <Link className="rf-btn rf-btn--secondary" to={paths.pro.patient(selected.patient_id)}>
                {t("staffHome.openPatient")}
              </Link>
            )}
            <Link className="rf-btn" to={paths.tasks}>
              {t("nav.tasks")}
            </Link>
          </div>
        </section>
      )}
    </section>
  );
}

function NextConsultation({ appointments }: { appointments: Appointment[] }) {
  const { t } = useTranslation();
  const next = nextSession(appointments, new Date());
  if (!next) return null;
  return (
    <section className="rf-panel rf-consultation-preview" aria-labelledby="next-consultation-title">
      <div className="rf-hero__label">
        <h2 id="next-consultation-title">{t("staffHome.nextPatient")}</h2>
        <CalendarDays size={21} aria-hidden="true" />
      </div>
      <div className="rf-appointment-person">
        <span className="rf-avatar rf-avatar--lg" aria-hidden="true">
          {next.patient_name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0].toUpperCase())
            .join("")}
        </span>
        <div>
          <h3 className="rf-title">{next.patient_name}</h3>
        </div>
      </div>
      <div className="rf-appointment-date">
        <CalendarDays size={20} aria-hidden="true" />
        <div>
          <p className="rf-capitalize">{formatDate(next.starts_at)}</p>
          <p className="rf-muted">
            {formatTime(next.starts_at)} – {formatTime(next.ends_at)}
          </p>
        </div>
        <StatusBadge status={next.status} />
      </div>
      <Link className="rf-btn" to={paths.pro.patient(next.patient_id)}>
        {t("staffHome.prepare")} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

function CoordinatorPathways() {
  const { t } = useTranslation();
  const pathways = useLedPathways();
  return (
    <section className="rf-home-section rf-coordination-pathways" aria-labelledby="home-pathways">
      <div className="rf-home-section__head">
        <h2 id="home-pathways" className="rf-title">
          {t("ledPathways.title")}
        </h2>
        <Link to={paths.pro.pathways}>{t("staffHome.allPathways")}</Link>
      </div>
      <QueryState query={pathways} empty={{ isEmpty: (list) => list.length === 0, title: t("ledPathways.empty") }}>
        {(list) => (
          <ul className="rf-rows">
            {list.slice(0, 3).map((pathway) => (
              <ActionRow
                key={pathway.id}
                to={paths.pro.patient(pathway.patient_id)}
                icon={Route}
                title={pathway.patient_name}
                detail={pathway.next_due_on ? formatDate(pathway.next_due_on) : t("ledPathways.allDone")}
              />
            ))}
          </ul>
        )}
      </QueryState>
    </section>
  );
}

/** Where practitioners and coordinators land: the day's sessions, then what is waiting. */
export function StaffHomePage() {
  const { t } = useTranslation();
  const me = useMe().data;
  const coordinator = me?.role === "coordinator";
  const [range] = useState(today);
  const appointments = useMyAppointments(range, REFRESH_MS);
  const tasks = useTasks();
  const notifications = useNotifications();
  const needs = useOpenNeeds(coordinator);

  const openTasks = tasks.data?.filter((task) => task.status !== "done");
  const sessions = appointments.data?.filter((a) => a.status !== "cancelled");
  const summary = [
    sessions && t("staffHome.sessionsToday", { count: sessions.length }),
    openTasks && t("staffHome.openTaskCount", { count: openTasks.length }),
    coordinator && needs.data && t("staffHome.needCount", { count: needs.data.length }),
  ]
    .filter(Boolean)
    .join(" · ");
  const firstName = me?.full_name.split(" ")[0];

  return (
    <>
      <TodayHeader
        documentTitle={t("staffHome.title")}
        greeting={firstName ? t("staffHome.hello", { name: firstName }) : t("staffHome.title")}
        summary={summary || undefined}
      />

      <div className="rf-staff-overview">
        <Link className="rf-overview-item" to={paths.pro.schedule}>
          <span className="rf-overview-icon">
            <CalendarDays size={20} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span>
            <strong>{sessions?.length ?? "—"}</strong>
            <span>{t("staffHome.sessionsLabel")}</span>
          </span>
        </Link>
        <Link className="rf-overview-item" to={paths.tasks}>
          <span className="rf-overview-icon">
            <ListChecks size={20} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span>
            <strong>{openTasks?.length ?? "—"}</strong>
            <span>{t("staffHome.tasksLabel")}</span>
          </span>
        </Link>
        <Link className="rf-overview-item" to={coordinator ? paths.pro.needs : paths.notifications}>
          <span className="rf-overview-icon">
            <Bell size={20} strokeWidth={1.7} aria-hidden="true" />
          </span>
          <span>
            <strong>{(coordinator ? needs.data?.length : notifications.data?.unread) ?? "—"}</strong>
            <span>{t(coordinator ? "staffHome.needsLabel" : "staffHome.unreadLabel")}</span>
          </span>
        </Link>
      </div>
      <div className={`rf-home rf-home--staff ${coordinator ? "rf-coordination-home" : "rf-practitioner-home"}`}>
        {coordinator && (
          <div className="rf-coordination-queue">
            <QueryState query={tasks}>{(list) => <WorkQueue tasks={list} />}</QueryState>
          </div>
        )}
        {!coordinator && (
          <div className="rf-staff-consultation">
            <QueryState query={appointments}>{(list) => <NextConsultation appointments={list} />}</QueryState>
          </div>
        )}
        <section className="rf-home-section rf-staff-agenda-section" aria-labelledby="home-today">
          <div className="rf-home-section__head">
            <h2 id="home-today" className="rf-title">
              {t("staffHome.today")}
            </h2>
            <Link to={paths.pro.schedule}>{t("staffHome.seeSchedule")}</Link>
          </div>
          <QueryState
            query={appointments}
            empty={{ isEmpty: (list) => list.length === 0, title: t("staffHome.noSession") }}
          >
            {(list) => <Agenda appointments={list} coordinator={coordinator} />}
          </QueryState>
        </section>

        <section className="rf-home-section rf-staff-inbox" aria-labelledby="home-inbox">
          <h2 id="home-inbox" className="rf-title">
            {t("staffHome.inbox")}
          </h2>
          <ul className="rf-rows">
            {coordinator && (
              <ActionRow
                to={paths.pro.needs}
                icon={Flag}
                title={
                  needs.data === undefined ? t("nav.proNeeds") : t("staffHome.needs", { count: needs.data.length })
                }
                detail={t("staffHome.needsDetail")}
              />
            )}
            <ActionRow
              to={paths.tasks}
              icon={ListChecks}
              title={
                openTasks === undefined ? t("staffHome.tasks") : t("staffHome.openTasks", { count: openTasks.length })
              }
              detail={openTasks?.[0]?.title ?? t("staffHome.noTask")}
            />
            <ActionRow
              to={paths.notifications}
              icon={Bell}
              title={
                notifications.data === undefined
                  ? t("staffHome.notifications")
                  : t("staffHome.unread", { count: notifications.data.unread })
              }
              detail={t("staffHome.notificationsDetail")}
            />
          </ul>
        </section>
        {coordinator && <CoordinatorPathways />}
        {!coordinator && (
          <section className="rf-home-section rf-staff-shortcuts" aria-labelledby="home-shortcuts">
            <h2 id="home-shortcuts" className="rf-title">
              {t("staffHome.shortcuts")}
            </h2>
            <ul className="rf-rows">
              <ActionRow
                to={paths.pro.patients}
                icon={Users}
                title={t("nav.proPatients")}
                detail={t("staffHome.patientsDetail")}
              />
              <ActionRow
                to={paths.pro.groups}
                icon={CalendarDays}
                title={t("nav.groups")}
                detail={t("staffHome.groupsDetail")}
              />
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

// React Router loads a lazy route's component from this export.
export { StaffHomePage as Component };
