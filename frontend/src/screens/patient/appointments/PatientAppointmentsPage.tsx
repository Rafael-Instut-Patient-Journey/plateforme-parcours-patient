"use client";

import { CalendarDays, ChevronLeft, ChevronRight, List, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { buttonVariants } from "@/components/ui/button";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { paths } from "@/lib/paths";
import { cn } from "cn";

import { useMyAppointments, useMyGroupSessions, type PlanningSlot } from "../../../api/scheduling";
import { addMonths, periodOf } from "../../../components/appointments/planning/range";
import { MonthGrid } from "../../../components/appointments/planning/views";
import { Button } from "../../../components/forms/Button";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatMonth, formatTime, formatWeekday } from "../../../lib/format";
import { instituteDate, instituteToday } from "../../../lib/time";
import { DateLeaf, EncounterPerson, GroupTag, useEncounterTitle, useRelativeDay } from "../encounters/EncounterParts";
import { encounterAnchor, groupByDay, isCancelled, toEncounters, type Encounter } from "../encounters/encounters";
import { RateSessions } from "./RateSessions";

/** One appointment or class: the time, what it is, and the person the patient will meet. */
function EncounterItem({ encounter }: { encounter: Encounter }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const cancelled = isCancelled(encounter);

  return (
    <li
      id={encounterAnchor(encounter.id)}
      tabIndex={-1}
      data-kind={encounter.kind}
      className={cn(
        "flex scroll-mt-24 flex-col gap-4 rounded-card border p-5 outline-none focus:ring-2 focus:ring-selected-border sm:flex-row sm:items-center sm:gap-5 md:p-6",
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
function Agenda({ encounters, focusDay }: { encounters: Encounter[]; focusDay?: string | null }) {
  const { t } = useTranslation();
  const relativeDay = useRelativeDay();

  // Arriving from the home page's "see this appointment": bring that one into view and give it focus.
  // Coming from the month view: open the list at the day that was chosen.
  useEffect(() => {
    if (!focusDay) return;
    const first = encounters.find((e) => instituteDate(e.startsAt) >= focusDay);
    const element = first ? document.getElementById(encounterAnchor(first.id)) : null;
    element?.scrollIntoView({ block: "center" });
    element?.focus({ preventScroll: true });
  }, [focusDay, encounters]);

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
          <h2 className="flex items-center gap-3 md:col-span-3 md:flex-col md:items-start md:pt-1">
            <span className="max-md:hidden">
              <DateLeaf startsAt={items[0].startsAt} quiet={items.every(isCancelled)} />
            </span>
            <span className="flex flex-col">
              <span className="text-lg font-semibold first-letter:uppercase">{formatWeekday(items[0].startsAt)}</span>
              <span className="text-sm text-muted-foreground">{relativeDay(items[0].startsAt)}</span>
            </span>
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

/** The patient's month at a glance; a day opens the list at that day. */
function MonthView({ encounters, onOpenDay }: { encounters: Encounter[]; onOpenDay: (day: string) => void }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const today = instituteToday();
  const [anchor, setAnchor] = useState(today);
  const { start, days } = periodOf("month", anchor);
  const slots: PlanningSlot[] = encounters.map((e) => ({
    id: e.id,
    professional_id: e.professionalId,
    professional_name: e.professionalName,
    starts_at: e.startsAt,
    ends_at: e.endsAt,
    status: e.status,
    kind: e.mode,
    patient_id: null,
    patient_name: titleOf(e),
  }));
  return (
    <section
      className="rounded-card border border-border bg-card p-4 shadow-card md:p-5"
      aria-labelledby="patient-month"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="patient-month" className="text-lg font-semibold first-letter:uppercase">
          {formatMonth(anchor.slice(0, 7))}
        </h2>
        <div className="flex items-center gap-0.5">
          <Button
            variant="quiet"
            size="icon"
            aria-label={t("planning.previousMonth")}
            onClick={() => setAnchor(addMonths(anchor, -1))}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button variant="secondary" onClick={() => setAnchor(today)}>
            {t("planning.today")}
          </Button>
          <Button
            variant="quiet"
            size="icon"
            aria-label={t("planning.nextMonth")}
            onClick={() => setAnchor(addMonths(anchor, 1))}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="-mx-4 overflow-x-auto px-4">
        <div className="min-w-160">
          <MonthGrid
            anchor={anchor}
            start={start}
            days={days}
            slots={slots}
            people={new Map()}
            todayDate={today}
            onOpenDay={onOpenDay}
          />
        </div>
      </div>
    </section>
  );
}

export function PatientAppointmentsPage() {
  const { t } = useTranslation();
  const [display, setDisplay] = useState<"list" | "month">("list");
  const [focusDay, setFocusDay] = useState<string | null>(null);
  const appointments = useMyAppointments();
  // Classes load on their own: if they fail, the appointments still show.
  const groups = useMyGroupSessions();
  const sessions = groups.data ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t("patientAppointments.title")}>
        <Link href={paths.patient.messages} className={buttonVariants({ variant: "outline", size: "lg" })}>
          <MessageCircle aria-hidden="true" />
          {t("patientHome.askTeam")}
        </Link>
      </PageHeader>
      <p className="mb-8 max-w-prose text-lg leading-relaxed text-muted-foreground">{t("patientAppointments.intro")}</p>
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
              {display === "month" ? (
                <MonthView
                  encounters={encounters}
                  onOpenDay={(day) => {
                    setFocusDay(day);
                    setDisplay("list");
                  }}
                />
              ) : (
                <Agenda encounters={encounters} focusDay={focusDay} />
              )}
            </div>
          );
        }}
      </QueryState>
      <div className="mt-12">
        <RateSessions />
      </div>
    </div>
  );
}
