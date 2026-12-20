"use client";

import {
  Armchair,
  CalendarClock,
  ChevronDown,
  Download,
  QrCode,
  Search,
  SlidersHorizontal,
  Stethoscope,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useDayBoard } from "../../../api/reception";
import { useAppointmentRooms } from "../../../api/rooms";
import type { Appointment } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatTime, formatWeekday } from "../../../lib/format";
import { paths } from "@/lib/paths";
import { Button } from "../../../components/forms/Button";
import { downloadCsv } from "../../../lib/csv";
import { instituteDateTime, instituteToday } from "../../../lib/time";
import { useNow } from "../../../lib/hooks/useNow";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { AppointmentCard } from "./AppointmentCard";
import { BookingDialog } from "./BookingDialog";
import { ClosedAppointmentCard } from "./ClosedAppointmentCard";
import { actionsFor, groupBoard, minutesLate, type DayKind } from "./board";
import { DayField, DayNavigator } from "./DayNavigator";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "cn";

const DAY_PARAM = "jour";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function ReceptionBoardPage() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const today = instituteToday();
  // A hand-edited or stale link falls back to today rather than an error page.
  const requested = params.get(DAY_PARAM);
  const day = requested && ISO_DAY.test(requested) ? requested : today;
  const board = useDayBoard(day);
  const rooms = useAppointmentRooms((board.data ?? []).map((a) => a.id));
  const [search, setSearch] = useState("");
  // Phones: the date field and the export fold behind one control so arrivals come first.
  const [toolsOpen, setToolsOpen] = useState(false);
  const toolsId = useId();
  const searchId = useId();
  const now = useNow();
  const isToday = day === today;
  const isFuture = day > today;
  const isPast = day < today;
  const dayKind: DayKind = isPast ? "past" : isFuture ? "future" : "today";
  const title = isToday ? t("board.titleToday") : t("board.title");
  usePageTitle(title);

  function goTo(next: string) {
    // Each day is a history entry: Back returns to the day seen before.
    router.push(next === today ? pathname : `${pathname}?${new URLSearchParams({ [DAY_PARAM]: next })}`);
  }

  function cardProps(a: Appointment) {
    return { appointment: a, now, live: isToday, actions: actionsFor(a, dayKind, now), room: rooms.get(a.id) };
  }

  function exportDay(list: Appointment[]) {
    downloadCsv(
      `rendez-vous-${day}.csv`,
      [t("export.start"), t("export.end"), t("export.patient"), t("export.practitioner"), t("export.status")],
      list.map((a) => [
        formatTime(a.starts_at),
        formatTime(a.ends_at),
        a.patient_name,
        a.professional_name,
        t(`labels.status.${a.status}`),
      ]),
    );
  }

  const dayLabel = formatWeekday(instituteDateTime(day, "12:00").toISOString());
  const term = search.trim();

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <header className="flex items-end justify-between gap-4">
        <div className="grid min-w-0 gap-1">
          <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">{dayLabel}</p>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{title}</h1>
        </div>
        <div className="flex shrink-0 gap-2">
          {/* For the tablet at the entrance: patients scan its code to say they've arrived. */}
          <Link
            href={paths.reception.kiosk}
            className={cn(buttonVariants({ variant: "outline" }), "max-sm:w-11 max-sm:px-0")}
          >
            <QrCode aria-hidden="true" />
            <span className="max-sm:sr-only">{t("kiosk.open")}</span>
          </Link>
          <BookingDialog day={day} />
        </div>
      </header>

      {/* One toolbar: the day's search, then the period control and its secondary tools. */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
        <div className="grid min-w-0 gap-1.5 lg:max-w-xl lg:flex-1">
          <label htmlFor={searchId} className="text-sm font-medium">
            {t("board.searchDay")}
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground"
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              id={searchId}
              className="h-12 pl-11 shadow-card"
              type="search"
              placeholder={t("board.searchPlaceholder")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              autoComplete="off"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:ml-auto lg:flex-nowrap">
          <div className="flex min-w-0 gap-2">
            <div className="min-w-0 flex-1">
              <DayNavigator day={day} today={today} onChange={goTo} />
            </div>
            <Button
              variant="secondary"
              size="icon"
              className="sm:hidden"
              aria-label={t("board.tools")}
              aria-expanded={toolsOpen}
              aria-controls={toolsId}
              onClick={() => setToolsOpen(!toolsOpen)}
            >
              <SlidersHorizontal aria-hidden="true" />
            </Button>
          </div>
          <div id={toolsId} className={cn("gap-2 sm:flex sm:items-center", toolsOpen ? "flex" : "hidden")}>
            <DayField className="flex-1 sm:w-44 sm:flex-none" day={day} onChange={goTo} />
            {board.data && board.data.length > 0 && (
              <Button variant="quiet" onClick={() => exportDay(board.data)}>
                <Download aria-hidden="true" />
                {t("export.csv")}
              </Button>
            )}
          </div>
        </div>
      </div>

      {term && (
        <Link
          className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-sm text-sm font-medium text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href={`${paths.reception.patients}?${new URLSearchParams({ q: term })}`}
        >
          <Search size={14} strokeWidth={2} aria-hidden="true" />
          {t("board.searchAll", { term })}
        </Link>
      )}

      <QueryState
        query={board}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: isToday ? t("board.emptyToday") : t("board.emptyDay"),
        }}
      >
        {(list) => {
          const totals = groupBoard(list);
          const needle = term.toLocaleLowerCase();
          const visible = list.filter((a) =>
            [a.patient_name, a.professional_name].some((value) => value.toLocaleLowerCase().includes(needle)),
          );
          const lanes = groupBoard(visible);
          // Late = should have started a few minutes ago and hasn't arrived: read from the clock, never guessed.
          const late = isToday ? totals.upcoming.filter((a) => minutesLate(a, now) > 0).length : 0;
          const booked = list.length - totals.cancelled.length;
          // Appointments a past day left open: someone forgot to mark them, so they stay in view.
          const unresolved = [...lanes.waiting, ...lanes.inSession, ...lanes.upcoming];
          const unresolvedTotal = totals.waiting.length + totals.inSession.length + totals.upcoming.length;
          const manageRow = (a: Appointment) => <AppointmentCard key={a.id} {...cardProps(a)} manageable row />;
          const manage = (a: Appointment) => <AppointmentCard key={a.id} {...cardProps(a)} manageable />;
          const show = (a: Appointment) => (
            <ClosedAppointmentCard key={a.id} appointment={a} actions={actionsFor(a, dayKind, now)} />
          );
          return (
            <>
              {/* Two by two on a phone, so a label never breaks inside a word ("rendez-vous"). */}
              <ul
                className="grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border shadow-card sm:flex"
                aria-live="polite"
                aria-label={t("board.summary")}
              >
                {isToday && <Count value={totals.waiting.length} label={t("board.count.waiting")} tone="primary" />}
                {isToday && <Count value={late} label={t("board.count.late")} tone={late > 0 ? "warning" : "quiet"} />}
                {isToday && <Count value={totals.inSession.length} label={t("board.count.inSession")} />}
                {isPast && unresolvedTotal > 0 && (
                  <Count value={unresolvedTotal} label={t("board.count.unresolved")} tone="warning" />
                )}
                {isPast && <Count value={totals.noShow.length} label={t("board.count.noShow")} />}
                {isFuture && totals.cancelled.length > 0 && (
                  <Count value={totals.cancelled.length} label={t("board.count.cancelled")} tone="quiet" />
                )}
                <Count value={booked} label={t("board.count.total", { count: booked })} tone="quiet" />
              </ul>
              {visible.length === 0 && (
                <p role="status" className="text-sm text-muted-foreground">
                  {t("board.noMatch")}
                </p>
              )}
              {isToday && (
                <section
                  className="overflow-hidden rounded-card border border-border bg-card shadow-card"
                  aria-labelledby="board-live"
                >
                  <LiveHeader updatedAt={board.dataUpdatedAt} stale={board.isRefetchError} />
                  <div className="flex flex-col gap-6 px-4 pt-2 pb-4 md:px-5 md:pb-5">
                    <Lane
                      icon={Armchair}
                      title={t("board.lane.waiting")}
                      items={lanes.waiting}
                      empty={t("board.lane.waitingEmpty")}
                    >
                      {manageRow}
                    </Lane>
                    <Lane
                      icon={Stethoscope}
                      title={t("board.lane.inSession")}
                      items={lanes.inSession}
                      empty={t("board.lane.inSessionEmpty")}
                    >
                      {manageRow}
                    </Lane>
                    <Lane
                      icon={CalendarClock}
                      title={t("board.lane.upcoming")}
                      items={lanes.upcoming}
                      empty={t("board.lane.upcomingEmpty")}
                    >
                      {manageRow}
                    </Lane>
                  </div>
                </section>
              )}
              {isFuture && (
                <Lane
                  icon={CalendarClock}
                  title={t("board.lane.planned")}
                  items={lanes.upcoming}
                  empty={t("board.lane.plannedEmpty")}
                  wide
                >
                  {manage}
                </Lane>
              )}
              {isPast && unresolved.length > 0 && (
                <Lane icon={TriangleAlert} title={t("board.lane.unresolved")} items={unresolved} empty="" wide>
                  {manage}
                </Lane>
              )}
              {lanes.done.length + lanes.noShow.length + lanes.cancelled.length > 0 && (
                <div className="grid divide-y divide-border rounded-card border border-border bg-card shadow-card">
                  <ClosedLane title={t("board.lane.done")} items={lanes.done} open={isPast}>
                    {show}
                  </ClosedLane>
                  <ClosedLane title={t("board.lane.noShow")} items={lanes.noShow} open={isPast} tone="destructive">
                    {show}
                  </ClosedLane>
                  <ClosedLane title={t("board.lane.cancelled")} items={lanes.cancelled}>
                    {show}
                  </ClosedLane>
                </div>
              )}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}

/** The live board's heading: what it is, that it keeps itself current, and when it last did. */
function LiveHeader({ updatedAt, stale }: { updatedAt: number; stale: boolean }) {
  const { t } = useTranslation();
  const time = updatedAt ? formatTime(new Date(updatedAt).toISOString()) : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-border bg-muted/60 px-4 py-3 md:px-5">
      <h2 id="board-live" className="flex items-center gap-2.5 text-base font-semibold tracking-tight">
        {t("board.live.title")}
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold",
            stale ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary",
          )}
        >
          <span className="relative flex size-2" aria-hidden="true">
            {!stale && (
              <span className="absolute inline-flex size-full rounded-full bg-current opacity-60 motion-safe:animate-ping" />
            )}
            <span className="relative inline-flex size-2 rounded-full bg-current" />
          </span>
          {stale ? t("board.live.offline") : t("board.live.badge")}
        </span>
      </h2>
      {time && (
        <p className={cn("text-sm tabular-nums", stale ? "font-medium text-warning" : "text-muted-foreground")}>
          {stale ? t("board.live.stale", { time }) : t("board.live.updatedAt", { time })}
        </p>
      )}
    </div>
  );
}

type Tone = "primary" | "warning" | "quiet" | "default";

function Count({ value, label, tone = "default" }: { value: number; label: string; tone?: Tone }) {
  return (
    <li
      data-tone={tone}
      className="flex min-w-0 flex-1 items-baseline gap-2 bg-card px-4 py-3 last:odd:col-span-2 sm:flex-col sm:gap-1 sm:px-3 md:flex-row md:gap-2.5 md:px-5 md:py-4"
    >
      <strong
        className={cn(
          "font-heading text-2xl leading-none font-semibold tracking-tight tabular-nums md:text-3xl",
          tone === "primary" && "text-primary",
          tone === "warning" && "text-warning",
          tone === "quiet" && "text-muted-foreground",
        )}
      >
        {value}
      </strong>
      <span className="text-xs leading-snug text-muted-foreground md:text-sm">{label}</span>
    </li>
  );
}

type LaneProps = { title: string; items: Appointment[]; children: (a: Appointment) => React.ReactNode };

function Lane({
  icon: Icon,
  title,
  items,
  empty,
  wide,
  children,
}: LaneProps & { icon: LucideIcon; empty: string; wide?: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <section className={cn("flex min-w-0 flex-col", wide && "gap-3")} aria-labelledby={id}>
      <div className="flex min-h-11 items-center gap-2.5 border-b border-border">
        {/* The icon is decoration: the lane's accessible name stays its plain title. */}
        <h2 id={id} className="flex items-center gap-2 text-sm font-semibold tracking-tight">
          <Icon className="text-primary" size={17} strokeWidth={1.75} aria-hidden="true" /> {title}
        </h2>
        <Badge variant="count" aria-label={t("board.laneCount", { count: items.length })}>
          {items.length}
        </Badge>
      </div>
      {items.length === 0 ? (
        <p className="pt-3 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul
          className={
            wide ? "grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3" : "flex flex-col divide-y divide-border"
          }
        >
          {items.map(children)}
        </ul>
      )}
    </section>
  );
}

/** Done, missed and cancelled appointments: out of the way, one click to check or undo. */
function ClosedLane({ title, items, open, tone, children }: LaneProps & { open?: boolean; tone?: "destructive" }) {
  if (items.length === 0) return null;
  return (
    <details className="group/closed" open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 rounded-card pr-3 pl-4 text-sm font-semibold text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring md:pl-5 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <Badge variant={tone ?? "count"} dot={false}>
          {items.length}
        </Badge>
        <ChevronDown
          className="ml-auto text-muted-foreground transition-transform group-open/closed:rotate-180"
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </summary>
      <ul className="grid gap-3 px-4 pb-4 sm:grid-cols-2 md:px-5 lg:grid-cols-3 xl:grid-cols-4">
        {items.map(children)}
      </ul>
    </details>
  );
}
