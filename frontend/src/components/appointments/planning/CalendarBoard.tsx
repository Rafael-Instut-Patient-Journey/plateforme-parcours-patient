// The calendar's toolbar and views, shared by the shared planning and a practitioner's own planning:
// one period at a time (day, week, month, year), as a calendar or a list.
import type { UseQueryResult } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, ChevronRight, List } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Segmented, SegmentedItem } from "@/components/ui/segmented";

import type { PlanningSlot } from "../../../api/scheduling";
import { formatDayRange, formatDayShort, formatMonth, formatWeekday } from "../../../lib/format";
import { useMediaQuery } from "../../../lib/hooks/useMediaQuery";
import { useNow } from "../../../lib/hooks/useNow";
import { addDays, instituteDate, instituteToday } from "../../../lib/time";
import { QueryState } from "../../feedback/QueryState";
import { Button } from "../../forms/Button";
import { daysOf, periodOf, step, VIEWS, type PlanningView } from "./range";
import { AgendaList, MonthGrid, TimeGrid, YearGrid, type Person } from "./views";

export type CalendarDisplay = "calendar" | "list";

/** Phones: too narrow for a week of columns. */
export const PHONE_QUERY = "(max-width: 639px)";

/**
 * The period a calendar shows, kept by the page so a side panel (e.g. a small month) can move it too.
 * On a phone it opens on today, as `phoneDisplay` (a list when several people share the day).
 */
export function useCalendarPeriod(initialView: PlanningView = "week", phoneDisplay: CalendarDisplay = "list") {
  const today = instituteToday();
  const phone = typeof window !== "undefined" && window.matchMedia?.(PHONE_QUERY).matches;
  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState<PlanningView>(phone ? "day" : initialView);
  const [display, setDisplay] = useState<CalendarDisplay>(phone ? phoneDisplay : "calendar");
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
  // A week of columns can't be read on a phone: there it is always the list.
  const phone = useMediaQuery(PHONE_QUERY);
  const weekAsList = phone && view === "week";
  const shown = weekAsList ? "list" : display;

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
      {/* Always the same places, whatever the view: the period and its arrows on top, then how to look
          at it. On a phone the views take a row of their own. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
        <h2
          id="calendar-period"
          className="order-1 min-w-0 basis-full text-lg font-semibold tabular-nums first-letter:uppercase sm:flex-1 sm:basis-0"
        >
          {title}
        </h2>
        <div className="order-2 flex items-center gap-0.5" role="group" aria-label={t("planning.choosePeriod")}>
          <Button
            variant="quiet"
            size="icon"
            aria-label={t("planning.previous")}
            onClick={() => setAnchor(step(view, anchor, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          {/* An action, not a state: a plain outline button, whether or not today is on screen. */}
          <Button
            variant="secondary"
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
        <span className="order-3 hidden basis-full sm:block" aria-hidden="true" />
        <Segmented
          value={view}
          onValueChange={(next) => setView(next as PlanningView)}
          aria-label={t("planning.viewLabel")}
          className="order-4 max-sm:w-full"
        >
          {VIEWS.map((v) => (
            <SegmentedItem key={v} value={v} className="max-sm:flex-1 max-sm:px-2">
              {t(`planning.view.${v}`)}
            </SegmentedItem>
          ))}
        </Segmented>
        {!weekAsList && (
          <Segmented
            value={display}
            onValueChange={(next) => setDisplay(next as CalendarDisplay)}
            aria-label={t("planning.displayLabel")}
            className="order-3 ml-auto sm:order-5"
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
        )}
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
              {shown === "list" ? (
                <AgendaList slots={list} people={people} todayDate={today} />
              ) : view === "day" ? (
                <TimeGrid
                  byPerson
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
                  columns={daysOf(period.start, 7).map((day, i) => ({
                    key: day,
                    label: formatDayShort(day),
                    today: day === today,
                    quiet: i >= 5,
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
