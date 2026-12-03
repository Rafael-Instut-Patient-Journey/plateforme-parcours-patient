"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/lib/paths";
import { cn } from "cn";

import { useMyAppointments, useMyGroupSessions } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatTime, formatWeekday } from "../../../lib/format";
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

export function PatientAppointmentsPage() {
  const { t } = useTranslation();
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
        {(list) => <Agenda encounters={toEncounters(list, sessions)} />}
      </QueryState>
      <div className="mt-12">
        <RateSessions />
      </div>
    </div>
  );
}
