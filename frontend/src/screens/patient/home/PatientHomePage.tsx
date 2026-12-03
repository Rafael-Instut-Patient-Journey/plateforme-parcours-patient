"use client";

import { ArrowRight, CalendarDays, ClipboardList, MessageCircle } from "lucide-react";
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
import { useDueQuestionnaires } from "../../../api/questionnaires";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatDate, formatDayShort, formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { initials } from "../../../lib/initials";
import { addDays, instituteDate, instituteToday, mondayOf } from "../../../lib/time";

type Pathway = Schemas["PatientPathway"];
const MILESTONES = ["intake", "review", "final"] as const;
type StepState = "complete" | "next" | "pending";

function milestoneStates(
  pathway: Pathway | undefined,
): { kind: (typeof MILESTONES)[number]; state: StepState; date?: string }[] {
  const next = MILESTONES.find((kind) => !pathway?.milestones.some((m) => m.kind === kind));
  return MILESTONES.map((kind) => {
    const recorded = pathway?.milestones.find((m) => m.kind === kind);
    if (recorded) return { kind, state: "complete", date: recorded.recorded_at };
    return { kind, state: pathway?.status === "open" && next === kind ? "next" : "pending" };
  });
}

/**
 * The care path drawn as a winding trail with its three assessments as stops: filled when
 * recorded, ringed when next. Decorative; the same facts are listed in text beside it.
 */
function JourneyPicture({ steps }: { steps: StepState[] }) {
  const stops = [
    [62, 150],
    [182, 92],
    [300, 46],
  ];
  return (
    <svg viewBox="0 0 360 200" className="h-auto w-full" aria-hidden="true" focusable="false">
      <g fill="currentColor" opacity="0.12">
        <circle cx="292" cy="74" r="62" />
        <circle cx="78" cy="148" r="46" />
      </g>
      <path
        d="M10 186 C 60 186, 40 150, 62 150 S 130 120, 182 92 S 250 40, 300 46 S 350 30, 356 18"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M10 186 C 60 186, 40 150, 62 150 S 130 120, 182 92 S 250 40, 300 46 S 350 30, 356 18"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.8"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      {/* Sprigs along the trail. */}
      {[
        [110, 150, -20],
        [236, 92, 15],
        [330, 90, -10],
      ].map(([x, y, r]) => (
        <g key={`${x}`} transform={`translate(${x} ${y}) rotate(${r})`} fill="currentColor" fillOpacity="0.45">
          <path d="M0 0 C -8 -10, -6 -22, 0 -28 C 6 -22, 8 -10, 0 0 Z" />
          <path d="M0 -6 C 10 -10, 16 -18, 18 -26 C 8 -24, 2 -16, 0 -6 Z" fillOpacity="0.7" />
        </g>
      ))}
      {stops.map(([x, y], index) => {
        const state = steps[index];
        return (
          <g key={index} transform={`translate(${x} ${y})`}>
            {state === "next" && <circle r="22" fill="currentColor" fillOpacity="0.18" />}
            <circle
              r="14"
              fill={state === "complete" ? "currentColor" : "var(--primary)"}
              stroke="currentColor"
              strokeOpacity={state === "pending" ? 0.45 : 1}
              strokeWidth="3"
            />
            {state === "complete" && (
              <path d="M-6 0 l4 4 l8 -8" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
            )}
            {state === "next" && <circle r="5" fill="currentColor" />}
          </g>
        );
      })}
    </svg>
  );
}

function Hero({ pathway, hasDue }: { pathway: Pathway | undefined; hasDue: boolean }) {
  const { t } = useTranslation();
  const me = useMe();
  const firstName = me.data?.full_name.split(" ")[0];
  const steps = milestoneStates(pathway);
  const greeting = firstName ? t("patientHome.greeting", { name: firstName }) : t("patientHome.title");
  usePageTitle(t("patientHome.title"));

  return (
    <section
      className="relative mb-6 grid overflow-hidden rounded-card bg-primary text-primary-foreground lg:grid-cols-12"
      aria-labelledby="home-greeting"
    >
      <div className="flex flex-col gap-4 p-6 md:p-8 lg:col-span-6 lg:p-10">
        <p className="text-sm font-medium opacity-85 first-letter:uppercase">
          {formatWeekday(new Date().toISOString())}
        </p>
        <h1 id="home-greeting" className="text-4xl leading-tight font-semibold tracking-tighter md:text-5xl">
          {greeting}
        </h1>
        <p className="max-w-md text-lg leading-relaxed opacity-90">
          {hasDue ? t("patientHome.summaryDue") : t("patientHome.connectedSummary")}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link
            href={hasDue ? paths.patient.questionnaires : paths.patient.appointments}
            className="inline-flex min-h-12 items-center justify-between gap-2 rounded-lg bg-card px-5 py-3 font-semibold max-sm:w-full text-primary shadow-raised transition-colors hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary focus-visible:outline-none"
          >
            {hasDue ? t("patientHome.ctaQuestionnaire") : t("patientHome.allAppointments")}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link
            href={paths.patient.messages}
            className="inline-flex h-12 items-center gap-2 rounded-lg px-4 font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:outline-none"
          >
            <MessageCircle size={18} aria-hidden="true" />
            {t("patientHome.askTeam")}
          </Link>
        </div>
      </div>
      <div className="flex flex-col justify-end gap-4 px-6 pb-6 md:px-8 lg:col-span-6 lg:p-10 lg:pl-0">
        <div className="max-w-md self-center lg:max-w-none lg:self-stretch">
          <JourneyPicture steps={steps.map((step) => step.state)} />
        </div>
        <ol className="grid grid-cols-3 gap-3" aria-label={t("patientHome.pathwayTitle")}>
          {steps.map(({ kind, state, date }) => (
            <li key={kind} data-state={state} className="min-w-0">
              <span className="block text-sm font-semibold">{t(`labels.milestone.${kind}`)}</span>
              <span className="block text-sm opacity-85">
                {date
                  ? formatDate(date)
                  : t(state === "next" ? "patientHome.nextMilestone" : "patientHome.notRecorded")}
              </span>
            </li>
          ))}
        </ol>
        <Link
          href={paths.patient.pathway}
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold underline underline-offset-4"
        >
          {t("patientHome.viewPathway")} <ArrowRight size={16} aria-hidden="true" />
        </Link>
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

const CARD = "flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6";
const CARD_TITLE = "text-lg font-semibold tracking-tight";

function CheckIn({ hasDue }: { hasDue: boolean }) {
  const { t } = useTranslation();
  return (
    <section className={CARD} aria-labelledby="checkin-title">
      <div className="flex items-start justify-between gap-3">
        <h2 id="checkin-title" className={CARD_TITLE}>
          {hasDue ? t("patientHome.dueTitle") : t("patientHome.checkinDoneTitle")}
        </h2>
        <ClipboardList className="shrink-0 text-primary" size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      <div className="flex justify-between gap-2" aria-hidden="true">
        {(hasDue ? [-2, -1, 0, 1, 2] : [2]).map((mood) => (
          <span key={mood} className={cn("block", hasDue ? "size-12 md:size-14" : "size-16")}>
            <Face mood={mood} />
          </span>
        ))}
      </div>
      <p className="text-muted-foreground">{hasDue ? t("patientHome.dueText") : t("patientHome.checkinDoneText")}</p>
      {hasDue ? (
        <Link href={paths.patient.questionnaires} className={cn(buttonVariants(), "self-start")}>
          {t("patientHome.answerNow")}
          <ArrowRight aria-hidden="true" />
        </Link>
      ) : (
        <Link href={paths.patient.questionnaires} className={cn(buttonVariants({ variant: "outline" }), "self-start")}>
          {t("patientHome.seeResults")}
        </Link>
      )}
    </section>
  );
}

/** Two weeks from this Monday, with a dot under each day that has appointments, then the next ones in a list. */
function Fortnight({ appointments }: { appointments: Appointment[] }) {
  const { t } = useTranslation();
  const today = instituteToday();
  const monday = mondayOf(today);
  const days = Array.from({ length: 14 }, (_, i) => addDays(monday, i));
  const byDay = new Map<string, Appointment[]>();
  for (const appointment of appointments) {
    const day = instituteDate(appointment.starts_at);
    byDay.set(day, [...(byDay.get(day) ?? []), appointment]);
  }
  const upcoming = appointments.filter((a) => a.status !== "cancelled").slice(0, 3);

  return (
    <section
      className={cn(CARD, "lg:col-span-7 lg:col-start-1 lg:row-span-2 lg:row-start-1")}
      aria-labelledby="fortnight-title"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="fortnight-title" className={CARD_TITLE}>
          {t("patientHome.weekTitle")}
        </h2>
        <CalendarDays className="shrink-0 text-primary" size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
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
                {items.slice(0, 3).map((a) => (
                  <i
                    key={a.id}
                    className={cn(
                      "size-1.5 rounded-full",
                      a.status === "cancelled" ? "bg-border-strong" : "bg-primary",
                    )}
                  />
                ))}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="border-t border-border pt-4" role="region" aria-labelledby="upcoming-title">
        <h3 id="upcoming-title" className="mb-1 text-sm font-semibold">
          {t("patientHome.nextTitle")}
        </h3>
        {upcoming.length === 0 ? (
          <p className="py-2 text-muted-foreground">{t("patientHome.noAppointments")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {upcoming.map((appointment) => (
              <li key={appointment.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <span className="size-2.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-semibold tabular-nums">
                    {formatTime(appointment.starts_at)} – {formatTime(appointment.ends_at)}
                  </p>
                  <p className="text-sm text-muted-foreground first-letter:uppercase">
                    {formatWeekday(appointment.starts_at)} ·{" "}
                    {t("patientHome.with", { name: appointment.professional_name })}
                  </p>
                </div>
                <StatusBadge status={appointment.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <CardLink href={paths.patient.appointments}>{t("patientHome.allAppointments")}</CardLink>
    </section>
  );
}

function CareTeam({ pathway, appointments }: { pathway: Pathway | undefined; appointments: Appointment[] }) {
  const { t } = useTranslation();
  const practitioners = new Map<string, string>();
  for (const appointment of appointments) practitioners.set(appointment.professional_id, appointment.professional_name);
  const people = [
    ...(pathway
      ? [{ id: "coordinator", name: pathway.coordinator_name, detail: t("patientPathway.coordinator") }]
      : []),
    ...[...practitioners].slice(0, 3).map(([id, name]) => ({ id, name, detail: t("patientHome.practitioner") })),
  ];
  return (
    <section className={CARD} aria-labelledby="contacts-title">
      <h2 id="contacts-title" className={CARD_TITLE}>
        {t("patientHome.contactsTitle")}
      </h2>
      {people.length === 0 ? (
        <p className="text-muted-foreground">{t("patientHome.contactsEmpty")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {people.map(({ id, name, detail }) => (
            <li key={id} className="flex min-w-0 items-center gap-3">
              <Avatar className="size-11" aria-hidden="true">
                <AvatarFallback className="bg-primary-soft font-semibold text-primary">{initials(name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold">{name}</p>
                <p className="text-sm text-muted-foreground">{detail}</p>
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
  const appointments = useMyAppointments();
  const pathways = useMyPathways();
  const hasDue = (due.data?.length ?? 0) > 0;

  return (
    <>
      <QueryState query={pathways}>{(list) => <Hero pathway={list[0]} hasDue={hasDue} />}</QueryState>
      {/* Phone order: check-in, calendar, care team. Desktop: calendar on the left, the others beside it. */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 lg:col-start-8 lg:row-start-1">
          <CheckIn hasDue={hasDue} />
        </div>
        <QueryState query={appointments}>{(list) => <Fortnight appointments={list} />}</QueryState>
        <div className="lg:col-span-5 lg:col-start-8 lg:row-start-2">
          <QueryState query={pathways}>
            {(list) => (
              <QueryState query={appointments}>
                {(items) => <CareTeam pathway={list[0]} appointments={items} />}
              </QueryState>
            )}
          </QueryState>
        </div>
      </div>
    </>
  );
}
