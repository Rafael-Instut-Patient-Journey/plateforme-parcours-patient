import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { formatDayShort, formatMonth, formatWeekday } from "../../../lib/format";
import { instituteToday, mondayOf } from "../../../lib/time";
import { Button } from "../../forms/Button";
import { addMonths, daysOf, firstOfMonth } from "./range";

/** A month to pick a day from, with a dot under days that have appointments. */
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
  const [shown, setShown] = useState(firstOfMonth(anchor));
  const today = instituteToday();
  const cells = daysOf(mondayOf(shown), 42);
  // Follow the main calendar when it moves to another month.
  if (firstOfMonth(anchor) !== shown && !cells.includes(anchor)) setShown(firstOfMonth(anchor));
  return (
    <div className="grid gap-1" aria-label={t("planning.pickDay")} role="group">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold capitalize">{formatMonth(shown.slice(0, 7))}</span>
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
      <div className="grid grid-cols-7 text-center text-xs text-muted-foreground" aria-hidden="true">
        {cells.slice(0, 7).map((day) => (
          <span key={day} className="py-1 capitalize">
            {formatDayShort(day).slice(0, 1)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center">
        {cells.map((day) => {
          const inMonth = day.slice(0, 7) === shown.slice(0, 7);
          return (
            <button
              key={day}
              type="button"
              onClick={() => onPick(day)}
              aria-label={formatWeekday(`${day}T12:00:00Z`)}
              aria-pressed={day === anchor}
              className={cn(
                "relative grid h-9 place-items-center rounded-md text-sm tabular-nums transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring",
                !inMonth && "text-muted-foreground/60",
                day === anchor && "bg-selected font-semibold ring-1 ring-selected-border hover:bg-selected",
                day === today && "text-primary font-semibold",
              )}
            >
              {Number(day.slice(8))}
              {busy.has(day) && <i className="absolute bottom-1 size-1 rounded-full bg-primary" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
