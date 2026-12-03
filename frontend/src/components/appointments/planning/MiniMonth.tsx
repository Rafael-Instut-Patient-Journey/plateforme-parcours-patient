import { ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { formatDayShort, formatMonth, formatWeekday } from "../../../lib/format";
import { instituteToday, mondayOf } from "../../../lib/time";
import { Button } from "../../forms/Button";
import { addMonths, daysOf, firstOfMonth } from "./range";
import { useRovingDay } from "./roving";

/**
 * A month to pick a day from, with a dot under days that have appointments. Built as an ARIA grid:
 * one tab stop, arrows move by day and week, Home/End to the week's ends, Page Up/Down change month.
 */
export function MiniMonth({
  anchor,
  onPick,
  busy,
}: {
  anchor: string;
  onPick: (day: string) => void;
  busy: Set<string>;
}) {
  const { t } = useTranslation();
  const titleId = useId();
  const [shown, setShown] = useState(firstOfMonth(anchor));
  const today = instituteToday();
  const cells = daysOf(mondayOf(shown), 42);
  // Follow the main calendar when it moves to another month.
  const [followed, setFollowed] = useState(anchor);
  if (followed !== anchor) {
    setFollowed(anchor);
    if (!cells.includes(anchor)) setShown(firstOfMonth(anchor));
  }
  const {
    ref: gridRef,
    onKeyDown: onGridKeyDown,
    dayProps,
  } = useRovingDay(anchor, cells, (day) => setShown(firstOfMonth(day)));
  const weeks = Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  return (
    <div className="grid w-full max-w-80 gap-1">
      <div className="flex items-center justify-between">
        <span id={titleId} className="text-sm font-semibold first-letter:uppercase" aria-live="polite">
          {formatMonth(shown.slice(0, 7))}
        </span>
        <span className="flex">
          <Button
            variant="quiet"
            size="icon-sm"
            aria-label={t("planning.previousMonth")}
            onClick={() => setShown(addMonths(shown, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="quiet"
            size="icon-sm"
            aria-label={t("planning.nextMonth")}
            onClick={() => setShown(addMonths(shown, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </span>
      </div>
      <div
        ref={gridRef}
        role="grid"
        aria-labelledby={titleId}
        aria-describedby={`${titleId}-keys`}
        className="grid grid-cols-7 text-center"
        onKeyDown={onGridKeyDown}
      >
        <div role="row" className="contents">
          {cells.slice(0, 7).map((day) => (
            <span
              key={day}
              role="columnheader"
              aria-label={formatDayShort(day).split(" ")[0]}
              className="py-1 text-xs text-muted-foreground capitalize"
            >
              {formatDayShort(day).slice(0, 1)}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="contents">
            {week.map((day) => {
              const inMonth = day.slice(0, 7) === shown.slice(0, 7);
              return (
                <span key={day} role="gridcell" aria-selected={day === anchor} className="grid">
                  <button
                    type="button"
                    {...dayProps(day)}
                    onClick={() => onPick(day)}
                    aria-label={formatWeekday(`${day}T12:00:00Z`)}
                    aria-current={day === today ? "date" : undefined}
                    className={cn(
                      "relative grid h-9 place-items-center rounded-md text-sm tabular-nums transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring",
                      !inMonth && "text-muted-foreground/60",
                      day === anchor && "bg-selected font-semibold ring-1 ring-selected-border hover:bg-selected",
                      day === today && "font-semibold text-primary",
                    )}
                  >
                    {Number(day.slice(8))}
                    {busy.has(day) && (
                      <i className="absolute bottom-1 size-1 rounded-full bg-primary" aria-hidden="true" />
                    )}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <span id={`${titleId}-keys`} className="sr-only">
        {t("planning.gridKeys")}
      </span>
    </div>
  );
}
