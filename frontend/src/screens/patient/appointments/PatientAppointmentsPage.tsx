"use client";

import { CalendarDays, ChevronLeft, ChevronRight, List, MessageCircle } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { buttonVariants } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { paths } from "@/lib/paths";
import { cn } from "cn";

import { useAppointmentRooms } from "../../../api/rooms";
import { useMyAppointments, useMyGroupSessions } from "../../../api/scheduling";
import { addMonths, firstOfMonth, periodOf } from "../../../components/appointments/planning/range";
import { MonthFrame } from "../../../components/appointments/planning/views";
import { Button } from "../../../components/forms/Button";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatMonth, formatTime, formatWeekday } from "../../../lib/format";
import { instituteDate, instituteToday } from "../../../lib/time";
import { DateLeaf, EncounterPerson, GroupTag, useEncounterTitle, useRelativeDay } from "../encounters/EncounterParts";
import { encounterAnchor, groupByDay, isCancelled, toEncounters, type Encounter } from "../encounters/encounters";
import { ChangeMyAppointment } from "./ChangeMyAppointment";
import { RateSessions } from "./RateSessions";
import { SlotOffers } from "./SlotOffers";

/** Confirmed rooms by appointment id, for every appointment shown on the page. */
const RoomNames = createContext<Map<string, string>>(new Map());

/** One appointment or class: the time, what it is, and the person the patient will meet. */
function EncounterItem({ encounter }: { encounter: Encounter }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const cancelled = isCancelled(encounter);
  const room = useContext(RoomNames).get(encounter.id);

  return (
    <li
      id={encounterAnchor(encounter.id)}
      tabIndex={-1}
      data-kind={encounter.kind}
      className={cn(
        "flex scroll-mt-24 flex-col gap-4 rounded-card border p-5 outline-none focus:ring-2 focus:ring-selected-border sm:flex-row sm:items-start sm:gap-5 md:p-6",
        cancelled ? "border-transparent bg-muted text-muted-foreground" : "border-border bg-card shadow-card",
      )}
    >
      <div className="flex shrink-0 items-baseline gap-2 sm:w-28 sm:flex-col sm:gap-0.5">
        <p className={cn("text-xl font-semibold tabular-nums", !cancelled && "text-foreground")}>
          {formatTime(encounter.startsAt)}
        </p>
        <p className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
          {t("patientEncounter.until", { time: formatTime(encounter.endsAt) })}
        </p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:border-l sm:border-border sm:pl-5">
        <div className="flex flex-wrap items-center gap-2">
          <p className={cn("text-lg font-semibold tracking-tight break-words", cancelled && "font-medium")}>
            {titleOf(encounter)}
          </p>
          {encounter.kind === "group" && <GroupTag />}
        </div>
        <EncounterPerson encounter={encounter} quiet={cancelled} />
        {room && !cancelled && <p className="text-base">{t("rooms.where", { room })}</p>}
        <ChangeMyAppointment encounter={encounter} />
      </div>
      {encounter.status !== "scheduled" && (
        <div className="self-start sm:self-center">
          <StatusBadge status={encounter.status} />
        </div>
      )}
    </li>
  );
}

/** Upcoming appointments and classes, one block per day. */
function Agenda({ encounters }: { encounters: Encounter[] }) {
  const { t } = useTranslation();
  const relativeDay = useRelativeDay();

  // Arriving from the home page's "see this appointment": bring that one into view and give it focus.
  useEffect(() => {
    const target = window.location.hash.slice(1);
    const element = target ? document.getElementById(target) : null;
    if (!element) return;
    element.scrollIntoView({ block: "center" });
    element.focus({ preventScroll: true });
  }, [encounters.length]);

  return (
    <ol className="flex flex-col gap-8" aria-label={t("patientAppointments.agenda")}>
      {groupByDay(encounters).map(([day, items]) => (
        <li key={day} className="grid gap-3 md:grid-cols-12 md:gap-6">
          {/* The date once: the leaf on wide screens (the words for screen readers), the words on phones. */}
          <h2 className="flex items-baseline gap-3 md:col-span-3 md:flex-col md:items-start md:gap-2 md:pt-1">
            <span className="max-md:hidden">
              <DateLeaf startsAt={items[0].startsAt} quiet={items.every(isCancelled)} />
            </span>
            <span className="text-lg font-semibold first-letter:uppercase md:sr-only">
              {formatWeekday(items[0].startsAt)}
            </span>
            <span className="text-base text-muted-foreground md:pl-1 md:text-sm">{relativeDay(items[0].startsAt)}</span>
          </h2>
          <ul className="flex flex-col gap-3 md:col-span-9">
            {items.map((encounter) => (
              <EncounterItem key={encounter.id} encounter={encounter} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/**
 * The patient's month at a glance, written to be read rather than decoded: each day says what it
 * holds (the session's name first, its time under it); on a phone a dot marks a day with something.
 * Choosing a day shows that day's appointments in full under the month.
 */
function MonthView({ encounters }: { encounters: Encounter[] }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const relativeDay = useRelativeDay();
  const today = instituteToday();
  const days = byDay(encounters);
  const firstUpcoming = encounters.find((e) => instituteDate(e.startsAt) >= today && !isCancelled(e));
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(() => {
    const next = firstUpcoming ? instituteDate(firstUpcoming.startsAt) : today;
    return next.slice(0, 7) === today.slice(0, 7) ? next : today;
  });
  const { start, days: length } = periodOf("month", anchor);
  const month = anchor.slice(0, 7);
  const chosen = days.get(selected) ?? [];

  function goTo(day: string) {
    setAnchor(day);
    setSelected(day.slice(0, 7) === today.slice(0, 7) ? today : firstOfMonth(day));
  }

  return (
    <div className="flex flex-col gap-6">
      <section
        className="rounded-card border border-border bg-card p-3 shadow-card sm:p-4 md:p-5"
        aria-labelledby="patient-month"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1">
          <h2 id="patient-month" className="text-xl font-semibold first-letter:uppercase">
            {formatMonth(month)}
          </h2>
          <div className="flex items-center gap-0.5">
            <Button
              variant="quiet"
              size="icon"
              aria-label={t("planning.previousMonth")}
              onClick={() => goTo(addMonths(anchor, -1))}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              variant="secondary"
              aria-current={month === today.slice(0, 7) ? "date" : undefined}
              onClick={() => goTo(today)}
            >
              {t("planning.today")}
            </Button>
            <Button
              variant="quiet"
              size="icon"
              aria-label={t("planning.nextMonth")}
              onClick={() => goTo(addMonths(anchor, 1))}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <p className="basis-full text-base text-muted-foreground">{t("patientAppointments.monthHint")}</p>
        </div>
        {/* Words when the month has room for them, dots when it doesn't: measured on the grid itself,
            so enlarged text switches to dots before a name would break mid-word. */}
        <div className="@container">
          <MonthFrame
            month={month}
            start={start}
            days={length}
            todayDate={today}
            selected={selected}
            markSelected
            onOpenDay={setSelected}
            label={formatMonth(month)}
            cellClassName="min-h-14 @3xl:min-h-32"
            labelOf={(day) => {
              const items = days.get(day) ?? [];
              return [
                formatWeekday(`${day}T12:00:00Z`),
                ...items.map((e) => `${titleOf(e)}, ${formatTime(e.startsAt)}`),
              ].join(" · ");
            }}
            renderDay={(day) => {
              const items = days.get(day) ?? [];
              if (items.length === 0) return null;
              return (
                <>
                  <span className="flex gap-1 px-1.5 @3xl:hidden" aria-hidden="true">
                    {items.slice(0, 3).map((e) => (
                      <i
                        key={e.id}
                        className={cn(
                          "size-2 rounded-full",
                          isCancelled(e) ? "border border-muted-foreground" : "bg-primary",
                        )}
                      />
                    ))}
                  </span>
                  <span className="grid min-w-0 gap-1.5 px-0.5 @max-3xl:hidden" aria-hidden="true">
                    {items.slice(0, 2).map((e) => (
                      <span
                        key={e.id}
                        className={cn(
                          "grid min-w-0 gap-0.5 border-l-2 py-0.5 pl-1.5",
                          isCancelled(e) ? "border-border-strong text-muted-foreground" : "border-primary",
                        )}
                      >
                        <span
                          className={cn(
                            "line-clamp-2 text-sm leading-snug font-medium hyphens-auto @4xl:text-base",
                            isCancelled(e) && "line-through",
                          )}
                        >
                          {titleOf(e)}
                        </span>
                        <span className="text-sm text-muted-foreground tabular-nums">{formatTime(e.startsAt)}</span>
                      </span>
                    ))}
                    {items.length > 2 && (
                      <span className="text-sm font-medium text-muted-foreground">
                        {t("planning.more", { count: items.length - 2 })}
                      </span>
                    )}
                  </span>
                </>
              );
            }}
          />
        </div>
      </section>
      <section aria-labelledby="patient-month-day" aria-live="polite" className="grid gap-3">
        <h2 id="patient-month-day" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-lg font-semibold first-letter:uppercase">{formatWeekday(`${selected}T12:00:00Z`)}</span>
          <span className="text-base text-muted-foreground">{relativeDay(`${selected}T12:00:00Z`)}</span>
        </h2>
        {chosen.length === 0 ? (
          <p className="text-lg text-muted-foreground">{t("patientAppointments.dayEmpty")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {chosen.map((encounter) => (
              <EncounterItem key={encounter.id} encounter={encounter} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function byDay(encounters: Encounter[]): Map<string, Encounter[]> {
  return new Map(groupByDay(encounters));
}

export function PatientAppointmentsPage() {
  const { t } = useTranslation();
  const [display, setDisplay] = useState<"list" | "month">("list");
  const appointments = useMyAppointments();
  // Classes load on their own: if they fail, the appointments still show.
  const groups = useMyGroupSessions();
  const sessions = groups.data ?? [];
  const rooms = useAppointmentRooms((appointments.data ?? []).filter((a) => a.status === "scheduled").map((a) => a.id));

  return (
    <RoomNames.Provider value={rooms}>
      <div className="mx-auto max-w-5xl">
        <PageHeader title={t("patientAppointments.title")}>
          <Link href={paths.patient.messages} className={buttonVariants({ variant: "outline", size: "lg" })}>
            <MessageCircle aria-hidden="true" />
            {t("patientHome.askTeam")}
          </Link>
        </PageHeader>
        <p className="mb-8 max-w-prose text-lg leading-relaxed text-muted-foreground">
          {t("patientAppointments.intro")}
        </p>
        <SlotOffers />
        <QueryState
          query={appointments}
          empty={{
            isEmpty: (list) => list.length === 0 && sessions.length === 0,
            title: t("patientAppointments.empty"),
            children: <p className="text-lg leading-relaxed">{t("patientAppointments.emptyHint")}</p>,
          }}
        >
          {(list) => {
            const encounters = toEncounters(list, sessions);
            return (
              <div className="flex flex-col gap-6">
                <Segmented
                  value={display}
                  onValueChange={(next) => setDisplay(next as "list" | "month")}
                  aria-label={t("planning.displayLabel")}
                  className="self-start"
                >
                  <SegmentedItem value="list">
                    <List aria-hidden="true" />
                    {t("planning.display.list")}
                  </SegmentedItem>
                  <SegmentedItem value="month">
                    <CalendarDays aria-hidden="true" />
                    {t("planning.view.month")}
                  </SegmentedItem>
                </Segmented>
                {display === "month" ? <MonthView encounters={encounters} /> : <Agenda encounters={encounters} />}
              </div>
            );
          }}
        </QueryState>
        <div className="mt-12">
          <RateSessions />
        </div>
      </div>
    </RoomNames.Provider>
  );
}
