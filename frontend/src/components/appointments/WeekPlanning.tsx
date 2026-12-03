import { Search } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import { useCareStaff } from "../../api/care_team";
import type { Schemas } from "../../api/core/client";
import { usePlanning } from "../../api/scheduling";
import { initials } from "../../lib/initials";
import { formatWeekday } from "../../lib/format";
import { instituteDate } from "../../lib/time";
import { QueryState } from "../feedback/QueryState";
import { Button } from "../forms/Button";
import { CalendarBoard, useCalendarPeriod } from "./planning/CalendarBoard";
import { CalendarLayout } from "./planning/CalendarLayout";
import { MiniMonth } from "./planning/MiniMonth";
import { toneDot, type Person } from "./planning/views";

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

/**
 * Several practitioners' appointments in one calendar, like a desktop calendar app: a day (one
 * column per person), a week, a month or a year, as a calendar or as a list. The side panel (a
 * month to jump to a day, and who to show) can be widened or narrowed with its handle.
 */
export function WeekPlanning() {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const calendar = useCalendarPeriod();
  const { anchor, setAnchor, period } = calendar;
  const [chosen, setChosen] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const planning = usePlanning(period.start, period.days, chosen);
  const people = new Map<string, Person>(
    (staff.data ?? [])
      .filter((person) => chosen.includes(person.id))
      .map((person) => [person.id, { ...person, tone: chosen.indexOf(person.id) }]),
  );
  const full = chosen.length >= MAX_PEOPLE;
  const busy = new Set((planning.data ?? []).map((slot) => instituteDate(slot.starts_at)));
  const day = formatWeekday(`${anchor}T12:00:00Z`);

  function toggle(id: string) {
    setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  }

  const side = (compact: boolean) => (
    <div
      className={cn("flex min-h-0 flex-1 flex-col gap-4", compact && "sm:grid sm:grid-cols-2 sm:items-start sm:gap-6")}
    >
      <MiniMonth
        anchor={anchor}
        onPick={(picked) => {
          setAnchor(picked);
          if (compact && chosen.length > 0) setPanelOpen(false);
        }}
        busy={busy}
      />
      <div className={cn("flex min-h-0 flex-1 flex-col gap-3", !compact && "border-t border-border pt-3")}>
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
              <FadingList className={compact ? "max-h-72" : "max-lg:max-h-90"}>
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
              </FadingList>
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
      </div>
    </div>
  );

  const main = (
    <CalendarBoard
      state={calendar}
      slots={planning}
      people={people}
      label={t("planning.caption")}
      placeholder={
        chosen.length === 0 ? (
          <ZeroState
            staff={staff.data ?? []}
            onPick={(ids) => setChosen(ids.slice(0, MAX_PEOPLE))}
            onChooseOne={panelOpen ? undefined : () => setPanelOpen(true)}
          />
        ) : undefined
      }
    />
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
      <CalendarLayout
        id="shared-planning"
        side={side}
        main={main}
        label={t("planning.panelLabel")}
        summary={
          chosen.length === 0
            ? t("planning.panelNobody", { day })
            : t("planning.panelSummary", { count: chosen.length, day })
        }
        open={panelOpen}
        onOpenChange={setPanelOpen}
        className="h-full"
      />
    </div>
  );
}

/** A scrolling list that fades at its bottom edge while more is below, so the cut never looks like the end. */
function FadingList({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  const measure = () => {
    const list = ref.current;
    if (list) setMore(list.scrollHeight - list.scrollTop - list.clientHeight > 4);
  };
  useEffect(() => {
    measure();
    const list = ref.current;
    if (!list) return;
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  });
  return (
    <div className="relative -mx-2 flex min-h-0 flex-1 flex-col">
      <ul
        ref={ref}
        onScroll={measure}
        className={cn("grid min-h-0 flex-1 content-start gap-0.5 overflow-x-hidden overflow-y-auto", className)}
      >
        {children}
      </ul>
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-card to-transparent transition-opacity",
          more ? "opacity-100" : "opacity-0",
        )}
        aria-hidden="true"
      />
    </div>
  );
}

/**
 * Nobody chosen yet: rather than an empty calendar, a small picture of the week and a one-tap
 * way in by discipline, built from the staff list itself (only disciplines someone practises).
 */
function ZeroState({
  staff,
  onPick,
  onChooseOne,
}: {
  staff: Schemas["UserOut"][];
  onPick: (ids: string[]) => void;
  /** Opens the folded panel, on tablets and phones. */
  onChooseOne?: () => void;
}) {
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
      {onChooseOne && (
        <Button variant="secondary" onClick={onChooseOne} className="lg:hidden">
          {t("planning.choosePeople")}
        </Button>
      )}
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
