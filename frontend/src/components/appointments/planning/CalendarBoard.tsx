// The calendar's toolbar and views, shared by the shared planning and a practitioner's own planning:
// one period at a time (day, week, month, year), as a calendar or a list.
import type { UseQueryResult } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";

import type { PlanningSlot } from "../../../api/scheduling";
import { formatDayRange, formatDayShort, formatMonth, formatWeekday } from "../../../lib/format";
import { useNow } from "../../../lib/hooks/useNow";
import { addDays, instituteDate, instituteToday } from "../../../lib/time";
import { QueryState } from "../../feedback/QueryState";
import { Button } from "../../forms/Button";
import { daysOf, periodOf, step, VIEWS, type PlanningView } from "./range";
import { AgendaList, MonthGrid, TimeGrid, YearGrid, type Person } from "./views";

export type CalendarDisplay = "calendar" | "list";

/** The period a calendar shows, kept by the page so a side panel (e.g. a small month) can move it too. */
export function useCalendarPeriod(initialView: PlanningView = "week") {
  const today = instituteToday();
  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState<PlanningView>(initialView);
  const [display, setDisplay] = useState<CalendarDisplay>("calendar");
  return { today, anchor, setAnchor, view, setView, display, setDisplay, period: periodOf(view, anchor) };
}

export type CalendarPeriod = ReturnType<typeof useCalendarPeriod>;

type Props = {
  state: CalendarPeriod;
  slots: UseQueryResult<PlanningSlot[]>;
  people: Map<string, Person>;
  /** Shown instead of the calendar, e.g. while nobody is chosen. */
  placeholder?: ReactNode;
  /** The region's name for screen readers. */
  label: string;
};

export function CalendarBoard({ state, slots, people, placeholder, label }: Props) {
  const { t } = useTranslation();
  const now = useNow();
  const { today, anchor, setAnchor, view, setView, display, setDisplay, period } = state;
  const inPeriod = periodOf(view, today).start === period.start;

  function openDay(day: string) {
    setAnchor(day);
    setView("day");
  }

  const title =
    view === "day"
      ? formatWeekday(`${anchor}T12:00:00Z`)
      : view === "week"
        ? formatDayRange(period.start, addDays(period.start, 6))
        : view === "month"
          ? formatMonth(anchor.slice(0, 7))
          : anchor.slice(0, 4);

  return (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card"
      aria-labelledby="calendar-period"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="calendar-period" className="mr-2 text-lg font-semibold tabular-nums first-letter:uppercase">
            {title}
          </h2>
          <div className="flex items-center gap-0.5" role="group" aria-label={t("planning.choosePeriod")}>
            <Button
              variant="quiet"
              size="icon"
              aria-label={t("planning.previous")}
              onClick={() => setAnchor(step(view, anchor, -1))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              className={cn(
                inPeriod &&
                  anchor === today &&
                  "bg-selected text-primary ring-1 ring-selected-border hover:bg-selected",
              )}
              aria-current={anchor === today ? "date" : undefined}
              onClick={() => setAnchor(today)}
            >
              {t("planning.today")}
            </Button>
            <Button
              variant="quiet"
              size="icon"
              aria-label={t("planning.next")}
              onClick={() => setAnchor(step(view, anchor, 1))}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={view}
            onValueChange={(next) => setView(next as PlanningView)}
            aria-label={t("planning.viewLabel")}
          >
            {VIEWS.map((v) => (
              <SegmentedItem key={v} value={v}>
                {t(`planning.view.${v}`)}
              </SegmentedItem>
            ))}
          </Segmented>
          <Segmented
            value={display}
            onValueChange={(next) => setDisplay(next as CalendarDisplay)}
            aria-label={t("planning.displayLabel")}
          >
            <SegmentedItem value="calendar" aria-label={t("planning.display.calendar")}>
              <CalendarDays aria-hidden="true" />
              <span className="max-xl:sr-only">{t("planning.display.calendar")}</span>
            </SegmentedItem>
            <SegmentedItem value="list" aria-label={t("planning.display.list")}>
              <List aria-hidden="true" />
              <span className="max-xl:sr-only">{t("planning.display.list")}</span>
            </SegmentedItem>
          </Segmented>
        </div>
      </div>

      {placeholder ?? (
        <QueryState query={slots}>
          {(list) => (
            <div
              className="-mx-4 min-h-0 flex-1 overflow-auto px-4 focus-visible:outline-2 focus-visible:outline-ring"
              role="region"
              aria-label={label}
              tabIndex={0}
            >
              {display === "list" ? (
                <AgendaList slots={list} people={people} todayDate={today} />
              ) : view === "day" ? (
                <TimeGrid
                  today={anchor === today}
                  nowIso={now.toISOString()}
                  people={people}
                  columns={[...people.values()].map((person) => ({
                    key: person.id,
                    label: person.full_name,
                    sub: person.discipline ?? undefined,
                    today: anchor === today,
                    slots: list.filter((s) => s.professional_id === person.id && instituteDate(s.starts_at) === anchor),
                  }))}
                />
              ) : view === "week" ? (
                <TimeGrid
                  today={inPeriod}
                  nowIso={now.toISOString()}
                  people={people}
                  columns={daysOf(period.start, 7)
                    .filter((day, i) => i < 5 || list.some((s) => instituteDate(s.starts_at) === day))
                    .map((day) => ({
                      key: day,
                      label: formatDayShort(day),
                      today: day === today,
                      slots: list.filter((s) => instituteDate(s.starts_at) === day),
                      onOpen: () => openDay(day),
                    }))}
                />
              ) : view === "month" ? (
                <MonthGrid
                  anchor={anchor}
                  start={period.start}
                  days={period.days}
                  slots={list}
                  people={people}
                  todayDate={today}
                  onOpenDay={openDay}
                />
              ) : (
                <YearGrid
                  anchor={anchor}
                  slots={list}
                  todayDate={today}
                  onOpenDay={openDay}
                  onOpenMonth={(day) => {
                    setAnchor(day);
                    setView("month");
                  }}
                />
              )}
            </div>
          )}
        </QueryState>
      )}
    </section>
  );
}
