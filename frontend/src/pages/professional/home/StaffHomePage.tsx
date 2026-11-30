import { Bell, Flag, ListChecks } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

import { useMe } from "../../../api/identity_access";
import { useNotifications } from "../../../api/notifications";
import { useOpenNeeds, useTasks } from "../../../api/pathways";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "../../../app/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { ActionRow } from "../../../components/home/ActionRow";
import { TodayHeader } from "../../../components/home/TodayHeader";
import { formatTime } from "../../../lib/format";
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

function Agenda({ appointments }: { appointments: Appointment[] }) {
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
            <span className="rf-agenda__time">{formatTime(a.starts_at)}</span>
            <span className="rf-agenda__who">
              {isNext && <span className="rf-agenda__next-label">{t("staffHome.next")}</span>}
              <Link to={paths.pro.patient(a.patient_id)}>{a.patient_name}</Link>
            </span>
            <StatusBadge status={a.status} />
          </li>
        );
      })}
    </ol>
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

      <div className="rf-home">
        <section className="rf-home-section" aria-labelledby="home-today">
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
            {(list) => <Agenda appointments={list} />}
          </QueryState>
        </section>

        <section className="rf-home-section" aria-labelledby="home-inbox">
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
                count={needs.data?.length}
              />
            )}
            <ActionRow
              to={paths.tasks}
              icon={ListChecks}
              title={
                openTasks === undefined ? t("staffHome.tasks") : t("staffHome.openTasks", { count: openTasks.length })
              }
              detail={openTasks?.[0]?.title ?? t("staffHome.noTask")}
              count={openTasks?.length}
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
              count={notifications.data?.unread}
            />
          </ul>
        </section>
      </div>
    </>
  );
}

// React Router loads a lazy route's component from this export.
export { StaffHomePage as Component };
