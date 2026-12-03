"use client";

import { ArrowRight, ClipboardList, MessageCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/lib/paths";
import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useMyPathways } from "../../../api/pathways";
import { useDueQuestionnaires, useMyMilestones, type MilestoneQuestionnaire } from "../../../api/questionnaires";
import { useMyAppointments, useMyGroupSessions } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatDayShort, formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { initials } from "../../../lib/initials";
import { addDays, instituteDate, instituteToday, mondayOf } from "../../../lib/time";
import { DateLeaf, EncounterPerson, GroupTag, useEncounterTitle, useRelativeDay } from "../encounters/EncounterParts";
import { Journey } from "../journey/Journey";
import { formatMilestoneDay, nextMilestone } from "../questionnaires/milestones";
import { encounterAnchor, groupByDay, isCancelled, toEncounters, type Encounter } from "../encounters/encounters";

type Pathway = Schemas["PatientPathway"];

function Greeting() {
  const { t } = useTranslation();
  const me = useMe();
  const firstName = me.data?.full_name.split(" ")[0];
  usePageTitle(t("patientHome.title"));

  return (
    <header className="mb-6 flex flex-col gap-2 md:mb-8">
      <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">
        {formatWeekday(new Date().toISOString())}
      </p>
      <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">
        {firstName ? t("patientHome.greeting", { name: firstName }) : t("patientHome.title")}
      </h1>
      <p className="text-lg text-muted-foreground">{t("patientHome.teamWithYou")}</p>
    </header>
  );
}

const CARD = "flex min-w-0 flex-col gap-5 rounded-card border border-border bg-card p-5 shadow-card md:p-6";
const CARD_TITLE = "text-lg font-semibold tracking-tight";

/** The next appointment or class, as a meeting with someone: what, with whom, when. */
function NextEncounter({ encounter }: { encounter: Encounter | undefined }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const relativeDay = useRelativeDay();
  const writeLink = (solid: boolean) => (
    <Link
      href={paths.patient.messages}
      className={cn(buttonVariants({ variant: solid ? "default" : "outline", size: "lg" }), "max-sm:w-full")}
    >
      <MessageCircle aria-hidden="true" />
      {t("patientHome.askTeam")}
    </Link>
  );

  if (!encounter) {
    return (
      <section className={cn(CARD, "md:p-8")} aria-labelledby="next-title">
        <h2 id="next-title" className="text-sm font-semibold text-muted-foreground">
          {t("patientHome.nextTitle")}
        </h2>
        <p className="text-2xl font-semibold tracking-tight">{t("patientHome.noAppointments")}</p>
        <p className="max-w-prose leading-relaxed text-muted-foreground">{t("patientAppointments.emptyHint")}</p>
        <div>{writeLink(true)}</div>
      </section>
    );
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-6 rounded-card border border-border bg-card p-6 shadow-card md:p-8"
      aria-labelledby="next-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="next-title" className="text-sm font-semibold text-muted-foreground">
          {t("patientHome.nextTitle")}
        </h2>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-sm font-medium text-primary">
          {relativeDay(encounter.startsAt)}
        </span>
      </div>
      <div className="flex items-start gap-4 md:gap-6">
        <DateLeaf startsAt={encounter.startsAt} />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
          {encounter.kind === "group" && <GroupTag />}
          <p className="text-2xl leading-tight font-semibold tracking-tight break-words md:text-3xl">
            {titleOf(encounter)}
          </p>
          <p className="flex flex-col text-lg text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-2">
            <span className="first-letter:uppercase">{formatWeekday(encounter.startsAt)}</span>
            <span className="max-sm:hidden" aria-hidden="true">
              ·
            </span>
            <span className="font-medium whitespace-nowrap text-foreground tabular-nums">
              {t("patientEncounter.time", {
                start: formatTime(encounter.startsAt),
                end: formatTime(encounter.endsAt),
              })}
            </span>
          </p>
          {encounter.status !== "scheduled" && <StatusBadge status={encounter.status} />}
        </div>
      </div>
      <EncounterPerson encounter={encounter} className="border-t border-border pt-5" />
      <div className="flex flex-wrap gap-3">
        <Link
          href={`${paths.patient.appointments}#${encounterAnchor(encounter.id)}`}
          className={cn(buttonVariants({ size: "lg" }), "max-sm:w-full")}
        >
          {t("patientEncounter.view")}
          <ArrowRight aria-hidden="true" />
        </Link>
        {writeLink(false)}
      </div>
    </section>
  );
}

/** A face for the check-in: `mood` from -2 (low) to 2 (good) bends the mouth. Decorative. */
function Face({ mood }: { mood: number }) {
  const curve = 13 + mood * 3.5;
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden="true" focusable="false">
      <rect x="2" y="2" width="36" height="36" rx="12" fill="var(--primary-soft)" />
      <circle cx="14" cy="17" r="2.4" fill="var(--primary)" />
      <circle cx="26" cy="17" r="2.4" fill="var(--primary)" />
      <path
        d={`M13 ${26 - mood} Q20 ${curve + 13} 27 ${26 - mood}`}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Title and text of the check-in card: due now, when the next milestone questionnaire comes,
 * the last one done, or nothing planned. */
function useCheckInCopy(hasDue: boolean, milestones: MilestoneQuestionnaire[] | undefined) {
  const { t } = useTranslation();
  if (hasDue) return { title: t("patientHome.dueTitle"), text: t("patientHome.dueText") };
  const next = nextMilestone(milestones);
  const answered = milestones?.some((m) => m.status === "answered") ?? false;
  if (next) {
    return {
      title: answered ? t("patientHome.checkinDoneTitle") : t("patientHome.checkinNextTitle"),
      text: t(`questionnaireMilestones.next.${next.milestone}`, { date: formatMilestoneDay(next.planned_on) }),
    };
  }
  if (milestones?.some((m) => m.milestone === "final" && m.status === "answered")) {
    return { title: t("patientHome.checkinDoneTitle"), text: t("patientHome.checkinDoneText") };
  }
  return { title: t("patientHome.checkinNoneTitle"), text: t("patientHome.checkinNoneText") };
}

function CheckIn({ hasDue, milestones }: { hasDue: boolean; milestones: MilestoneQuestionnaire[] | undefined }) {
  const { t } = useTranslation();
  const copy = useCheckInCopy(hasDue, milestones);
  return (
    <section className={CARD} aria-labelledby="checkin-title">
      <div className="flex items-start justify-between gap-3">
        <h2 id="checkin-title" className={CARD_TITLE}>
          {copy.title}
        </h2>
        <ClipboardList className="shrink-0 text-primary" size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      <div className="flex justify-between gap-2" aria-hidden="true">
        {(hasDue ? [-2, -1, 0, 1, 2] : [2]).map((mood) => (
          <span key={mood} className={cn("block", hasDue ? "size-11 md:size-12" : "size-14")}>
            <Face mood={mood} />
          </span>
        ))}
      </div>
      <p className="leading-relaxed text-muted-foreground">{copy.text}</p>
      <Link
        href={paths.patient.questionnaires}
        className={cn(buttonVariants({ variant: "outline", size: "lg" }), "self-start max-sm:w-full")}
      >
        {hasDue ? t("patientHome.answerNow") : t("patientHome.seeResults")}
        {hasDue && <ArrowRight aria-hidden="true" />}
      </Link>
    </section>
  );
}

/** Two weeks from this Monday, a dot under each day with something planned, then what follows the next one. */
function Fortnight({ encounters, featuredId }: { encounters: Encounter[]; featuredId: string | undefined }) {
  const { t } = useTranslation();
  const titleOf = useEncounterTitle();
  const today = instituteToday();
  const monday = mondayOf(today);
  const days = Array.from({ length: 14 }, (_, i) => addDays(monday, i));
  const byDay = new Map(groupByDay(encounters));
  const later = encounters.filter((e) => !isCancelled(e) && e.id !== featuredId).slice(0, 2);
  const hasGroup = encounters.some((e) => e.kind === "group");

  return (
    <section className={CARD} aria-labelledby="fortnight-title">
      <h2 id="fortnight-title" className={CARD_TITLE}>
        {t("patientHome.weekTitle")}
      </h2>
      <ol className="grid grid-cols-7 gap-y-2 text-center">
        {days.map((day) => {
          const [weekday, date] = formatDayShort(day).split(" ");
          const items = byDay.get(day) ?? [];
          const isToday = day === today;
          return (
            <li key={day} className={cn("flex flex-col items-center gap-1", day < today && "opacity-50")}>
              {day < addDays(monday, 7) && (
                <span className="text-xs font-medium text-muted-foreground capitalize" aria-hidden="true">
                  {weekday.replace(".", "")}
                </span>
              )}
              <span
                className={cn(
                  "grid size-10 place-items-center rounded-lg text-base tabular-nums",
                  isToday && "bg-selected font-semibold ring-2 ring-selected-border",
                  items.length > 0 && !isToday && "font-semibold",
                )}
                aria-label={`${formatDayShort(day)}${items.length ? ` · ${t("patientHome.dayAppointments", { count: items.length })}` : ""}`}
              >
                {date}
              </span>
              <span className="flex h-1.5 gap-0.5" aria-hidden="true">
                {items.slice(0, 3).map((e) => (
                  <i
                    key={e.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      isCancelled(e) ? "bg-border-strong" : e.kind === "group" ? "border border-primary" : "bg-primary",
                    )}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      {hasGroup && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <i className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            {t("patientEncounter.individual")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="size-1.5 rounded-full border border-primary" aria-hidden="true" />
            {t("patientEncounter.group")}
          </span>
        </p>
      )}
      {later.length > 0 && (
        <div className="border-t border-border pt-4">
          <h3 className="mb-1 text-sm font-semibold text-muted-foreground">{t("patientHome.laterTitle")}</h3>
          <ul className="divide-y divide-border">
            {later.map((e) => (
              <li key={e.id} className="flex items-start gap-4 py-3">
                <span className="flex w-20 shrink-0 flex-col text-sm text-muted-foreground">
                  <span className="capitalize">{formatDayShort(instituteDate(e.startsAt))}</span>
                  <span className="whitespace-nowrap tabular-nums">{formatTime(e.startsAt)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block font-medium break-words">{titleOf(e)}</span>
                  <span className="block text-sm text-muted-foreground">
                    {t("patientHome.with", { name: e.professionalName })}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <CardLink href={paths.patient.appointments}>{t("patientHome.allAppointments")}</CardLink>
    </section>
  );
}

/**
 * The people the patient has dealt with: the pathway's coordinator and the practitioners of
 * upcoming appointments (patients can't read their care team itself). One line per name.
 */
function Contacts({ pathway, encounters }: { pathway: Pathway | undefined; encounters: Encounter[] }) {
  const { t } = useTranslation();
  const people = new Map<string, string[]>();
  const add = (name: string, role: string) => {
    const roles = people.get(name) ?? [];
    if (!roles.includes(role)) people.set(name, [...roles, role]);
  };
  if (pathway) add(pathway.coordinator_name, t("patientPathway.coordinator"));
  for (const e of encounters.filter((item) => item.kind === "individual" && !isCancelled(item)).slice(0, 6)) {
    add(e.professionalName, t("patientHome.practitioner"));
  }
  const list = [...people].slice(0, 4);

  return (
    <section className={CARD} aria-labelledby="contacts-title">
      <h2 id="contacts-title" className={CARD_TITLE}>
        {t("patientHome.contactsTitle")}
      </h2>
      {list.length === 0 ? (
        <p className="text-muted-foreground">{t("patientHome.contactsEmpty")}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {list.map(([name, roles]) => (
            <li key={name} className="flex min-w-0 items-center gap-3">
              <Avatar className="size-11" aria-hidden="true">
                <AvatarFallback className="bg-primary-soft font-semibold text-primary">{initials(name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-semibold break-words">{name}</p>
                <p className="text-sm text-muted-foreground">{roles.join(" · ")}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <CardLink href={paths.patient.messages}>{t("patientHome.contactTeam")}</CardLink>
    </section>
  );
}

/** The "see more" link at the foot of a home card. */
function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mt-auto flex min-h-11 items-center justify-between gap-3 border-t border-border pt-3 text-sm font-semibold text-primary hover:underline"
    >
      {children} <ArrowRight className="shrink-0" size={18} strokeWidth={1.7} aria-hidden="true" />
    </Link>
  );
}

export function PatientHomePage() {
  const due = useDueQuestionnaires();
  const milestones = useMyMilestones();
  const appointments = useMyAppointments();
  const groups = useMyGroupSessions();
  const pathways = useMyPathways();
  const hasDue = (due.data?.length ?? 0) > 0;
  // A class list that fails to load shouldn't hide the appointments; they show on their own.
  const withGroups = (list: Schemas["AppointmentOut"][]) => toEncounters(list, groups.data ?? []);

  return (
    <>
      <Greeting />
      {/* Phone: one column in reading order. Desktop: the appointment and the path on the left,
          the calendar, check-in and contacts beside them; the two columns keep their own heights. */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-6">
          <QueryState query={appointments}>
            {(list) => <NextEncounter encounter={withGroups(list).find((e) => !isCancelled(e))} />}
          </QueryState>
          <QueryState query={pathways}>{(list) => <Journey pathway={list[0]} />}</QueryState>
        </div>
        <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-6">
          <QueryState query={appointments}>
            {(list) => {
              const encounters = withGroups(list);
              return <Fortnight encounters={encounters} featuredId={encounters.find((e) => !isCancelled(e))?.id} />;
            }}
          </QueryState>
          <CheckIn hasDue={hasDue} milestones={milestones.data} />
          <QueryState query={pathways}>
            {(list) => (
              <QueryState query={appointments}>
                {(items) => <Contacts pathway={list[0]} encounters={withGroups(items)} />}
              </QueryState>
            )}
          </QueryState>
        </div>
      </div>
    </>
  );
}
