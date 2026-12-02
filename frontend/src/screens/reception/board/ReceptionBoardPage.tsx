"use client";

import { Armchair, CalendarClock, ChevronDown, Stethoscope, TriangleAlert, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useDayBoard } from "../../../api/reception";
import type { Appointment } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatTime, formatWeekday } from "../../../lib/format";
import { paths } from "@/lib/paths";
import { TextField } from "../../../components/forms/TextField";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv } from "../../../lib/csv";
import { instituteDateTime, instituteToday } from "../../../lib/time";
import { useNow } from "../../../lib/hooks/useNow";
import { AppointmentCard } from "./AppointmentCard";
import { ClosedAppointmentCard } from "./ClosedAppointmentCard";
import { actionsFor, groupBoard, type DayKind } from "./board";
import { DayNavigator } from "./DayNavigator";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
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
  const [search, setSearch] = useState("");
  const now = useNow();
  const isToday = day === today;
  const isFuture = day > today;
  const isPast = day < today;
  const dayKind: DayKind = isPast ? "past" : isFuture ? "future" : "today";

  function goTo(next: string) {
    // Each day is a history entry: Back returns to the day seen before.
    router.push(next === today ? pathname : `${pathname}?${new URLSearchParams({ [DAY_PARAM]: next })}`);
  }

  function cardProps(a: Appointment) {
    return { appointment: a, now, live: isToday, actions: actionsFor(a, dayKind, now) };
  }

  const dayLabel = formatWeekday(instituteDateTime(day, "12:00").toISOString());

  return (
    <>
      <PageHeader title={isToday ? t("board.titleToday") : t("board.title")}>
        <Link className={cn(buttonVariants())} href={paths.reception.patients}>
          {t("board.bookAppointment")}
        </Link>
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <DayNavigator day={day} today={today} onChange={goTo} />
        {board.data && board.data.length > 0 && (
          <Button
            variant="secondary"
            onClick={() =>
              downloadCsv(
                `rendez-vous-${day}.csv`,
                [t("export.start"), t("export.end"), t("export.patient"), t("export.practitioner"), t("export.status")],
                board.data.map((a) => [
                  formatTime(a.starts_at),
                  formatTime(a.ends_at),
                  a.patient_name,
                  a.professional_name,
                  t(`labels.status.${a.status}`),
                ]),
              )
            }
          >
            {t("export.csv")}
          </Button>
        )}
      </div>
      <p className="mb-5 text-sm text-muted-foreground">
        <span className="inline-block first-letter:uppercase">{dayLabel}</span>
        {isToday && t("board.autoUpdated")}
      </p>
      <div className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-2">
        <TextField
          className="min-w-0 flex-1 basis-full sm:max-w-xl sm:basis-auto"
          type="search"
          label={t("board.searchDay")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          autoComplete="off"
        />
        <Link
          className="inline-flex min-h-11 items-center rounded-sm font-semibold underline decoration-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href={paths.reception.patients}
        >
          {t("nav.receptionPatients")}
        </Link>
      </div>
      <QueryState
        query={board}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: isToday ? t("board.emptyToday") : t("board.emptyDay"),
        }}
      >
        {(list) => {
          const totals = groupBoard(list);
          const term = search.trim().toLocaleLowerCase();
          const visible = list.filter((a) =>
            [a.patient_name, a.professional_name].some((value) => value.toLocaleLowerCase().includes(term)),
          );
          const lanes = groupBoard(visible);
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
              <ul
                className="mb-6 grid grid-cols-3 gap-y-1 rounded-card border border-border bg-card py-2 shadow-card md:flex md:py-3"
                aria-live="polite"
                aria-label={t("board.summary")}
              >
                {isToday && <Count value={totals.waiting.length} label={t("board.count.waiting")} active />}
                {isToday && <Count value={totals.inSession.length} label={t("board.count.inSession")} active />}
                {!isPast && <Count value={totals.upcoming.length} label={t("board.count.upcoming")} active />}
                {isPast && unresolvedTotal > 0 && <Count value={unresolvedTotal} label={t("board.count.unresolved")} />}
                {!isFuture && <Count value={totals.done.length} label={t("board.count.done")} />}
                {!isFuture && <Count value={totals.noShow.length} label={t("board.count.noShow")} />}
                <Count value={totals.cancelled.length} label={t("board.count.cancelled")} />
              </ul>
              {visible.length === 0 && (
                <p role="status" className="mb-4 text-sm text-muted-foreground">
                  {t("board.noMatch")}
                </p>
              )}
              {isToday && (
                <div className="mb-8 flex flex-col gap-5 rounded-card border border-border bg-card p-4 shadow-card md:p-5">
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
                <div className="mb-8 grid gap-5">
                  <ClosedLane title={t("board.lane.done")} items={lanes.done} open={isPast}>
                    {show}
                  </ClosedLane>
                  <ClosedLane title={t("board.lane.noShow")} items={lanes.noShow} open={isPast}>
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
    </>
  );
}

function Count({ value, label, active = false }: { value: number; label: string; active?: boolean }) {
  return (
    <li
      data-active={active}
      className="flex min-w-0 flex-col justify-end gap-1.5 px-3 py-2 md:flex-1 md:border-l md:border-border md:px-4 md:first:border-l-0"
    >
      <strong
        className={cn(
          "font-heading leading-none font-medium tracking-tight tabular-nums",
          active ? "text-3xl text-primary md:text-4xl" : "text-2xl text-muted-foreground md:text-3xl",
        )}
      >
        {value}
      </strong>
      <span className="text-sm leading-snug text-muted-foreground">{label}</span>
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
    <section className={cn("flex min-w-0 flex-col", wide && "mb-8 gap-3")} aria-labelledby={id}>
      <div className="flex min-h-11 items-center justify-between gap-3 border-b border-border pb-3">
        {/* The icon is decoration: the lane's accessible name stays its plain title. */}
        <h2 id={id} className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <Icon size={18} strokeWidth={1.75} aria-hidden="true" /> {title}
        </h2>
        <Badge variant="count" aria-label={t("board.laneCount", { count: items.length })}>
          {items.length}
        </Badge>
      </div>
      {items.length === 0 ? (
        <p className="pt-4 pb-1 text-sm text-muted-foreground">{empty}</p>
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
function ClosedLane({ title, items, open, children }: LaneProps & { open?: boolean }) {
  if (items.length === 0) return null;
  return (
    <details className="group/closed" open={open}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-card border border-border bg-card pr-3 pl-4 text-sm font-semibold text-foreground shadow-card hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <Badge variant="count">{items.length}</Badge>
        <ChevronDown
          className="ml-auto text-muted-foreground transition-transform group-open/closed:rotate-180"
          size={18}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </summary>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{items.map(children)}</ul>
    </details>
  );
}

// React Router loads a lazy route's component from this export.
