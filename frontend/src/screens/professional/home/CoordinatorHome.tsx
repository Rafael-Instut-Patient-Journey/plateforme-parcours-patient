"use client";

import type { TFunction } from "i18next";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import type { Schemas } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useLedPathways, useOpenNeeds, useTasks } from "../../../api/pathways";
import { useMyAppointments } from "../../../api/scheduling";
import { paths } from "@/lib/paths";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";
import { QueryState } from "../../../components/feedback/QueryState";
import { ResizableSplit } from "../../../components/layout/ResizableSplit";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatDate, formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { addDays, instituteDate, instituteDateTime, instituteToday } from "../../../lib/time";

const REFRESH_MS = 60_000;
/** A review counts as "to follow" when its expected date is this close, or already past. */
export const REVIEW_HORIZON_DAYS = 30;
const WORK_SHOWN = 8;
const PATHWAYS_SHOWN = 5;

type Task = Schemas["TaskOut"];
type Need = Schemas["NeedOut"];
type PathwaySummary = Schemas["PathwaySummary"];

/** One line of the work list, whatever it came from. */
export type WorkItem = {
  key: string;
  kind: "task" | "need" | "review";
  who: string;
  reason: string;
  detail?: string;
  /** The day it is due ("YYYY-MM-DD"), or when it was flagged for a need. */
  when: string | null;
  /** Who asked for it: the task's author, the practitioner who flagged the need, or the pathway. */
  from: string;
  href: string;
  high: boolean;
};

function capitalised(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Reviews of the pathways I lead that are due within the horizon (late ones included). */
export function reviewsToFollow(pathways: PathwaySummary[], today: string): PathwaySummary[] {
  const horizon = addDays(today, REVIEW_HORIZON_DAYS);
  return pathways.filter((p) => p.next_milestone !== null && p.next_due_on !== null && p.next_due_on <= horizon);
}

/**
 * Tasks, flagged needs and upcoming reviews in one list. High-priority tasks first (a priority
 * someone chose, not an urgency worked out here), then the oldest or soonest date first.
 */
export function buildWorkList(
  input: { tasks: Task[]; needs: Need[]; reviews: PathwaySummary[]; myId?: string },
  t: TFunction,
): WorkItem[] {
  const fromTasks: WorkItem[] = input.tasks
    .filter((task) => task.status !== "done")
    .map((task) => ({
      key: `task-${task.id}`,
      kind: "task",
      who: task.patient_name ?? task.title,
      reason: task.patient_name ? task.title : t("cordiHome.taskReason"),
      detail: task.note ?? undefined,
      when: task.due_on,
      from: task.created_by === input.myId ? t("cordiHome.you") : task.created_by_name,
      href: task.patient_id ? paths.pro.patient(task.patient_id) : paths.tasks,
      high: task.priority === "high",
    }));
  const fromNeeds: WorkItem[] = input.needs.map((need) => ({
    key: `need-${need.id}`,
    kind: "need",
    who: need.patient_name,
    reason: t("cordiHome.needReason"),
    detail: need.note,
    when: instituteDate(need.raised_at),
    from: need.raised_by_name,
    href: paths.pro.needs,
    high: false,
  }));
  const fromReviews: WorkItem[] = input.reviews.map((p) => ({
    key: `review-${p.id}`,
    kind: "review",
    who: p.patient_name,
    reason: p.next_milestone ? t(`labels.milestone.${p.next_milestone}`) : "",
    when: p.next_due_on,
    from: t("cordiHome.pathwaySchedule"),
    href: paths.pro.patientPart(p.patient_id, "parcours"),
    high: false,
  }));
  return [...fromTasks, ...fromNeeds, ...fromReviews].sort(
    (a, b) => Number(b.high) - Number(a.high) || (a.when ?? "9999").localeCompare(b.when ?? "9999"),
  );
}

/** "17 déc." · "17 Dec", with the year only when it isn't this one. For "YYYY-MM-DD" days. */
function shortDay(day: string, today: string, language: string) {
  return new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "short",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));
}

function Deadline({ item, today }: { item: WorkItem; today: string }) {
  const { t, i18n } = useTranslation();
  if (item.when === null) return <span className="text-muted-foreground">{t("cordiHome.noDeadline")}</span>;
  const date = shortDay(item.when, today, i18n.language);
  if (item.kind === "need") return <span>{t("cordiHome.raisedOn", { date })}</span>;
  const late = item.when < today;
  const label =
    item.when === today
      ? t("cordiHome.dueToday")
      : item.when === addDays(today, 1)
        ? t("cordiHome.dueTomorrow")
        : t(item.kind === "review" ? "cordiHome.reviewAround" : "cordiHome.dueOn", { date });
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={cn(item.when <= today && "font-semibold")}>{label}</span>
      {late && <Badge variant="destructive">{t("ledPathways.late")}</Badge>}
    </span>
  );
}

const COLUMNS = "md:grid md:grid-cols-12 md:items-center md:gap-4";

function WorkList({ items }: { items: WorkItem[] }) {
  const { t } = useTranslation();
  const today = instituteToday();
  if (items.length === 0) {
    return (
      <div className="flex flex-col gap-1 border-t border-border py-6">
        <p className="font-medium">{t("cordiHome.emptyTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("cordiHome.emptyHint")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col">
      <div
        className={cn(COLUMNS, "hidden pb-2 text-xs font-medium text-muted-foreground md:-mx-3 md:px-3 md:pr-10")}
        aria-hidden="true"
      >
        <span className="md:col-span-6">{t("cordiHome.colReason")}</span>
        <span className="md:col-span-3">{t("cordiHome.colDeadline")}</span>
        <span className="md:col-span-3">{t("cordiHome.colFrom")}</span>
      </div>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {items.slice(0, WORK_SHOWN).map((item) => (
          <li key={item.key}>
            <Link
              href={item.href}
              className={cn(
                COLUMNS,
                "group relative flex min-h-16 flex-col gap-1.5 py-3.5 pr-8 text-foreground no-underline transition-colors hover:bg-accent md:-mx-3 md:px-3 md:pr-10",
              )}
            >
              <span className="flex min-w-0 flex-col gap-0.5 md:col-span-6">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold wrap-anywhere">{item.who}</span>
                  {item.high && <Badge variant="warning">{t("tasks.priorities.high")}</Badge>}
                </span>
                <span className="text-sm wrap-anywhere">
                  {item.reason}
                  {item.detail && <span className="text-muted-foreground"> · {item.detail}</span>}
                </span>
              </span>
              <span className="text-sm md:col-span-3">
                <span className="sr-only">{t("cordiHome.colDeadline")} : </span>
                <Deadline item={item} today={today} />
              </span>
              <span className="text-sm text-muted-foreground wrap-anywhere md:col-span-3">
                <span className="sr-only">{t("cordiHome.colFrom")} : </span>
                {item.from}
              </span>
              <ChevronRight
                className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground group-hover:text-foreground md:right-3"
                size={18}
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
      <nav className="flex flex-wrap gap-x-6 pt-1" aria-label={t("cordiHome.seeAll")}>
        <Link className={MORE_LINK} href={paths.tasks}>
          {t("nav.tasks")}
        </Link>
        <Link className={MORE_LINK} href={paths.pro.needs}>
          {t("nav.proNeeds")}
        </Link>
        <Link className={MORE_LINK} href={paths.pro.pathways}>
          {t("staffHome.allPathways")}
        </Link>
      </nav>
    </div>
  );
}

const MORE_LINK =
  "inline-flex min-h-11 items-center text-sm font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground";
const PANE_TITLE = "text-base font-semibold tracking-tight";
const PANE_LINK =
  "inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground no-underline hover:text-foreground hover:underline";

type FigureProps = { value: number | undefined; label: string; href: string; className?: string };

/** A big, quiet count that opens the page behind it. "—" while it is unknown, never a false zero. */
function Figure({ value, label, href, className }: FigureProps) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex min-w-0 flex-col gap-2 py-4 text-foreground no-underline md:py-1 md:pr-6 md:not-first:pl-6",
        className,
      )}
    >
      <span className="text-4xl leading-none font-normal tracking-tight tabular-nums md:text-5xl">{value ?? "—"}</span>{" "}
      <span className="text-sm text-muted-foreground group-hover:text-foreground group-hover:underline">{label}</span>
    </Link>
  );
}

function TodayPane() {
  const { t } = useTranslation();
  const [query] = useState(() => {
    const day = instituteToday();
    return { start: instituteDateTime(day).toISOString(), end: instituteDateTime(addDays(day, 1)).toISOString() };
  });
  const appointments = useMyAppointments(query, REFRESH_MS);
  return (
    <section aria-labelledby="home-today" className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-today" className={PANE_TITLE}>
          {t("staffHome.today")}
        </h2>
        <Link className={PANE_LINK} href={paths.pro.schedule}>
          {t("staffHome.seeSchedule")}
        </Link>
      </div>
      <QueryState query={appointments}>
        {(list) =>
          list.length === 0 ? (
            <p className="border-t border-border py-3 text-sm text-muted-foreground">{t("staffHome.noSession")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border border-t border-border">
              {list.map((a) => (
                <li key={a.id} className="flex min-h-14 items-center gap-3 py-2">
                  <span className="w-14 shrink-0 text-sm font-semibold tabular-nums">{formatTime(a.starts_at)}</span>
                  <Link
                    className="flex min-h-11 min-w-0 flex-1 items-center text-sm font-medium text-foreground no-underline wrap-anywhere hover:underline"
                    href={paths.pro.patient(a.patient_id)}
                  >
                    {a.patient_name}
                  </Link>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

function PathwaysPane({ pathways }: { pathways: PathwaySummary[] }) {
  const { t } = useTranslation();
  const sorted = [...pathways].sort((a, b) => (a.next_due_on ?? "9999").localeCompare(b.next_due_on ?? "9999"));
  return (
    <section aria-labelledby="home-pathways" className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3">
        <h2 id="home-pathways" className={PANE_TITLE}>
          {t("ledPathways.title")}
        </h2>
        <Link className={PANE_LINK} href={paths.pro.pathways}>
          {t("staffHome.allPathways")}
        </Link>
      </div>
      {sorted.length === 0 ? (
        <p className="border-t border-border py-3 text-sm text-muted-foreground">{t("ledPathways.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border border-t border-border">
          {sorted.slice(0, PATHWAYS_SHOWN).map((p) => (
            <li key={p.id}>
              <Link
                className="flex min-h-14 items-center gap-3 py-2 text-foreground no-underline hover:underline"
                href={paths.pro.patientPart(p.patient_id, "parcours")}
              >
                <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{p.patient_name}</span>
                <span className="text-right text-xs text-muted-foreground">
                  {p.next_milestone ? t(`labels.milestone.${p.next_milestone}`) : t("ledPathways.allDone")}
                  {p.next_due_on && (
                    <>
                      <br />
                      <span className="tabular-nums">{formatDate(p.next_due_on)}</span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The coordination home: four real figures, the work list as the main surface (reason,
 * deadline, owner), then today's appointments and the pathways I lead beside it.
 */
export function CoordinatorHome() {
  const { t } = useTranslation();
  usePageTitle(t("staffHome.title"));
  const me = useMe().data;
  const tasks = useTasks();
  const needs = useOpenNeeds();
  const pathways = useLedPathways();
  const today = instituteToday();

  const openTasks = tasks.data?.filter((task) => task.status !== "done");
  const reviews = pathways.data ? reviewsToFollow(pathways.data, today) : undefined;
  const firstName = me?.full_name.split(" ")[0];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-muted-foreground">
          {capitalised(formatWeekday(new Date().toISOString()))}
        </p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tighter md:text-4xl">
          {firstName ? t("staffHome.hello", { name: firstName }) : t("staffHome.title")}
        </h1>
      </header>

      <section
        aria-label={t("cordiHome.figures")}
        className="grid grid-cols-2 border-y border-border md:grid-cols-4 md:divide-x md:divide-border md:py-5"
      >
        <Figure
          className="max-md:border-r max-md:border-b"
          value={pathways.data?.length}
          label={t("cordiHome.activePathways")}
          href={paths.pro.pathways}
        />
        <Figure
          className="max-md:border-b max-md:pl-4"
          value={openTasks?.length}
          label={t("cordiHome.openTasks")}
          href={paths.tasks}
        />
        <Figure
          className="max-md:border-r"
          value={needs.data?.length}
          label={t("cordiHome.needs")}
          href={paths.pro.needs}
        />
        <Figure
          className="max-md:pl-4"
          value={reviews?.length}
          label={t("cordiHome.reviewsSoon")}
          href={paths.pro.pathways}
        />
      </section>

      <ResizableSplit id="coordinator-home" sidePosition="right" defaultSide={34} gutter="mx-6" className="items-start">
        <section aria-labelledby="work-list-title" className="flex min-w-0 flex-col gap-3">
          <h2 id="work-list-title" className="text-lg font-semibold tracking-tight">
            {t("cordiHome.workList")}
          </h2>
          <QueryState query={tasks}>
            {(taskList) => (
              <WorkList
                items={buildWorkList(
                  { tasks: taskList, needs: needs.data ?? [], reviews: reviews ?? [], myId: me?.id },
                  t,
                )}
              />
            )}
          </QueryState>
        </section>
        <div className="flex min-w-0 flex-col gap-10">
          <TodayPane />
          <QueryState query={pathways}>{(list) => <PathwaysPane pathways={list} />}</QueryState>
        </div>
      </ResizableSplit>
    </div>
  );
}
