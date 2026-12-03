"use client";

import type { TFunction } from "i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { cn } from "cn";

import { useGroupSessions, useMyAppointments } from "../../../api/scheduling";
import { Badge } from "@/components/ui/badge";
import { Button } from "../../../components/forms/Button";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatDayRange, formatDayShort, formatTime } from "../../../lib/format";
import { addDays, instituteClock, instituteDate, instituteDateTime, instituteToday, mondayOf } from "../../../lib/time";
import { paths } from "@/lib/paths";
import { countByDay, isActive, itemsOn, toAgenda, weekDays, type AgendaItem } from "./agenda";
import { WeekStrip } from "./WeekStrip";

const REFRESH_MS = 60_000;
// The working day drawn by default; it stretches when a session starts earlier or ends later.
const DAY_START = 8;
const DAY_END = 19;
const HOUR_PX = 72;
// Shorter blocks put the time and the name on one line.
const COMPACT_BELOW_PX = 48;

function weekQuery(monday: string) {
  return {
    start: instituteDateTime(monday).toISOString(),
    end: instituteDateTime(addDays(monday, 7)).toISOString(),
  };
}

/** Minutes since midnight on the Institute's clock. */
function minutesOfDay(value: string) {
  const [hours, minutes] = instituteClock(value).split(":").map(Number);
  return hours * 60 + minutes;
}

function hoursShown(items: AgendaItem[]) {
  let first = DAY_START;
  let last = DAY_END;
  for (const item of items) {
    first = Math.min(first, Math.floor(minutesOfDay(item.startsAt) / 60));
    last = Math.max(last, Math.ceil(minutesOfDay(item.endsAt) / 60));
  }
  return { first, last };
}

function itemLabel(item: AgendaItem, t: TFunction) {
  const time = `${formatTime(item.startsAt)} – ${formatTime(item.endsAt)}`;
  if (item.kind === "individual") {
    return `${time}, ${item.appointment.patient_name}, ${t(`labels.status.${item.appointment.status}`)}`;
  }
  return `${time}, ${item.session.title}, ${t("thera.group")}`;
}

/** One session drawn at its place in the day column: time and status words, then who or what. */
function CalendarBlock({ item, first }: { item: AgendaItem; first: number }) {
  const { t } = useTranslation();
  const top = ((minutesOfDay(item.startsAt) - first * 60) / 60) * HOUR_PX;
  const height = Math.max(((minutesOfDay(item.endsAt) - minutesOfDay(item.startsAt)) / 60) * HOUR_PX, 24);
  const individual = item.kind === "individual" ? item.appointment : null;
  const status = individual?.status;
  const closed = status === "done" || status === "no_show";
  const cancelled = !isActive(item);
  const compact = height < COMPACT_BELOW_PX;
  const state = individual ? t(`labels.status.${individual.status}`) : t("thera.group");
  return (
    <Link
      href={individual ? paths.pro.patient(individual.patient_id) : paths.pro.groups}
      aria-label={itemLabel(item, t)}
      // Position and height come from the session's times.
      style={{ top: top + 2, height: height - 4 }}
      className={cn(
        "absolute inset-x-1 flex overflow-hidden rounded-md border-l-4 px-2 text-foreground no-underline transition-colors",
        compact ? "flex-row items-center gap-2" : "flex-col gap-0.5 py-1.5",
        individual && !closed && !cancelled && "border-primary bg-primary-soft hover:bg-selected",
        individual && closed && "border-border-strong bg-muted text-muted-foreground hover:bg-accent",
        !individual && !cancelled && "border border-l-4 border-primary bg-card hover:bg-accent",
        cancelled && "border border-l-4 border-dashed border-border-strong bg-card text-muted-foreground",
      )}
    >
      <span className="truncate text-xs tabular-nums">
        <span className="font-semibold">{formatTime(item.startsAt)}</span>
        {!compact && (
          <>
            {" – "}
            {formatTime(item.endsAt)}
            <span className={cn(individual && !closed && !cancelled && "text-primary")}> · {state}</span>
          </>
        )}
      </span>
      <span className={cn("truncate text-sm font-medium", cancelled && "line-through")}>
        {individual ? individual.patient_name : item.kind === "group" ? item.session.title : null}
      </span>
    </Link>
  );
}

/** The week as a calendar: one column per day, sessions placed on an hour grid. Wide screens. */
function WeekCalendar({ days, items, today }: { days: string[]; items: AgendaItem[]; today: string }) {
  const { first, last } = hoursShown(items);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const nowMinutes = minutesOfDay(new Date().toISOString()) - first * 60;
  const nowVisible = days.includes(today) && nowMinutes >= 0 && nowMinutes <= (last - first) * 60;
  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      <div className="flex border-b border-border">
        <span className="w-16 shrink-0" />
        {days.map((day) => (
          <span
            key={day}
            aria-current={day === today ? "date" : undefined}
            className={cn(
              "min-w-0 flex-1 border-l border-border px-3 py-3 text-sm capitalize",
              day === today ? "bg-primary-soft font-semibold text-primary" : "text-muted-foreground",
            )}
          >
            {formatDayShort(day)}
          </span>
        ))}
      </div>
      <div className="relative flex" style={{ height: hours.length * HOUR_PX }}>
        <div className="relative w-16 shrink-0" aria-hidden="true">
          {hours.map((hour, i) => (
            <span
              key={hour}
              className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums first:translate-y-1"
              style={{ top: i * HOUR_PX }}
            >
              {formatTime(instituteDateTime(today, `${String(hour).padStart(2, "0")}:00`).toISOString())}
            </span>
          ))}
        </div>
        {days.map((day) => (
          <div
            key={day}
            className={cn("relative min-w-0 flex-1 border-l border-border", day === today && "bg-primary-soft/40")}
          >
            {hours.map((hour, i) => (
              <span
                key={hour}
                aria-hidden="true"
                className="absolute inset-x-0 border-t border-border first:border-t-0"
                style={{ top: i * HOUR_PX }}
              />
            ))}
            <ul aria-label={formatDayShort(day)}>
              {itemsOn(items, day).map((item) => (
                <li key={item.id}>
                  <CalendarBlock item={item} first={first} />
                </li>
              ))}
            </ul>
            {nowVisible && day === today && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 z-10 h-0.5 bg-primary"
                style={{ top: (nowMinutes / 60) * HOUR_PX }}
              >
                <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-primary" />
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** One day as a list, chosen from the week strip. Phones and narrow windows. */
function DayList({ items, emptyText }: { items: AgendaItem[]; emptyText: string }) {
  const { t } = useTranslation();
  if (items.length === 0) return <p className="border-t border-border py-4 text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="divide-y divide-border rounded-card border border-border bg-card">
      {items.map((item) => (
        <li key={item.id} className="flex min-h-16 items-center gap-4 px-4 py-3">
          <span className="flex w-16 shrink-0 flex-col whitespace-nowrap tabular-nums">
            <span className="font-semibold">{formatTime(item.startsAt)}</span>
            <span className="text-xs text-muted-foreground">{formatTime(item.endsAt)}</span>
          </span>
          {item.kind === "individual" ? (
            <>
              <Link
                className="inline-flex min-h-11 min-w-0 flex-1 items-center font-semibold text-foreground no-underline wrap-anywhere hover:underline"
                href={paths.pro.patient(item.appointment.patient_id)}
              >
                {item.appointment.patient_name}
              </Link>
              <StatusBadge status={item.appointment.status} />
            </>
          ) : (
            <>
              <Link
                className="inline-flex min-h-11 min-w-0 flex-1 items-center font-semibold text-foreground no-underline wrap-anywhere hover:underline"
                href={paths.pro.groups}
              >
                {item.session.title}
              </Link>
              <Badge variant="tag">{t("thera.group")}</Badge>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Mon planning: the practitioner's week as a working surface. A calendar of the week on wide
 * screens; on a phone, the week strip and the chosen day as a list.
 */
export function SchedulePage() {
  const { t } = useTranslation();
  const today = instituteToday();
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [chosen, setChosen] = useState(today);
  const appointments = useMyAppointments(weekQuery(monday), REFRESH_MS);
  const groups = useGroupSessions();

  const sunday = addDays(monday, 6);
  // Group sessions come for the coming weeks in one list; keep this week's.
  const items = toAgenda(appointments.data ?? [], groups.data ?? []).filter((item) => {
    const day = instituteDate(item.startsAt);
    return day >= monday && day <= sunday;
  });
  const days = weekDays(monday, items, today);
  const selected = days.includes(chosen) ? chosen : days.includes(today) ? today : days[0];
  const active = items.filter(isActive);
  const consultations = active.filter((item) => item.kind === "individual").length;
  const groupCount = active.length - consultations;

  function goTo(nextMonday: string) {
    setMonday(nextMonday);
    setChosen(nextMonday === mondayOf(today) ? today : nextMonday);
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={t("schedule.title")}>
        <div className="flex items-center gap-1" role="group" aria-label={t("planning.chooseWeek")}>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t("planning.previousWeek")}
            onClick={() => goTo(addDays(monday, -7))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="secondary"
            onClick={() => goTo(mondayOf(today))}
            aria-pressed={monday === mondayOf(today)}
            className="aria-pressed:border-selected-border aria-pressed:bg-selected"
          >
            {t("planning.thisWeek")}
          </Button>
          <Button
            variant="secondary"
            size="icon"
            aria-label={t("planning.nextWeek")}
            onClick={() => goTo(addDays(monday, 7))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </PageHeader>

      <div className="-mt-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="text-lg font-semibold tracking-tight tabular-nums" aria-live="polite">
          {formatDayRange(monday, days[days.length - 1])}
        </h2>
        {appointments.data && (
          <p className="text-sm text-muted-foreground">
            {active.length === 0
              ? t("schedule.weekEmpty")
              : [
                  t("schedule.consultations", { count: consultations }),
                  groupCount > 0 && t("schedule.groupSessions", { count: groupCount }),
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </p>
        )}
      </div>

      <QueryState query={appointments}>
        {() => (
          <>
            <section
              className="hidden lg:block"
              aria-label={t("schedule.gridLabel", { range: formatDayRange(monday, sunday) })}
            >
              <WeekCalendar days={days} items={items} today={today} />
            </section>
            <section className="flex flex-col gap-4 lg:hidden" aria-label={formatDayRange(monday, sunday)}>
              <WeekStrip
                days={days}
                today={today}
                selected={selected}
                counts={countByDay(items)}
                onSelect={setChosen}
              />
              <DayList
                items={itemsOn(items, selected)}
                emptyText={t(selected === today ? "thera.todayEmpty" : "thera.dayEmpty")}
              />
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
