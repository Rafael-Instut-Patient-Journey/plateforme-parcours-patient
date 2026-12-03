import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "@/components/ui/input";
import { cn } from "cn";
import { addDays } from "../../../lib/time";

// The agenda's range, as the API accepts it.
const FIRST_DAY = "2000-01-01";
const LAST_DAY = "2100-12-31";

const STEP =
  "inline-flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-md px-2 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-default sm:px-3";

type Props = { day: string; today: string; onChange: (day: string) => void };

/**
 * One period control: step back, today, step forward, in a single segmented bar. Today reads
 * as the current position (tint and outline) rather than a greyed-out button.
 */
export function DayNavigator({ day, today, onChange }: Props) {
  const { t } = useTranslation();
  const onToday = day === today;
  return (
    <div
      className="flex min-w-0 gap-0.5 rounded-lg border border-border-strong bg-card p-0.5 shadow-card"
      role="group"
      aria-label={t("board.chooseDay")}
    >
      {/* Phones: the steps shrink to arrows (their names stay for screen readers), today takes the room. */}
      <button type="button" className={cn(STEP, "max-sm:w-11")} onClick={() => onChange(addDays(day, -1))}>
        <ChevronLeft size={16} strokeWidth={2} aria-hidden="true" />
        <span className="max-sm:sr-only">{t("board.previousDay")}</span>
      </button>
      <button
        type="button"
        className={cn(
          STEP,
          "flex-1",
          onToday && "bg-selected font-semibold text-primary ring-1 ring-selected-border hover:bg-selected",
        )}
        aria-current={onToday ? "date" : undefined}
        disabled={onToday}
        onClick={() => onChange(today)}
      >
        {t("board.today")}
      </button>
      <button type="button" className={cn(STEP, "max-sm:w-11")} onClick={() => onChange(addDays(day, 1))}>
        <span className="max-sm:sr-only">{t("board.nextDay")}</span>
        <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Any date, for planning ahead or looking back: a compact field with its label kept for screen readers. */
export function DayField({ day, onChange, className }: Omit<Props, "today"> & { className?: string }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className={cn("relative min-w-0", className)}>
      <label htmlFor={id} className="sr-only">
        {t("board.day")}
      </label>
      <CalendarDays
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
      />
      <Input
        id={id}
        className="h-12 pl-9 tabular-nums"
        type="date"
        value={day}
        min={FIRST_DAY}
        max={LAST_DAY}
        onChange={(event) => {
          // Typing a year digit by digit passes through 0002, 0020…: wait for a real date.
          const value = event.target.value;
          if (value >= FIRST_DAY && value <= LAST_DAY) onChange(value);
        }}
      />
    </div>
  );
}
