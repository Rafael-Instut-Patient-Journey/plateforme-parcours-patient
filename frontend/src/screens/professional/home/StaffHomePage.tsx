"use client";

import { ArrowRight, Bell, CalendarDays, Flag, ListChecks, Route, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import type { Schemas } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useNotifications } from "../../../api/notifications";
import { useLedPathways, useOpenNeeds, useTasks } from "../../../api/pathways";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "@/lib/paths";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { Button } from "../../../components/forms/Button";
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

const SECTION = "flex min-w-0 flex-col gap-3";
const SECTION_HEAD = "flex items-center justify-between gap-3";
const SECTION_TITLE = "flex min-h-7 items-center text-lg font-semibold tracking-tight";
const SECTION_LINK =
  "inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary no-underline hover:underline";
// Rows of things to look at, one ActionRow each.
const ROWS = "rounded-card border border-border bg-card p-1 divide-y divide-border";
// Two rows side by side from tablet width, divided by a hairline.
const ROWS_TWO_UP = `${ROWS} grid md:grid-cols-2 md:divide-x md:divide-y-0`;

function Agenda({ appointments, coordinator }: { appointments: Appointment[]; coordinator: boolean }) {
  const { t } = useTranslation();
  const now = new Date();
  const next = nextSession(appointments, now);
  return (
    <ol className={coordinator ? "flex flex-col" : "flex flex-col rounded-card border border-border bg-card px-4 py-3"}>
      {appointments.map((a, index) => {
        const isNext = a.id === next?.id;
        const afterNext = index > 0 && appointments[index - 1].id === next?.id;
        const isPast = !isNext && (FINISHED.has(a.status) || new Date(a.ends_at) <= now);
        return (
          <li
            key={a.id}
            className={cn(
              "flex items-center gap-3 py-3",
              coordinator ? "min-h-18" : "min-h-19",
              index > 0 && !isNext && !afterNext && "border-t border-border",
              isNext && "-mx-2 rounded-md bg-primary-soft px-3",
            )}
          >
            <span
              className={cn(
                "flex w-16 shrink-0 flex-col gap-0.5 font-semibold tabular-nums md:w-20",
                isPast && "text-muted-foreground",
              )}
            >
              {formatTime(a.starts_at)}
              <span className="text-xs font-normal text-muted-foreground">{formatTime(a.ends_at)}</span>
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 md:flex-row md:items-center md:gap-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                {isNext && <span className="text-xs font-semibold text-primary">{t("staffHome.next")}</span>}
                <Link
                  className={cn(
                    "text-sm font-semibold no-underline hover:underline md:text-base",
                    coordinator ? "truncate" : "wrap-anywhere",
                    isPast ? "text-muted-foreground" : "text-foreground",
                  )}
                  href={paths.pro.patient(a.patient_id)}
                >
                  {a.patient_name}
                </Link>
              </span>
              <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
                <StatusBadge status={a.status} />
                {!coordinator && (a.status === "done" || isNext) && (
                  <Link
                    className={cn(buttonVariants({ variant: "outline" }))}
                    href={`${paths.pro.patient(a.patient_id)}${a.status === "done" ? `#session-${encodeURIComponent(a.id)}` : ""}`}
                    aria-label={`${t(a.status === "done" ? "staffHome.evaluate" : "staffHome.prepare")} · ${a.patient_name}`}
                  >
                    {t(a.status === "done" ? "staffHome.evaluate" : "staffHome.prepare")}
                  </Link>
                )}
              </div>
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
    <section className={SECTION} aria-labelledby="work-queue-title">
      <div className={SECTION_HEAD}>
        <h2 id="work-queue-title" className={SECTION_TITLE}>
          {t("staffHome.workQueue")}
        </h2>
        <Link className={SECTION_LINK} href={paths.tasks}>
          {t("nav.tasks")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      {open.length ? (
        <ul className="flex flex-col">
          {open.slice(0, 5).map((task) => (
            <li key={task.id} className="flex items-center gap-2 border-b border-border py-4 md:gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <strong className="font-semibold">{task.title}</strong>
                  {task.patient_name && <span className="text-sm text-muted-foreground">{task.patient_name}</span>}
                  {task.assigned_to_name && (
                    <span className="text-sm text-muted-foreground">{task.assigned_to_name}</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  {task.priority && (
                    <span className={task.priority === "high" ? "font-semibold text-warning" : "text-muted-foreground"}>
                      {t(`tasks.priorities.${task.priority}`)}
                    </span>
                  )}
                  {task.due_on && <span className="text-muted-foreground">{formatDate(task.due_on)}</span>}
                </div>
              </div>
              <Button
                variant="secondary"
                size="icon"
                className="aria-expanded:border-selected-border aria-expanded:bg-selected aria-expanded:text-selected-foreground"
                aria-expanded={selected?.id === task.id}
                aria-controls={selected?.id === task.id ? "work-queue-details" : undefined}
                onClick={() => setSelectedId((previous) => (previous === task.id ? null : task.id))}
                aria-label={`${t("staffHome.inspectTask")} · ${task.title}`}
              >
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{t("staffHome.noOpenTasks")}</p>
      )}
      {selected && (
        <section
          id="work-queue-details"
          className="mt-4 grid gap-4 rounded-card border border-border bg-muted p-5"
          aria-labelledby="selected-task-title"
        >
          <div>
            <p className="text-sm text-muted-foreground">{t("staffHome.taskDetails")}</p>
            <h3 id="selected-task-title" className="text-lg font-semibold tracking-tight">
              {selected.title}
            </h3>
            {selected.note && <p className="mt-3 whitespace-pre-wrap wrap-anywhere">{selected.note}</p>}
          </div>
          <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-3">
            {selected.assigned_to_name && (
              <>
                <dt className="text-sm font-medium text-muted-foreground">{t("staffHome.assignedTo")}</dt>
                <dd className="font-semibold sm:col-span-2">{selected.assigned_to_name}</dd>
              </>
            )}
            {selected.due_on && (
              <>
                <dt className="text-sm font-medium text-muted-foreground">{t("tasks.dueOn")}</dt>
                <dd className="font-semibold sm:col-span-2">{formatDate(selected.due_on)}</dd>
              </>
            )}
          </dl>
          <div className="flex flex-wrap gap-2.5">
            {selected.patient_id && (
              <Link
                className={cn(buttonVariants({ variant: "outline" }))}
                href={paths.pro.patient(selected.patient_id)}
              >
                {t("staffHome.openPatient")}
              </Link>
            )}
            <Link className={cn(buttonVariants())} href={paths.tasks}>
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
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 md:flex-row md:flex-wrap md:items-center md:gap-x-5"
      aria-labelledby="next-consultation-title"
    >
      <div className="flex items-center justify-between gap-3 text-sm font-semibold text-primary md:basis-full">
        <h2 id="next-consultation-title">{t("staffHome.nextPatient")}</h2>
        <CalendarDays size={21} aria-hidden="true" />
      </div>
      <div className="flex min-w-0 items-center gap-3 md:flex-1">
        <Avatar className="size-12" aria-hidden="true">
          <AvatarFallback className="bg-primary-soft font-semibold text-primary">
            {next.patient_name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0].toUpperCase())
              .join("")}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h3 className="text-lg font-semibold tracking-tight wrap-anywhere">{next.patient_name}</h3>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 md:flex-1">
        <CalendarDays className="shrink-0 text-muted-foreground" size={20} aria-hidden="true" />
        <div className="min-w-24 flex-1">
          <p className="font-semibold first-letter:uppercase">{formatDate(next.starts_at)}</p>
          <p className="text-sm text-muted-foreground">
            {formatTime(next.starts_at)} – {formatTime(next.ends_at)}
          </p>
        </div>
        <StatusBadge status={next.status} />
      </div>
      <Link className={cn(buttonVariants())} href={paths.pro.patient(next.patient_id)}>
        {t("staffHome.prepare")} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

function CoordinatorPathways() {
  const { t } = useTranslation();
  const pathways = useLedPathways();
  return (
    <section
      className={`${SECTION} border-t border-border pt-4 max-md:order-4 md:col-span-5`}
      aria-labelledby="home-pathways"
    >
      <div className={SECTION_HEAD}>
        <h2 id="home-pathways" className={SECTION_TITLE}>
          {t("ledPathways.title")}
        </h2>
        <Link className={SECTION_LINK} href={paths.pro.pathways}>
          {t("staffHome.allPathways")}
        </Link>
      </div>
      <QueryState query={pathways} empty={{ isEmpty: (list) => list.length === 0, title: t("ledPathways.empty") }}>
        {(list) => (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 *:rounded-card *:border *:border-border *:bg-card">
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

type OverviewProps = { href: string; icon: LucideIcon; value: number | undefined; label: string; coordinator: boolean };

/**
 * One of the three counts above the home. Practitioners get a card with an icon on wide screens;
 * coordinators (and everyone on a phone) get bare figures divided by hairlines.
 */
function OverviewItem({ href, icon: Icon, value, label, coordinator }: OverviewProps) {
  return (
    <Link
      className={cn(
        "flex min-w-0 flex-col justify-start gap-2 px-3 py-2 md:justify-center text-foreground no-underline first:pl-0 wrap-anywhere",
        coordinator
          ? "min-h-16 md:min-h-19 md:gap-1 md:px-5"
          : "min-h-16 md:min-h-22 md:flex-row md:items-center md:justify-start md:gap-4 md:rounded-card md:border md:border-border md:bg-card md:px-5 md:py-4 md:first:pl-5 md:hover:border-border-strong md:hover:bg-accent",
      )}
      href={href}
    >
      {!coordinator && (
        <span className="hidden size-11 shrink-0 place-items-center rounded-md bg-primary-soft text-primary md:grid">
          <Icon size={20} strokeWidth={1.7} aria-hidden="true" />
        </span>
      )}
      <span className="flex min-w-0 flex-col gap-2 md:gap-1">
        <strong
          className={cn(
            "leading-none font-medium tracking-tight tabular-nums",
            coordinator ? "text-3xl md:text-4xl" : "text-2xl md:text-3xl",
          )}
        >
          {value ?? "—"}
        </strong>
        <span className="text-xs text-muted-foreground md:text-sm">{label}</span>
      </span>
    </Link>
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

      <div
        className={cn(
          "mb-6 grid grid-cols-3 divide-x divide-border border-b border-border pb-4",
          coordinator ? "md:pb-6" : "md:gap-4 md:divide-x-0 md:border-b-0 md:pb-0",
        )}
      >
        <OverviewItem
          coordinator={coordinator}
          href={paths.pro.schedule}
          icon={CalendarDays}
          value={sessions?.length}
          label={t("staffHome.sessionsLabel")}
        />
        <OverviewItem
          coordinator={coordinator}
          href={paths.tasks}
          icon={ListChecks}
          value={openTasks?.length}
          label={t("staffHome.tasksLabel")}
        />
        <OverviewItem
          coordinator={coordinator}
          href={coordinator ? paths.pro.needs : paths.notifications}
          icon={Bell}
          value={coordinator ? needs.data?.length : notifications.data?.unread}
          label={t(coordinator ? "staffHome.needsLabel" : "staffHome.unreadLabel")}
        />
      </div>
      <div className={coordinator ? "grid gap-6 md:grid-cols-5" : "flex flex-col gap-6"}>
        {coordinator && (
          <div className="min-w-0 max-md:order-1 md:col-span-5">
            <QueryState query={tasks}>{(list) => <WorkQueue tasks={list} />}</QueryState>
          </div>
        )}
        {!coordinator && (
          <div className="min-w-0 empty:hidden">
            <QueryState query={appointments}>{(list) => <NextConsultation appointments={list} />}</QueryState>
          </div>
        )}
        <section
          className={cn(SECTION, coordinator && "border-t border-border pt-4 max-md:order-3 md:col-span-3")}
          aria-labelledby="home-today"
        >
          <div className={SECTION_HEAD}>
            <h2 id="home-today" className={SECTION_TITLE}>
              {t("staffHome.today")}
            </h2>
            <Link className={SECTION_LINK} href={paths.pro.schedule}>
              {t("staffHome.seeSchedule")}
            </Link>
          </div>
          <QueryState
            query={appointments}
            empty={{ isEmpty: (list) => list.length === 0, title: t("staffHome.noSession") }}
          >
            {(list) => <Agenda appointments={list} coordinator={coordinator} />}
          </QueryState>
        </section>

        <section
          className={cn(SECTION, coordinator && "border-t border-border pt-4 max-md:order-2 md:col-span-2")}
          aria-labelledby="home-inbox"
        >
          <h2 id="home-inbox" className={SECTION_TITLE}>
            {t("staffHome.inbox")}
          </h2>
          <ul className={coordinator ? "flex flex-col divide-y divide-border" : ROWS_TWO_UP}>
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
          <section className={SECTION} aria-labelledby="home-shortcuts">
            <h2 id="home-shortcuts" className={SECTION_TITLE}>
              {t("staffHome.shortcuts")}
            </h2>
            <ul className={ROWS_TWO_UP}>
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
