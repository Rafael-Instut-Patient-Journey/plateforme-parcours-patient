"use client";

import type { TFunction } from "i18next";
import { ArrowRight, Bell, CalendarCheck, ChevronRight, ClipboardCheck, ListChecks } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import type { Schemas } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useNotifications } from "../../../api/notifications";
import { useTasks } from "../../../api/pathways";
import { usePatientSessions } from "../../../api/questionnaires";
import { useGroupSessions, useMyAppointments, type Appointment, type GroupSession } from "../../../api/scheduling";
import { paths } from "@/lib/paths";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatDate, formatMinutes, formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { addDays, instituteDate, instituteDateTime, instituteToday, minutesBetween, mondayOf } from "../../../lib/time";
import { FINISHED, countByDay, itemsOn, toAgenda, weekDays, type AgendaItem } from "../schedule/agenda";
import { WeekStrip } from "../schedule/WeekStrip";
import { focusOf, upNextId, type Focus } from "./focus";

const REFRESH_MS = 60_000;
// Two weeks, so the next consultation can be found even late on a Friday.
const DAYS_FETCHED = 14;
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

const SECTION_TITLE = "text-base font-semibold tracking-tight";
const SECTION_LINK =
  "inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary no-underline hover:underline";

function capitalised(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function dayLabel(day: string) {
  return formatWeekday(instituteDateTime(day, "12:00").toISOString());
}

/** "dans 25 min" before a consultation, "depuis 10 min" during it, nothing when it's far off. */
function relativeTime(a: Appointment, now: Date, t: TFunction) {
  if (a.status === "in_session" || (new Date(a.starts_at) <= now && new Date(a.ends_at) > now)) {
    // Counted from when the patient was called in, when reception recorded it.
    return t("thera.since", { duration: formatMinutes(minutesBetween(a.called_in_at ?? a.starts_at, now)) });
  }
  const minutes = minutesBetween(now, a.starts_at);
  return minutes > 0 && minutes < 6 * 60 ? t("thera.in", { duration: formatMinutes(minutes) }) : null;
}

/** Earlier sessions of this patient with me that I haven't rated yet. */
function useUnratedSessions(patientId: string, myId: string | undefined) {
  const sessions = usePatientSessions(patientId);
  return (sessions.data ?? [])
    .filter((s) => s.professional_id === myId && s.coping === null)
    .sort((a, b) => b.starts_at.localeCompare(a.starts_at));
}

function NextConsultation({
  appointment: a,
  then,
  discipline,
}: {
  appointment: Appointment;
  then?: Appointment;
  discipline?: string | null;
}) {
  const { t } = useTranslation();
  const me = useMe().data;
  const now = new Date();
  const unrated = useUnratedSessions(a.patient_id, me?.id);
  const current = a.status === "in_session";
  const day = instituteDate(a.starts_at);
  const relative = relativeTime(a, now, t);
  return (
    <section
      aria-labelledby="next-consultation-title"
      className="flex flex-col overflow-hidden rounded-card border border-border bg-card shadow-card sm:flex-row"
    >
      <div className="flex items-baseline justify-between gap-4 bg-primary-soft px-5 py-4 sm:w-44 sm:shrink-0 sm:flex-col sm:justify-start sm:gap-1 sm:py-5">
        <p className="text-sm font-medium text-primary">
          {day === instituteToday() ? t("thera.today") : capitalised(dayLabel(day))}
        </p>
        <p className="flex flex-col items-end sm:items-start">
          <span className="text-3xl leading-none font-semibold tracking-tight tabular-nums">
            {formatTime(a.starts_at)}
          </span>
          <span className="mt-1 text-sm text-muted-foreground tabular-nums">
            {t("thera.until", { time: formatTime(a.ends_at) })}
          </span>
        </p>
        {relative && <p className="hidden text-sm font-medium text-primary sm:mt-auto sm:block">{relative}</p>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="next-consultation-title" className="text-sm font-medium text-muted-foreground">
            {t(current ? "thera.current" : "thera.next")}
            {relative && <span className="text-primary sm:hidden"> · {relative}</span>}
          </h2>
          {a.status !== "scheduled" && <StatusBadge status={a.status} />}
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-2xl leading-tight font-semibold tracking-tight wrap-anywhere">{a.patient_name}</p>
          <p className="text-muted-foreground">{[discipline, t("thera.individual")].filter(Boolean).join(" · ")}</p>
        </div>
        {(a.note || unrated.length > 0) && (
          <ul className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
            {unrated.length > 0 && (
              <li className="flex items-start gap-2">
                <ClipboardCheck className="mt-0.5 shrink-0 text-primary" size={16} aria-hidden="true" />
                <Link
                  className="font-medium text-foreground underline decoration-primary underline-offset-4"
                  href={`${paths.pro.patient(a.patient_id)}#session-${encodeURIComponent(unrated[0].appointment_id)}`}
                >
                  {t("thera.toEvaluate", { count: unrated.length })}
                </Link>
              </li>
            )}
            {a.note && (
              <li className="flex flex-col gap-0.5">
                <span className="text-muted-foreground">{t("thera.teamNote")}</span>
                <span className="wrap-anywhere">{a.note}</span>
              </li>
            )}
          </ul>
        )}
        <div className="mt-auto flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Link
            className={cn(buttonVariants(), "max-sm:w-full")}
            href={paths.pro.patient(a.patient_id)}
            aria-label={t(current ? "thera.openFileFor" : "thera.prepareFor", { name: a.patient_name })}
          >
            {t(current ? "thera.openFile" : "thera.prepare")} <ArrowRight size={16} aria-hidden="true" />
          </Link>
          {then && (
            <p className="text-sm text-muted-foreground">
              {t("thera.then")}{" "}
              <span className="font-medium text-foreground tabular-nums">
                {instituteDate(then.starts_at) === instituteToday()
                  ? formatTime(then.starts_at)
                  : `${dayLabel(instituteDate(then.starts_at))} · ${formatTime(then.starts_at)}`}
              </span>{" "}
              · <span className="wrap-anywhere">{then.patient_name}</span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** When nothing is in session or ahead: the day's last consultation, or an honest empty state. */
function QuietFocus({ focus, until }: { focus: Exclude<Focus, { kind: "current" | "next" }>; until: string }) {
  const { t } = useTranslation();
  const done = focus.kind === "dayDone";
  return (
    <section
      aria-labelledby="focus-title"
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 sm:flex-row sm:items-center sm:gap-5"
    >
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary"
        aria-hidden="true"
      >
        <CalendarCheck size={20} strokeWidth={1.75} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 id="focus-title" className="font-semibold tracking-tight">
          {t(done ? "thera.dayDone" : "thera.noUpcoming", { date: dayLabel(until) })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {done
            ? `${t("thera.dayDoneLast", { time: formatTime(focus.last.starts_at), name: focus.last.patient_name })} · ${t("thera.nothingAhead", { date: dayLabel(until) })}`
            : t("thera.noUpcomingHint")}
        </p>
      </div>
      <Link className={cn(buttonVariants({ variant: "outline" }), "max-sm:w-full")} href={paths.pro.schedule}>
        {t("thera.seeSchedule")}
      </Link>
    </section>
  );
}

type RowState = "past" | "current" | "next" | "later";

function rowState(item: AgendaItem, nextId: string | undefined, now: Date): RowState {
  if (item.id === nextId) return "next";
  if (item.kind === "individual") {
    if (item.appointment.status === "in_session") return "current";
    if (FINISHED.has(item.appointment.status)) return "past";
  }
  if (new Date(item.endsAt) <= now) return "past";
  if (new Date(item.startsAt) <= now) return "current";
  return "later";
}

const NODE: Record<RowState, string> = {
  past: "border-muted-foreground bg-muted-foreground",
  current: "border-primary bg-primary ring-4 ring-primary-soft",
  next: "border-primary bg-card ring-4 ring-primary-soft",
  later: "border-border-strong bg-card",
};

function TimelineRow({
  item,
  state,
  first,
  last,
}: {
  item: AgendaItem;
  state: RowState;
  first: boolean;
  last: boolean;
}) {
  const { t } = useTranslation();
  const past = state === "past";
  let title: ReactNode;
  let detail: string;
  let side: ReactNode;
  if (item.kind === "individual") {
    const a = item.appointment;
    title = (
      <Link
        className={cn("font-semibold no-underline wrap-anywhere hover:underline", past && "text-muted-foreground")}
        href={paths.pro.patient(a.patient_id)}
      >
        {a.patient_name}
      </Link>
    );
    detail = t("thera.individual");
    side = (
      <>
        {state === "next" && a.status === "scheduled" ? (
          <Badge variant="info">{t("thera.upNext")}</Badge>
        ) : (
          <StatusBadge status={a.status} />
        )}
        {a.status === "done" && (
          <Link
            className={cn(buttonVariants({ variant: "outline" }))}
            href={`${paths.pro.patient(a.patient_id)}#session-${encodeURIComponent(a.id)}`}
            aria-label={t("thera.evaluateFor", { name: a.patient_name })}
          >
            {t("thera.evaluate")}
          </Link>
        )}
      </>
    );
  } else {
    const s: GroupSession = item.session;
    title = (
      <Link
        className={cn("font-semibold no-underline wrap-anywhere hover:underline", past && "text-muted-foreground")}
        href={paths.pro.groups}
      >
        {s.title}
      </Link>
    );
    detail = t("thera.places", { enrolled: s.enrolled, capacity: s.capacity });
    side =
      s.status === "cancelled" ? (
        <Badge variant="neutral" className="line-through">
          {t("groups.cancelled")}
        </Badge>
      ) : (
        <Badge variant="tag">{t("thera.group")}</Badge>
      );
  }
  return (
    <li
      className={cn("relative flex items-stretch gap-3 sm:gap-4", state === "next" && "rounded-lg bg-primary-soft")}
      data-state={state}
    >
      <span className="flex w-18 shrink-0 flex-col justify-center py-3 pl-2 whitespace-nowrap tabular-nums">
        <span className={cn("font-semibold", past && "text-muted-foreground")}>{formatTime(item.startsAt)}</span>
        <span className="text-xs text-muted-foreground">{formatTime(item.endsAt)}</span>
      </span>
      <span className="relative flex w-3 shrink-0 justify-center" aria-hidden="true">
        <span
          className={cn("absolute w-px bg-border", first ? "top-1/2" : "top-0", last ? "bottom-1/2" : "bottom-0")}
        />
        <span className={cn("relative mt-auto mb-auto size-3 rounded-full border-2", NODE[state])} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2 py-3 pr-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <span className="flex min-w-0 flex-col gap-0.5">
          {title}
          <span className="text-sm text-muted-foreground">{detail}</span>
        </span>
        <span className="flex shrink-0 flex-wrap items-center gap-2">{side}</span>
      </span>
    </li>
  );
}

function NowMarker({ now }: { now: Date }) {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-3 py-1 pl-2 text-xs font-semibold text-primary" aria-hidden="true">
      <span className="w-18 whitespace-nowrap tabular-nums">{formatTime(now.toISOString())}</span>
      <span className="h-px flex-1 bg-primary" />
      <span className="sr-only">{t("thera.now")}</span>
    </li>
  );
}

function Timeline({ items, isToday, nextId }: { items: AgendaItem[]; isToday: boolean; nextId?: string }) {
  const now = new Date();
  const nowIndex = isToday ? items.findIndex((item) => new Date(item.startsAt) > now) : -1;
  return (
    <ol className="flex flex-col gap-0.5">
      {items.map((item, index) => (
        <TimelineFragment key={item.id} showNow={index === nowIndex} now={now}>
          <TimelineRow
            item={item}
            state={rowState(item, nextId, now)}
            first={index === 0}
            last={index === items.length - 1}
          />
        </TimelineFragment>
      ))}
      {isToday && nowIndex === -1 && items.length > 0 && <NowMarker now={now} />}
    </ol>
  );
}

function TimelineFragment({ showNow, now, children }: { showNow: boolean; now: Date; children: ReactNode }) {
  return (
    <>
      {showNow && <NowMarker now={now} />}
      {children}
    </>
  );
}

const INBOX_ROW = "flex min-h-12 items-center gap-3 py-2 text-sm text-foreground no-underline hover:text-primary";

function openTasksOf(tasks: Schemas["TaskOut"][]) {
  return tasks
    .filter((task) => task.status !== "done")
    .sort(
      (a, b) =>
        PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
        (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"),
    );
}

function TaskList({ tasks }: { tasks: Schemas["TaskOut"][] }) {
  const { t } = useTranslation();
  const today = instituteToday();
  const open = openTasksOf(tasks);
  if (open.length === 0) {
    return (
      <Link className={INBOX_ROW} href={paths.tasks}>
        <ListChecks className="shrink-0 text-muted-foreground" size={16} aria-hidden="true" />
        <span className="flex-1">{t("thera.noTasks")}</span>
        <ChevronRight className="shrink-0 text-muted-foreground" size={16} aria-hidden="true" />
      </Link>
    );
  }
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm text-muted-foreground">
          {t("thera.tasks")} <Badge variant="count">{open.length}</Badge>
        </h3>
        <Link className={SECTION_LINK} href={paths.tasks}>
          {t("thera.allTasks")}
        </Link>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {open.slice(0, 4).map((task) => (
          <li key={task.id}>
            <Link
              className="flex min-h-14 items-center gap-3 py-2.5 text-foreground no-underline hover:text-primary"
              href={task.patient_id ? paths.pro.patient(task.patient_id) : paths.tasks}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium wrap-anywhere">{task.title}</span>
                <span className="text-xs text-muted-foreground">
                  {[task.patient_name, task.due_on && t("thera.dueOn", { date: formatDate(task.due_on) })]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {task.due_on && task.due_on < today ? (
                <Badge variant="destructive">{t("ledPathways.late")}</Badge>
              ) : (
                task.priority === "high" && <Badge variant="warning">{t("tasks.priorities.high")}</Badge>
              )}
              <ChevronRight className="shrink-0 text-muted-foreground" size={16} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Tasks first, then unread notifications: each fact once, in one compact pane. */
function Inbox() {
  const { t } = useTranslation();
  const tasks = useTasks();
  const notifications = useNotifications();
  const unread = notifications.data?.unread;
  return (
    <section aria-labelledby="home-todo" className="flex flex-col gap-2 rounded-card border border-border bg-card p-5">
      <h2 id="home-todo" className={SECTION_TITLE}>
        {t("thera.todo")}
      </h2>
      <QueryState query={tasks}>{(list) => <TaskList tasks={list} />}</QueryState>
      <Link className={cn(INBOX_ROW, "border-t border-border")} href={paths.notifications}>
        <Bell className="shrink-0 text-muted-foreground" size={16} aria-hidden="true" />
        <span className="flex-1">
          {unread === undefined ? t("staffHome.notifications") : t("staffHome.unread", { count: unread })}
        </span>
        <ChevronRight className="shrink-0 text-muted-foreground" size={16} aria-hidden="true" />
      </Link>
    </section>
  );
}

function UpcomingGroups({ sessions }: { sessions: GroupSession[] }) {
  const { t } = useTranslation();
  if (sessions.length === 0) return null;
  return (
    <section aria-labelledby="home-groups" className="flex flex-col gap-1 px-1">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-groups" className={SECTION_TITLE}>
          {t("thera.groupsTitle")}
        </h2>
        <Link className={SECTION_LINK} href={paths.pro.groups}>
          {t("thera.allGroups")}
        </Link>
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {sessions.slice(0, 3).map((s) => (
          <li key={s.id} className="flex flex-col gap-0.5 py-3">
            <span className="text-sm font-medium wrap-anywhere">{s.title}</span>
            <span className="text-xs text-muted-foreground first-letter:uppercase">
              {formatWeekday(s.starts_at)} · {formatTime(s.starts_at)} ·{" "}
              {t("thera.places", { enrolled: s.enrolled, capacity: s.capacity })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The current time, refreshed every minute so "now" and "dans 25 min" stay true. */
function useMinuteClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function range() {
  const monday = mondayOf(instituteToday());
  return {
    monday,
    query: {
      start: instituteDateTime(monday).toISOString(),
      end: instituteDateTime(addDays(monday, DAYS_FETCHED)).toISOString(),
    },
  };
}

/**
 * CordiThéra's home, "Ma journée": the week at a glance, the next consultation to prepare,
 * the day as a timeline, then what is waiting. On a phone the next consultation comes first.
 */
export function PractitionerHome() {
  const { t } = useTranslation();
  usePageTitle(t("thera.title"));
  const me = useMe().data;
  const [{ monday, query }] = useState(range);
  const today = instituteToday();
  const [selected, setSelected] = useState(today);
  const appointments = useMyAppointments(query, REFRESH_MS);
  const groups = useGroupSessions();
  const now = useMinuteClock();

  // The API returns only the group sessions this practitioner leads.
  const groupList = groups.data ?? [];
  const items = toAgenda(appointments.data ?? [], groupList);
  const days = weekDays(monday, items, today);
  const counts = countByDay(items);
  const focus = focusOf(appointments.data ?? [], now, today);
  const until = addDays(monday, DAYS_FETCHED - 1);
  const dayItems = itemsOn(items, selected);
  const isToday = selected === today;
  const upcomingGroups = groupList.filter((s) => s.status !== "cancelled" && instituteDate(s.starts_at) > today);

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-12">
      <header className="order-1 flex flex-col gap-1 lg:col-span-8 lg:self-end">
        <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">{dayLabel(today)}</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tighter md:text-4xl">{t("thera.title")}</h1>
      </header>

      <div className="order-2 lg:order-3 lg:col-span-8">
        <QueryState query={appointments}>
          {() =>
            focus.kind === "current" || focus.kind === "next" ? (
              <NextConsultation
                appointment={focus.appointment}
                then={focus.kind === "current" ? focus.then : undefined}
                discipline={me?.discipline}
              />
            ) : (
              <QuietFocus focus={focus} until={until} />
            )
          }
        </QueryState>
      </div>

      <WeekStrip
        className="order-3 lg:order-2 lg:col-span-4 lg:self-end"
        days={days}
        today={today}
        selected={selected}
        counts={counts}
        onSelect={setSelected}
      />

      <section aria-labelledby="home-day" className="order-4 flex flex-col gap-2 lg:col-span-8">
        <div className="flex items-center justify-between gap-3">
          <h2 id="home-day" className="text-lg font-semibold tracking-tight">
            {isToday ? t("thera.today") : capitalised(dayLabel(selected))}
          </h2>
          <Link className={SECTION_LINK} href={paths.pro.schedule}>
            {t("thera.seeSchedule")}
          </Link>
        </div>
        <QueryState query={appointments}>
          {() =>
            dayItems.length === 0 ? (
              <p className="border-t border-border py-4 text-muted-foreground">
                {t(isToday ? "thera.todayEmpty" : "thera.dayEmpty")}
              </p>
            ) : (
              <Timeline items={dayItems} isToday={isToday} nextId={upNextId(focus)} />
            )
          }
        </QueryState>
      </section>

      <aside className="order-5 flex flex-col gap-8 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-2">
        <Inbox />
        <UpcomingGroups sessions={upcomingGroups} />
      </aside>
    </div>
  );
}
