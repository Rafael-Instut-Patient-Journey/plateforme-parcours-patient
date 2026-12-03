import { CalendarDays, ChevronLeft, ChevronRight, List, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";

import { useCareStaff } from "../../api/care_team";
import type { Schemas } from "../../api/core/client";
import { usePlanning } from "../../api/scheduling";
import { formatDayRange, formatDayShort, formatMonth, formatWeekday } from "../../lib/format";
import { useNow } from "../../lib/hooks/useNow";
import { initials } from "../../lib/initials";
import { addDays, instituteDate, instituteToday, mondayOf } from "../../lib/time";
import { QueryState } from "../feedback/QueryState";
import { Button } from "../forms/Button";
import { ResizableSplit } from "../layout/ResizableSplit";
import { addMonths, daysOf, firstOfMonth, periodOf, step, VIEWS, type PlanningView } from "./planning/range";
import { AgendaList, MonthGrid, TimeGrid, toneDot, YearGrid, type Person } from "./planning/views";

// Readable on one screen; the API refuses more.
const MAX_PEOPLE = 12;

/** A person's name with their discipline under it: long names wrap onto a second line, never cut. */
function PersonText({ name, discipline }: { name: string; discipline?: string | null }) {
  return (
    <span className="grid min-w-0 gap-px">
      <span className="text-sm leading-snug font-semibold break-words text-foreground">{name}</span>
      {discipline && <span className="text-sm leading-snug break-words text-muted-foreground">{discipline}</span>}
    </span>
  );
}

/** A month to pick a day from, with a dot under days that have appointments. */
function MiniMonth({ anchor, onPick, busy }: { anchor: string; onPick: (day: string) => void; busy: Set<string> }) {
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

type Display = "calendar" | "list";

/**
 * Several practitioners' appointments in one calendar, like a desktop calendar app: a day (one
 * column per person), a week, a month or a year, as a calendar or as a list. The side panel (a
 * month to jump to a day, and who to show) can be widened or narrowed with its handle.
 */
export function WeekPlanning() {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const today = instituteToday();
  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState<PlanningView>("week");
  const [display, setDisplay] = useState<Display>("calendar");
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const period = periodOf(view, anchor);
  const planning = usePlanning(period.start, period.days, chosen);
  const now = useNow();
  const people = new Map<string, Person>(
    (staff.data ?? [])
      .filter((person) => chosen.includes(person.id))
      .map((person) => [person.id, { ...person, tone: chosen.indexOf(person.id) }]),
  );
  const full = chosen.length >= MAX_PEOPLE;
  const busy = new Set((planning.data ?? []).map((slot) => instituteDate(slot.starts_at)));

  function toggle(id: string) {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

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
  const inPeriod = periodOf(view, today).start === period.start;

  const side = (
    <aside
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-card border border-border bg-card p-4 shadow-card"
      aria-labelledby="planning-who"
    >
      <MiniMonth anchor={anchor} onPick={setAnchor} busy={busy} />
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <h2 id="planning-who" className="font-semibold">
          {t("planning.whoTitle")}
        </h2>
        <span
          className="rounded-md bg-primary-soft px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-primary tabular-nums"
          aria-live="polite"
        >
          {t("planning.chosen", { count: chosen.length, max: MAX_PEOPLE })}
        </span>
      </div>
      <label className="flex h-11 shrink-0 items-center gap-2 rounded-lg border border-input bg-card px-3 text-muted-foreground focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
        <Search size={16} aria-hidden="true" />
        <span className="sr-only">{t("planning.search")}</span>
        <input
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
          type="search"
          value={search}
          placeholder={t("planning.searchPlaceholder")}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <QueryState query={staff}>
        {(list) => {
          const needle = search.trim().toLowerCase();
          const shown = list.filter((p) => `${p.full_name} ${p.discipline ?? ""}`.toLowerCase().includes(needle));
          return shown.length === 0 ? (
            <p className="py-3 text-sm text-muted-foreground">{t("planning.noMatch")}</p>
          ) : (
            <ul className="-mx-2 grid min-h-0 flex-1 content-start gap-0.5 overflow-x-hidden overflow-y-auto max-lg:max-h-90">
              {shown.map((person) => {
                const on = chosen.includes(person.id);
                return (
                  <li key={person.id}>
                    <label
                      className={cn(
                        "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-accent",
                        on && "bg-selected hover:bg-selected",
                        !on && full && "cursor-not-allowed opacity-50",
                      )}
                      data-selected={on}
                      data-disabled={!on && full}
                    >
                      <input
                        type="checkbox"
                        className="size-4.5 shrink-0 cursor-[inherit] accent-primary"
                        checked={on}
                        disabled={!on && full}
                        onChange={() => toggle(person.id)}
                      />
                      <Avatar className="size-8.5 shrink-0" aria-hidden="true">
                        <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">
                          {initials(person.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <PersonText name={person.full_name} discipline={person.discipline} />
                      {on && (
                        <i
                          className={cn("ml-auto size-3 shrink-0 rounded-full", toneDot(chosen.indexOf(person.id)))}
                          aria-hidden="true"
                        />
                      )}
                    </label>
                  </li>
                );
              })}
            </ul>
          );
        }}
      </QueryState>
      {(chosen.length > 0 || full) && (
        <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          {full && <span>{t("planning.limit", { max: MAX_PEOPLE })}</span>}
          <Button variant="quiet" size="sm" className="ml-auto text-primary" onClick={() => setChosen([])}>
            {t("planning.clear")}
          </Button>
        </div>
      )}
    </aside>
  );

  const main = (
    <section
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card"
      aria-labelledby="planning-period"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="planning-period" className="mr-2 text-lg font-semibold tabular-nums first-letter:uppercase">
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
            onValueChange={(next) => setDisplay(next as Display)}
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

      {chosen.length === 0 ? (
        <ZeroState staff={staff.data ?? []} onPick={(ids) => setChosen(ids.slice(0, MAX_PEOPLE))} />
      ) : (
        <QueryState query={planning}>
          {(slots) => (
            <div
              className="-mx-4 min-h-0 flex-1 overflow-auto px-4 focus-visible:outline-2 focus-visible:outline-ring"
              role="region"
              aria-label={t("planning.caption")}
              tabIndex={0}
            >
              {display === "list" ? (
                <AgendaList slots={slots} people={people} todayDate={today} />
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
                    slots: slots.filter(
                      (s) => s.professional_id === person.id && instituteDate(s.starts_at) === anchor,
                    ),
                  }))}
                />
              ) : view === "week" ? (
                <TimeGrid
                  today={inPeriod}
                  nowIso={now.toISOString()}
                  people={people}
                  columns={daysOf(period.start, 7)
                    .filter((day, i) => i < 5 || slots.some((s) => instituteDate(s.starts_at) === day))
                    .map((day) => ({
                      key: day,
                      label: formatDayShort(day),
                      today: day === today,
                      slots: slots.filter((s) => instituteDate(s.starts_at) === day),
                      onOpen: () => openDay(day),
                    }))}
                />
              ) : view === "month" ? (
                <MonthGrid
                  anchor={anchor}
                  start={period.start}
                  days={period.days}
                  slots={slots}
                  people={people}
                  todayDate={today}
                  onOpenDay={openDay}
                />
              ) : (
                <YearGrid
                  anchor={anchor}
                  slots={slots}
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

  return (
    // data-layout="full": the shell gives this working surface the whole width of the screen.
    <div
      data-layout="full"
      className={cn(
        "lg:h-[max(36rem,calc(100dvh-13.75rem))]",
        "in-data-[space=desk]:lg:h-[max(36rem,calc(100dvh-21.875rem))]",
      )}
    >
      <ResizableSplit id="shared-planning" side={side} main={main} className="h-full" />
    </div>
  );
}

/**
 * Nobody chosen yet: rather than an empty calendar, a small picture of the week and a one-tap
 * way in by discipline, built from the staff list itself (only disciplines someone practises).
 */
function ZeroState({ staff, onPick }: { staff: Schemas["UserOut"][]; onPick: (ids: string[]) => void }) {
  const { t } = useTranslation();
  const byDiscipline = new Map<string, string[]>();
  for (const person of staff) {
    if (!person.discipline) continue;
    byDiscipline.set(person.discipline, [...(byDiscipline.get(person.discipline) ?? []), person.id]);
  }
  const disciplines = [...byDiscipline.entries()].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="grid flex-1 content-center justify-items-center gap-5 px-2 py-10 text-center">
      <WeekPicture />
      <div className="grid max-w-sm gap-1.5">
        <p className="text-base font-semibold text-foreground">{t("planning.emptyTitle")}</p>
        <p className="text-sm text-muted-foreground">{t("planning.chooseSomeone")}</p>
      </div>
      {disciplines.length > 0 && (
        <div className="grid max-w-xl justify-items-center gap-2.5">
          <p className="text-sm font-medium text-foreground">{t("planning.quickTitle")}</p>
          <ul className="flex flex-wrap justify-center gap-2">
            {disciplines.map(([discipline, ids]) => (
              <li key={discipline}>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border-strong bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-selected-border hover:bg-selected focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  onClick={() => onPick(ids)}
                >
                  {discipline}
                  <span className="rounded-full bg-muted px-1.5 text-xs font-semibold tabular-nums" aria-hidden="true">
                    {ids.length}
                  </span>
                  <span className="sr-only">· {t("planning.people", { count: ids.length })}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** A week drawn as five soft columns with a rounded path stopping at a few slots: our illustration family. */
function WeekPicture() {
  return (
    <svg viewBox="0 0 168 96" className="h-24 w-auto text-primary" aria-hidden="true" focusable="false">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={8 + i * 32} y="10" width="24" height="76" rx="8" fill="var(--primary-soft)" />
      ))}
      <path
        d="M20 70 C 36 70, 40 34, 52 34 S 72 58, 84 58 S 104 26, 116 26 S 136 50, 148 50"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="1 6"
      />
      {[
        [20, 70],
        [52, 34],
        [84, 58],
        [116, 26],
        [148, 50],
      ].map(([cx, cy], i) => (
        <circle
          key={i}
          cx={cx}
          cy={cy}
          r={i === 2 ? 6 : 4.5}
          fill={i === 2 ? "currentColor" : "var(--card)"}
          stroke="currentColor"
          strokeWidth="2"
        />
      ))}
      <path d="M148 50 q 6 -10 14 -12 q -2 9 -14 12 Z" fill="currentColor" opacity="0.35" />
    </svg>
  );
}
