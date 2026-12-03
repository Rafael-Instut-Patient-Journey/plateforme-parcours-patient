import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { formatDayShort, formatWeekday } from "../../../lib/format";
import { instituteDateTime } from "../../../lib/time";

type Props = {
  days: string[];
  today: string;
  selected: string;
  counts: Record<string, number>;
  onSelect: (day: string) => void;
  className?: string;
};

/**
 * The days of a week as a row of choices: weekday, date, and a dot when sessions take place.
 * Today is drawn in the space colour; the chosen day gets the selected tint and outline.
 */
export function WeekStrip({ days, today, selected, counts, onSelect, className }: Props) {
  const { t } = useTranslation();
  return (
    <div className={cn("flex gap-1", className)} role="group" aria-label={t("thera.weekLabel")}>
      {days.map((day) => {
        const [weekday, ...rest] = formatDayShort(day).split(" ");
        const number = rest.join(" ") || weekday;
        const count = counts[day] ?? 0;
        const isToday = day === today;
        const past = day < today;
        return (
          <button
            key={day}
            type="button"
            aria-pressed={day === selected}
            aria-current={isToday ? "date" : undefined}
            onClick={() => onSelect(day)}
            className={cn(
              "flex min-h-16 min-w-11 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-transparent px-1 py-2 transition-colors hover:bg-accent",
              "aria-pressed:border-selected-border aria-pressed:bg-selected aria-pressed:text-selected-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("text-xs capitalize", isToday ? "font-semibold text-primary" : "text-muted-foreground")}
            >
              {weekday.replace(/\.$/, "")}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "text-lg leading-tight font-semibold tabular-nums",
                isToday && "text-primary",
                past && !isToday && "text-muted-foreground",
              )}
            >
              {number}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                count === 0 ? "bg-transparent" : past ? "bg-muted-foreground" : "bg-primary",
              )}
            />
            <span className="sr-only">
              {formatWeekday(instituteDateTime(day, "12:00").toISOString())}
              {isToday && ` · ${t("thera.today")}`} · {t("thera.sessions", { count })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
