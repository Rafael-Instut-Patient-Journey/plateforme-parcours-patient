// The shared planning's ways of looking at the same appointments: a time grid (day, week), a month
// grid, a year of small months, and a plain list. Every view reads the same slots and people.
import { Phone } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import type { PlanningSlot } from "../../../api/scheduling";
import { formatDayShort, formatMonth, formatTime, formatWeekday } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { instituteClock, instituteDate, mondayOf } from "../../../lib/time";
import { StatusBadge } from "../../feedback/StatusBadge";
import { AppointmentKindTag } from "../AppointmentKindTag";
import { addMonths, daysOf, firstOfMonth } from "./range";
import { useRovingDay } from "./roving";

export type Person = Schemas["UserOut"] & { tone: number };

/** Five identity tones from the theme's chart colours; a sixth person starts again, with their initials to tell them apart. */
const TONE = [
  "border-chart-1 bg-chart-1/10",
  "border-chart-2 bg-chart-2/10",
  "border-chart-3 bg-chart-3/10",
  "border-chart-4 bg-chart-4/10",
  "border-chart-5 bg-chart-5/10",
];
const DOT = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];
export const toneDot = (tone: number) => DOT[tone % DOT.length];

/** Thin diagonal lines in the border colour: the usual calendar sign for "busy, details hidden". */
export const HATCH = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 5px, var(--border) 5px 6px)" };

const HOUR_PX = 56;

/** A slot whose patient this person may not see: drawn as an unavailability, never with a status. */
export function isHidden(slot: PlanningSlot): boolean {
  return slot.patient_name == null;
}

function minutesOfDay(iso: string): number {
  const [h, m] = instituteClock(iso).split(":").map(Number);
  return h * 60 + m;
}

function slotLabel(slot: PlanningSlot, taken: string, status: string, phone?: string): string {
  return [
    `${formatTime(slot.starts_at)}–${formatTime(slot.ends_at)}`,
    slot.professional_name,
    slot.patient_name ?? taken,
    ...(isHidden(slot) ? [] : [status]),
    ...(slot.kind === "phone" && phone && !isHidden(slot) ? [phone] : []),
  ].join(" · ");
}

/** Side-by-side lanes for overlapping slots in one column, so none hides another. */
function lanes(slots: PlanningSlot[]): Map<string, { lane: number; of: number }> {
  const sorted = [...slots].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const out = new Map<string, { lane: number; of: number }>();
  let group: PlanningSlot[] = [];
  let groupEnd = "";
  const flush = () => {
    const ends: string[] = [];
    const placed = group.map((slot) => {
      let lane = ends.findIndex((end) => end <= slot.starts_at);
      if (lane === -1) lane = ends.length;
      ends[lane] = slot.ends_at;
      return { slot, lane };
    });
    for (const { slot, lane } of placed) out.set(slot.id, { lane, of: ends.length });
    group = [];
  };
  for (const slot of sorted) {
    if (group.length && slot.starts_at >= groupEnd) flush();
    group.push(slot);
    groupEnd = slot.ends_at > groupEnd || group.length === 1 ? slot.ends_at : groupEnd;
  }
  if (group.length) flush();
  return out;
}

type Column = {
  key: string;
  label: string;
  sub?: string;
  today?: boolean;
  /** A narrower, quieter column (the weekend). */
  quiet?: boolean;
  slots: PlanningSlot[];
  onOpen?: () => void;
};

/** Hours down the side, one column per day (week) or per person (day); a line marks now. */
export function TimeGrid({
  columns,
  people,
  today,
  nowIso,
  byPerson = false,
}: {
  columns: Column[];
  people: Map<string, Person>;
  today: boolean;
  nowIso: string;
  /** One column per person (the day view): their initials on each slot would only repeat the heading. */
  byPerson?: boolean;
}) {
  const { t } = useTranslation();
  const all = columns.flatMap((c) => c.slots);
  const first = Math.min(8, ...all.map((s) => Math.floor(minutesOfDay(s.starts_at) / 60)));
  const last = Math.max(19, ...all.map((s) => Math.ceil(minutesOfDay(s.ends_at) / 60)));
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const now = minutesOfDay(nowIso);
  const nowTop = ((now - first * 60) / 60) * HOUR_PX;
  const template = columns.map((c) => (c.quiet ? "minmax(4rem, 0.55fr)" : "minmax(6rem, 1fr)")).join(" ");

  return (
    <div className="grid min-w-0" style={{ gridTemplateColumns: `3.5rem ${template}` }}>
      <div className="sticky top-0 z-20 border-b border-border bg-card" />
      {columns.map((column) => (
        <div
          key={column.key}
          className={cn(
            "sticky top-0 z-20 border-b border-l border-border bg-card px-2 py-2 text-left",
            column.quiet && "px-1.5 whitespace-nowrap text-muted-foreground",
            column.today && "text-primary",
          )}
        >
          {column.onOpen ? (
            <button
              type="button"
              onClick={column.onOpen}
              aria-current={column.today ? "date" : undefined}
              className="-mx-1 grid min-h-11 rounded-md px-1 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className={cn("text-sm capitalize", column.quiet ? "font-medium" : "font-semibold")}>
                {column.label}
              </span>
              {column.sub && <span className="text-xs text-muted-foreground">{column.sub}</span>}
            </button>
          ) : (
            <span className="grid min-h-11 content-center">
              <span className="text-sm font-semibold">{column.label}</span>
              {column.sub && <span className="text-xs text-muted-foreground">{column.sub}</span>}
            </span>
          )}
        </div>
      ))}

      <div className="relative" style={{ height: hours.length * HOUR_PX }} aria-hidden="true">
        {hours.map((h, i) => (
          <span
            key={h}
            className="absolute right-2 -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
            style={{ top: i * HOUR_PX }}
          >
            {i === 0 ? "" : t("planning.hour", { hour: h, hh: String(h).padStart(2, "0") })}
          </span>
        ))}
      </div>
      {columns.map((column) => {
        const placement = lanes(column.slots);
        return (
          <div
            key={column.key}
            className={cn(
              "relative border-l border-border",
              column.quiet && "bg-muted/25",
              column.today && "bg-primary-soft/40",
            )}
            style={{ height: hours.length * HOUR_PX }}
          >
            {hours.map((h, i) => (
              <div
                key={h}
                className="absolute inset-x-0 border-t border-border/70"
                style={{ top: i * HOUR_PX }}
                aria-hidden="true"
              />
            ))}
            {today && column.today && nowTop > 0 && nowTop < hours.length * HOUR_PX && (
              <div className="absolute inset-x-0 z-10 h-0.5 bg-destructive" style={{ top: nowTop }} aria-hidden="true">
                <span className="absolute -top-1 -left-1 size-2.5 rounded-full bg-destructive" />
              </div>
            )}
            <ul>
              {column.slots.map((slot) => {
                const start = minutesOfDay(slot.starts_at) - first * 60;
                const length = Math.max(20, minutesOfDay(slot.ends_at) - minutesOfDay(slot.starts_at));
                const { lane, of } = placement.get(slot.id) ?? { lane: 0, of: 1 };
                return (
                  <TimeGridEvent
                    key={slot.id}
                    slot={slot}
                    person={people.get(slot.professional_id)}
                    showWho={!byPerson && people.size > 1}
                    minutes={length}
                    style={{
                      top: (start / 60) * HOUR_PX + 1,
                      height: (length / 60) * HOUR_PX - 2,
                      left: `calc(${(lane / of) * 100}% + 2px)`,
                      width: `calc(${100 / of}% - 4px)`,
                    }}
                  />
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/**
 * One appointment in the time grid. Its lines follow its length so none is ever cut: up to half an
 * hour, one line (time and name); up to 45 minutes, two; longer, room to breathe. With several people
 * shown, their initials share the time's line.
 */
function TimeGridEvent({
  slot,
  person,
  showWho,
  minutes,
  style,
}: {
  slot: PlanningSlot;
  person?: Person;
  showWho: boolean;
  minutes: number;
  style: CSSProperties;
}) {
  const { t } = useTranslation();
  const hidden = isHidden(slot);
  const oneLine = minutes <= 30;
  const label = slotLabel(
    slot,
    t("planning.taken"),
    t(`labels.status.${slot.status}`),
    t("labels.appointmentKind.phone"),
  );
  const name = (
    <span className={cn("truncate", hidden && "text-muted-foreground")}>
      {slot.patient_name ?? t("planning.taken")}
    </span>
  );
  return (
    <li
      className={cn(
        "absolute flex flex-col overflow-hidden rounded-md border-l-4 px-1.5 text-xs leading-tight text-foreground",
        oneLine ? "justify-center py-0.5" : "gap-0.5 py-1",
        hidden
          ? "border-border-strong bg-muted"
          : [
              TONE[(person?.tone ?? 0) % TONE.length],
              slot.status === "done" && "opacity-70",
              slot.status === "no_show" && "border-destructive bg-destructive-soft",
            ],
        // A phone session: a dashed edge and a small handset, quieter than a status.
        slot.kind === "phone" && !hidden && "border-dashed",
      )}
      style={hidden ? { ...style, ...HATCH } : style}
      data-kind={slot.kind}
      data-hidden={hidden || undefined}
      aria-label={label}
      title={label}
    >
      <span className="flex min-w-0 items-center gap-1">
        <span className={cn("font-semibold whitespace-nowrap tabular-nums", hidden && "text-muted-foreground")}>
          {formatTime(slot.starts_at)}
        </span>
        {slot.kind === "phone" && !hidden && <Phone className="size-3 shrink-0" aria-hidden="true" />}
        {oneLine && name}
        {person && showWho && (
          <span className="ml-auto shrink-0 pl-1 font-medium text-muted-foreground">{initials(person.full_name)}</span>
        )}
      </span>
      {!oneLine && name}
    </li>
  );
}

/**
 * The frame every month grid shares: weekday headings, weeks as rows, and one tab stop moved with the
 * arrow keys (an ARIA grid). `renderDay` draws a day's content; a day opens with Enter or a click.
 */
export function MonthFrame({
  month,
  start,
  days,
  todayDate,
  selected,
  markSelected = false,
  onOpenDay,
  labelOf,
  renderDay,
  label,
  cellClassName,
}: {
  /** "2026-12": days outside it are drawn quieter. */
  month: string;
  start: string;
  days: number;
  todayDate: string;
  /** Where the tab stop sits. */
  selected: string;
  /** Tint the selected day, when choosing a day shows something next to the grid. */
  markSelected?: boolean;
  onOpenDay: (day: string) => void;
  labelOf: (day: string) => string;
  renderDay: (day: string) => ReactNode;
  label: string;
  cellClassName?: string;
}) {
  const grid = daysOf(start, days);
  const { ref: gridRef, onKeyDown: onGridKeyDown, dayProps } = useRovingDay(selected, grid);
  const weeks = Array.from({ length: grid.length / 7 }, (_, i) => grid.slice(i * 7, i * 7 + 7));
  return (
    <div ref={gridRef} role="grid" aria-label={label} className="grid min-w-0 grid-cols-7" onKeyDown={onGridKeyDown}>
      <div role="row" className="contents">
        {grid.slice(0, 7).map((day) => (
          <div
            key={day}
            role="columnheader"
            className="border-b border-border px-1 py-2 text-xs font-semibold text-muted-foreground capitalize sm:px-2"
          >
            {formatDayShort(day).split(" ")[0].replace(".", "")}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} role="row" className="contents">
          {week.map((day) => {
            const inMonth = day.startsWith(month);
            const isSelected = markSelected && day === selected;
            return (
              <div
                key={day}
                role="gridcell"
                aria-selected={markSelected ? isSelected : undefined}
                className="grid border-r border-b border-border [&:nth-child(7n)]:border-r-0"
              >
                <button
                  type="button"
                  {...dayProps(day)}
                  onClick={() => onOpenDay(day)}
                  aria-current={day === todayDate ? "date" : undefined}
                  className={cn(
                    "flex min-w-0 flex-col gap-1 p-1 text-left transition-colors hover:bg-accent focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-1.5",
                    !inMonth && "bg-muted/40 text-muted-foreground",
                    isSelected && "bg-selected ring-1 ring-selected-border ring-inset hover:bg-selected",
                    cellClassName,
                  )}
                  aria-label={labelOf(day)}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-sm tabular-nums",
                      day === todayDate && "bg-primary font-semibold text-primary-foreground",
                    )}
                  >
                    {Number(day.slice(8))}
                  </span>
                  {renderDay(day)}
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Up to four small marks for a day's appointments, for cells too narrow for words (phones). */
export function DayDots({ slots, toneOf }: { slots: PlanningSlot[]; toneOf: (slot: PlanningSlot) => number }) {
  if (slots.length === 0) return null;
  return (
    <span className="flex flex-wrap items-center gap-0.5 px-1" aria-hidden="true">
      {slots
        .slice(0, 4)
        .map((slot) =>
          isHidden(slot) ? (
            <i key={slot.id} className="size-1.5 rounded-full border border-muted-foreground" />
          ) : (
            <i key={slot.id} className={cn("size-1.5 rounded-full", toneDot(toneOf(slot)))} />
          ),
        )}
      {slots.length > 4 && <span className="text-xs leading-none text-muted-foreground">+</span>}
    </span>
  );
}

/** A month as weeks of days, a few appointments per day and a count for the rest; a day opens the day view. */
export function MonthGrid({
  anchor,
  start,
  days,
  slots,
  people,
  todayDate,
  onOpenDay,
}: {
  anchor: string;
  start: string;
  days: number;
  slots: PlanningSlot[];
  people: Map<string, Person>;
  todayDate: string;
  onOpenDay: (day: string) => void;
}) {
  const { t } = useTranslation();
  const byDay = groupByDay(slots);
  const toneOf = (slot: PlanningSlot) => people.get(slot.professional_id)?.tone ?? 0;
  return (
    <MonthFrame
      month={anchor.slice(0, 7)}
      start={start}
      days={days}
      todayDate={todayDate}
      selected={anchor}
      onOpenDay={onOpenDay}
      label={formatMonth(anchor.slice(0, 7))}
      cellClassName="min-h-16 sm:min-h-28"
      labelOf={(day) =>
        `${formatWeekday(`${day}T12:00:00Z`)} · ${t("planning.count", { count: byDay.get(day)?.length ?? 0 })}`
      }
      renderDay={(day) => {
        const items = byDay.get(day) ?? [];
        return (
          <>
            <span className="sm:hidden">
              <DayDots slots={items} toneOf={toneOf} />
            </span>
            <span className="grid min-w-0 gap-1 max-sm:hidden" aria-hidden="true">
              {items.slice(0, 3).map((slot) => (
                <span key={slot.id} className="flex min-w-0 items-center gap-1.5 text-xs">
                  {isHidden(slot) ? (
                    <i className="size-1.5 shrink-0 rounded-full border border-muted-foreground" />
                  ) : (
                    <i className={cn("size-1.5 shrink-0 rounded-full", toneDot(toneOf(slot)))} />
                  )}
                  <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatTime(slot.starts_at)}
                  </span>
                  <span className={cn("truncate", isHidden(slot) && "text-muted-foreground")}>
                    {slot.patient_name ?? t("planning.taken")}
                  </span>
                </span>
              ))}
              {items.length > 3 && (
                <span className="text-xs font-medium text-muted-foreground">
                  {t("planning.more", { count: items.length - 3 })}
                </span>
              )}
            </span>
          </>
        );
      }}
    />
  );
}

/** Twelve small months; a day's shade says how busy it is. A day opens the day view, a month name the month. */
export function YearGrid({
  anchor,
  slots,
  todayDate,
  onOpenDay,
  onOpenMonth,
}: {
  anchor: string;
  slots: PlanningSlot[];
  todayDate: string;
  onOpenDay: (day: string) => void;
  onOpenMonth: (day: string) => void;
}) {
  const { t } = useTranslation();
  const byDay = groupByDay(slots);
  const max = Math.max(1, ...[...byDay.values()].map((list) => list.length));
  const year = anchor.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(`${year}-01-01`, i));
  const yearDays = daysOf(`${year}-01-01`, Number(year) % 4 === 0 ? 366 : 365);
  const { ref: gridRef, onKeyDown: onGridKeyDown, dayProps } = useRovingDay(anchor, yearDays);
  return (
    <div
      ref={gridRef}
      onKeyDown={onGridKeyDown}
      className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
    >
      {months.map((first) => {
        const cells = daysOf(mondayOf(first), 42);
        const weeks = Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
        return (
          <section key={first} aria-label={formatMonth(first.slice(0, 7))}>
            <button
              type="button"
              onClick={() => onOpenMonth(first)}
              className="mb-1 min-h-11 rounded-md px-1 text-sm font-semibold capitalize hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              {formatMonth(first.slice(0, 7))}
            </button>
            <div
              role="grid"
              aria-label={formatMonth(first.slice(0, 7))}
              className="grid grid-cols-7 gap-0.5 text-center"
            >
              <div role="row" className="contents">
                {cells.slice(0, 7).map((day) => (
                  <span
                    key={`h-${day}`}
                    role="columnheader"
                    aria-label={formatDayShort(day).split(" ")[0]}
                    className="text-xs text-muted-foreground capitalize"
                  >
                    {formatDayShort(day).slice(0, 1)}
                  </span>
                ))}
              </div>
              {weeks.map((week) => (
                <div key={week[0]} role="row" className="contents">
                  {week.map((day) => {
                    const count = byDay.get(day)?.length ?? 0;
                    const inMonth = day.slice(0, 7) === first.slice(0, 7);
                    if (!inMonth) return <span key={day} role="gridcell" />;
                    const level = count === 0 ? 0 : Math.ceil((count / max) * 3);
                    return (
                      <span key={day} role="gridcell" className="grid">
                        <button
                          type="button"
                          {...dayProps(day)}
                          onClick={() => onOpenDay(day)}
                          aria-current={day === todayDate ? "date" : undefined}
                          className={cn(
                            "grid aspect-square min-h-7 place-items-center rounded-md text-xs tabular-nums hover:ring-1 hover:ring-border-strong focus-visible:outline-2 focus-visible:outline-ring",
                            level === 1 && "bg-primary/15",
                            level === 2 && "bg-primary/35",
                            level === 3 && "bg-primary/60 font-semibold",
                            day === todayDate && "ring-2 ring-primary",
                          )}
                          aria-label={`${formatWeekday(`${day}T12:00:00Z`)} · ${t("planning.count", { count })}`}
                        >
                          {Number(day.slice(8))}
                        </button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** Every appointment of the period as a list, day by day: the accessible, scannable view. */
export function AgendaList({
  slots,
  people,
  todayDate,
}: {
  slots: PlanningSlot[];
  people: Map<string, Person>;
  todayDate: string;
}) {
  const { t } = useTranslation();
  const byDay = [...groupByDay(slots).entries()].sort(([a], [b]) => a.localeCompare(b));
  if (byDay.length === 0) return <p className="py-10 text-center text-muted-foreground">{t("planning.listEmpty")}</p>;
  return (
    <ol className="grid gap-6">
      {byDay.map(([day, items]) => (
        <li key={day}>
          <h3 className={cn("mb-2 text-sm font-semibold first-letter:uppercase", day === todayDate && "text-primary")}>
            {formatWeekday(`${day}T12:00:00Z`)}
            <span className="ml-2 font-normal text-muted-foreground">
              {t("planning.count", { count: items.length })}
            </span>
          </h3>
          <ul className="divide-y divide-border rounded-card border border-border">
            {items.map((slot) => {
              const person = people.get(slot.professional_id);
              const hidden = isHidden(slot);
              return (
                <li
                  key={slot.id}
                  className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3", hidden && "bg-muted/40")}
                  style={hidden ? HATCH : undefined}
                  data-hidden={hidden || undefined}
                >
                  <span
                    className={cn(
                      "w-32 shrink-0 text-sm font-semibold whitespace-nowrap tabular-nums",
                      hidden && "font-medium text-muted-foreground",
                    )}
                  >
                    {formatTime(slot.starts_at)} – {formatTime(slot.ends_at)}
                  </span>
                  <span className="flex min-w-0 flex-1 basis-48 items-center gap-2.5">
                    <i
                      className={cn(
                        "size-2.5 shrink-0 rounded-full",
                        hidden ? "invisible" : toneDot(person?.tone ?? 0),
                      )}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className={cn("block", hidden ? "text-muted-foreground" : "font-medium")}>
                        {slot.patient_name ?? t("planning.taken")}
                      </span>
                      <span className="block text-sm text-muted-foreground">{slot.professional_name}</span>
                    </span>
                  </span>
                  {!hidden && (
                    <>
                      <AppointmentKindTag kind={slot.kind} />
                      <StatusBadge status={slot.status} />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

export function groupByDay(slots: PlanningSlot[]): Map<string, PlanningSlot[]> {
  const byDay = new Map<string, PlanningSlot[]>();
  for (const slot of slots) {
    const day = instituteDate(slot.starts_at);
    byDay.set(day, [...(byDay.get(day) ?? []), slot]);
  }
  return byDay;
}

export { firstOfMonth };
