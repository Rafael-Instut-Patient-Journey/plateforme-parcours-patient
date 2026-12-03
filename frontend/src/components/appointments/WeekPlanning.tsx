import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { useCareStaff } from "../../api/care_team";
import type { Schemas } from "../../api/core/client";
import { useWeekPlanning, type PlanningSlot } from "../../api/scheduling";
import { formatDayRange, formatDayShort, formatTime } from "../../lib/format";
import { initials } from "../../lib/initials";
import { addDays, instituteDate, instituteToday, mondayOf } from "../../lib/time";
import { QueryState } from "../feedback/QueryState";
import { Button } from "../forms/Button";

// Readable on one screen; the API refuses more.
const MAX_PEOPLE = 12;
const WEEKDAYS = 5;

const HEAD_CELL =
  "border-b border-border px-2 pt-2 pb-3 text-left align-top text-xs font-semibold text-muted-foreground";
const BODY_CELL = "border-b border-border p-2 text-left align-top";

/** A person's name with their discipline under it: long names wrap onto a second line, never cut. */
function PersonText({ name, discipline }: { name: string; discipline?: string | null }) {
  return (
    <span className="grid min-w-0 gap-px">
      <span className="text-sm leading-snug font-semibold break-words text-foreground">{name}</span>
      {discipline && <span className="text-sm leading-snug break-words text-muted-foreground">{discipline}</span>}
    </span>
  );
}

function Slot({ slot }: { slot: PlanningSlot }) {
  const { t } = useTranslation();
  return (
    <li
      className="grid min-w-0 gap-px rounded-card border border-border bg-card px-2.5 py-2 text-xs shadow-card"
      data-status={slot.status}
    >
      <span
        className={cn(
          "font-semibold whitespace-nowrap tabular-nums",
          slot.status === "done" ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {formatTime(slot.starts_at)}–{formatTime(slot.ends_at)}
      </span>
      <span className={cn("truncate", slot.status === "no_show" ? "text-destructive" : "text-muted-foreground")}>
        {slot.patient_name ?? t("planning.taken")}
      </span>
      {slot.status === "no_show" && <span className="sr-only"> · {t("labels.status.no_show")}</span>}
    </li>
  );
}

/** Several practitioners' weeks side by side: one row per person, one column per weekday. */
export function WeekPlanning() {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const [monday, setMonday] = useState(() => mondayOf(instituteToday()));
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const planning = useWeekPlanning(monday, chosen);
  const days = Array.from({ length: WEEKDAYS }, (_, i) => addDays(monday, i));
  const people = (staff.data ?? []).filter((person) => chosen.includes(person.id));
  const full = chosen.length >= MAX_PEOPLE;
  const thisWeek = monday === mondayOf(instituteToday());

  function toggle(id: string) {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

  return (
    // data-layout="full": the shell gives this working surface the whole width of the screen.
    <div
      data-layout="full"
      className={cn(
        "flex flex-col gap-5 lg:h-[max(32.5rem,calc(100dvh-13.75rem))] lg:flex-row",
        "in-data-[space=desk]:lg:h-[max(32.5rem,calc(100dvh-21.875rem))]",
      )}
    >
      <aside
        className="flex min-h-0 min-w-0 flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card lg:w-80 lg:shrink-0"
        aria-labelledby="planning-who"
      >
        <div className="flex items-center justify-between gap-2">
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

      <section
        className="flex min-h-0 min-w-0 flex-col gap-3 rounded-card border border-border bg-card p-4 shadow-card lg:flex-1"
        aria-labelledby="planning-week"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="planning-week" className="text-lg font-semibold tabular-nums">
            {formatDayRange(days[0], days[WEEKDAYS - 1])}
          </h2>
          {/* One compact period bar; the current week reads as the position (tint and outline). */}
          <div
            className="flex items-center gap-0.5 rounded-lg border border-border-strong bg-card p-0.5 shadow-card"
            role="group"
            aria-label={t("planning.chooseWeek")}
          >
            <Button
              variant="quiet"
              size="icon"
              className="rounded-md"
              aria-label={t("planning.previousWeek")}
              onClick={() => setMonday(addDays(monday, -7))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="quiet"
              className={cn(
                "rounded-md",
                thisWeek && "bg-selected font-semibold text-primary ring-1 ring-selected-border hover:bg-selected",
              )}
              aria-current={thisWeek ? "date" : undefined}
              onClick={() => setMonday(mondayOf(instituteToday()))}
            >
              {t("planning.thisWeek")}
            </Button>
            <Button
              variant="quiet"
              size="icon"
              className="rounded-md"
              aria-label={t("planning.nextWeek")}
              onClick={() => setMonday(addDays(monday, 7))}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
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
                <table className="w-full min-w-220 table-fixed border-separate border-spacing-0">
                  <caption className="sr-only">{t("planning.caption")}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={cn(HEAD_CELL, "w-45")}>
                        {t("planning.person")}
                      </th>
                      {days.map((day) => (
                        <th
                          key={day}
                          scope="col"
                          data-today={day === instituteToday()}
                          className={cn(HEAD_CELL, "capitalize data-[today=true]:text-primary")}
                        >
                          {formatDayShort(day)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {people.map((person) => (
                      <tr key={person.id} className="[&:last-child>*]:border-b-0">
                        <th scope="row" className={cn(BODY_CELL, "font-normal")}>
                          <span className="flex items-start gap-2">
                            <Avatar className="size-8.5 shrink-0" aria-hidden="true">
                              <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">
                                {initials(person.full_name)}
                              </AvatarFallback>
                            </Avatar>
                            <PersonText name={person.full_name} discipline={person.discipline} />
                          </span>
                        </th>
                        {days.map((day) => {
                          const daySlots = slots.filter(
                            (s) => s.professional_id === person.id && instituteDate(s.starts_at) === day,
                          );
                          return (
                            <td
                              key={day}
                              data-today={day === instituteToday()}
                              className={cn(BODY_CELL, "data-[today=true]:bg-primary-soft/45")}
                            >
                              {daySlots.length === 0 ? (
                                <span className="inline-block py-1 text-sm text-muted-foreground opacity-70">
                                  {t("planning.free")}
                                </span>
                              ) : (
                                <ul className="grid gap-1.5">
                                  {daySlots.map((slot) => (
                                    <Slot key={slot.id} slot={slot} />
                                  ))}
                                </ul>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </QueryState>
        )}
      </section>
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
