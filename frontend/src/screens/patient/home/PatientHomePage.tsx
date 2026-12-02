"use client";

import { ArrowRight, CalendarDays, Check, ClipboardList, MessageCircle, Route } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

import { useMe } from "../../../api/identity_access";
import type { Schemas } from "../../../api/core/client";
import { useMyPathways } from "../../../api/pathways";
import { useDueQuestionnaires } from "../../../api/questionnaires";
import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { paths } from "@/lib/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { ActionRow } from "../../../components/home/ActionRow";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { TodayHeader } from "../../../components/home/TodayHeader";
import { formatDate, formatTime, formatWeekday } from "../../../lib/format";

/** Two letters for a person's avatar, e.g. "LF" for Léa Fontaine. */
function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

/** A person with their avatar (initials of `name`), a line naming them (`label`, by default the name) and one about them. */
function Person({ name, label = name, detail }: { name: string; label?: string; detail: string }) {
  return (
    <>
      <Avatar className="size-13" aria-hidden="true">
        <AvatarFallback className="bg-primary-soft text-lg font-semibold text-primary">
          {initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 break-words">
        <p className="font-semibold">{label}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{detail}</p>
      </div>
    </>
  );
}

/** The "see more" link at the foot of a home card. */
function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mt-auto flex min-h-11 items-center justify-between gap-3 pt-2 text-sm font-semibold text-primary hover:underline"
    >
      {children} <ArrowRight className="shrink-0" size={18} strokeWidth={1.7} aria-hidden="true" />
    </Link>
  );
}

const HERO = "flex min-w-0 flex-col gap-4 rounded-card border p-5 md:gap-5 lg:p-7";
const HERO_LABEL = "flex items-center justify-between gap-3 text-sm font-medium text-muted-foreground";
const HERO_TITLE = "text-2xl leading-tight font-semibold tracking-tight xl:text-3xl";

function NextAppointment({ appointment }: { appointment: Appointment | undefined }) {
  const { t } = useTranslation();
  return (
    // On a phone the appointment comes first.
    <section className={cn(HERO, "border-border bg-card max-md:-order-1")} aria-labelledby="next-title">
      <div className={HERO_LABEL}>
        <h2 id="next-title">{t("patientHome.nextTitle")}</h2>
        <CalendarDays className="text-primary" size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      {appointment ? (
        <>
          <h3 className={HERO_TITLE}>{t("patientHome.appointmentLabel")}</h3>
          <div className="my-1 flex min-w-0 items-center gap-3">
            <Person
              name={appointment.professional_name}
              label={t("patientHome.with", { name: appointment.professional_name })}
              detail={t("patientHome.practitioner")}
            />
          </div>
          <div className="flex flex-wrap items-center gap-4 rounded-lg bg-primary-soft px-5 py-4 text-primary">
            <CalendarDays className="shrink-0" size={23} strokeWidth={1.65} aria-hidden="true" />
            <div className="min-w-0 flex-1 basis-28">
              <p className="font-medium first-letter:uppercase">{formatWeekday(appointment.starts_at)}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatTime(appointment.starts_at)} – {formatTime(appointment.ends_at)}
              </p>
            </div>
            <div className="flex min-h-7 items-center md:ml-auto">
              <StatusBadge status={appointment.status} />
            </div>
          </div>
          <CardLink href={paths.patient.appointments}>{t("patientHome.allAppointments")}</CardLink>
        </>
      ) : (
        <>
          <p className={HERO_TITLE}>{t("patientHome.noAppointments")}</p>
          <Link href={paths.patient.messages} className={cn(buttonVariants({ variant: "outline" }), "self-start")}>
            {t("patientHome.askTeam")}
          </Link>
        </>
      )}
    </section>
  );
}

const MILESTONES = ["intake", "review", "final"] as const;

const NODE = {
  complete: "border-primary bg-primary text-primary-foreground",
  next: "border-2 border-primary bg-card",
  pending: "border-border-strong bg-primary-soft",
} as const;

function PathwayPreview({ pathway }: { pathway: Schemas["PatientPathway"] | undefined }) {
  const { t } = useTranslation();
  const next = MILESTONES.find((kind) => !pathway?.milestones.some((milestone) => milestone.kind === kind));
  return (
    <section className={cn(HERO, "border-transparent bg-primary-soft")} aria-labelledby="pathway-preview-title">
      <div className={HERO_LABEL}>
        <h2 id="pathway-preview-title">{t("patientHome.pathwayTitle")}</h2>
        <Route className="text-primary" size={21} strokeWidth={1.65} aria-hidden="true" />
      </div>
      <h3 className={HERO_TITLE}>{t("patientHome.pathwayHeadline")}</h3>
      {pathway ? (
        <>
          <ol className="relative my-1 grid gap-4 before:absolute before:top-3 before:bottom-9 before:left-3 before:w-px before:bg-border-strong">
            {MILESTONES.map((kind) => {
              const recorded = pathway.milestones.find((milestone) => milestone.kind === kind);
              const upcoming = !recorded && next === kind && pathway.status === "open";
              const state = recorded ? "complete" : upcoming ? "next" : "pending";
              return (
                <li key={kind} data-state={state} className="relative flex items-start gap-3">
                  <span
                    className={cn("grid size-6 shrink-0 place-items-center rounded-full border", NODE[state])}
                    aria-hidden="true"
                  >
                    {recorded && <Check size={14} />}
                    {state === "next" && <span className="size-2 rounded-full bg-primary" />}
                  </span>
                  <div className="text-sm">
                    <strong className="block font-medium">{t(`labels.milestone.${kind}`)}</strong>
                    <span className="mt-0.5 block text-muted-foreground">
                      {recorded
                        ? formatDate(recorded.recorded_at)
                        : t(upcoming ? "patientHome.nextMilestone" : "patientHome.notRecorded")}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="text-sm text-muted-foreground">
            {t("patientHome.pathwayDetail", { name: pathway.coordinator_name, date: formatDate(pathway.opened_at) })}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t("patientHome.pathwayNotStarted")}</p>
      )}
      <CardLink href={paths.patient.pathway}>{t("patientHome.viewPathway")}</CardLink>
    </section>
  );
}

const PANEL =
  "flex flex-1 flex-col divide-y divide-border rounded-card border border-border bg-card px-5 pt-1.5 pb-3.5";
const SECTION = "flex min-w-0 flex-col gap-3";
const SECTION_TITLE = "text-lg font-semibold tracking-tight";

function CareContacts({
  pathway,
  appointments,
}: {
  pathway: Schemas["PatientPathway"] | undefined;
  appointments: Appointment[];
}) {
  const { t } = useTranslation();
  const byPractitioner = new Map<string, Appointment>();
  for (const appointment of appointments) {
    const previous = byPractitioner.get(appointment.professional_id);
    if (!previous || appointment.starts_at < previous.starts_at)
      byPractitioner.set(appointment.professional_id, appointment);
  }
  const contacts = [
    ...(pathway
      ? [{ id: `coordinator-${pathway.id}`, name: pathway.coordinator_name, detail: t("patientPathway.coordinator") }]
      : []),
    ...[...byPractitioner.values()].slice(0, 3).map((appointment) => ({
      id: appointment.professional_id,
      name: appointment.professional_name,
      detail: t("patientHome.contactAppointment", { date: formatWeekday(appointment.starts_at) }),
    })),
  ];
  return (
    <div className={PANEL}>
      {contacts.length === 0 && (
        <p className="flex-1 py-4 text-sm text-muted-foreground">{t("patientHome.contactsEmpty")}</p>
      )}
      {contacts.length > 0 && (
        <ul className="flex-1 divide-y divide-border">
          {contacts.map(({ id, name, detail }) => (
            <li key={id} className="flex min-h-18 min-w-0 items-center gap-3 py-2.5 md:min-h-19 md:py-3">
              <Person name={name} detail={detail} />
            </li>
          ))}
        </ul>
      )}
      <CardLink href={paths.patient.messages}>{t("patientHome.contactTeam")}</CardLink>
    </div>
  );
}

export function PatientHomePage() {
  const { t } = useTranslation();
  const me = useMe();
  const due = useDueQuestionnaires();
  const appointments = useMyAppointments();
  const pathways = useMyPathways();
  const firstName = me.data?.full_name.split(" ")[0];
  const hasDue = (due.data?.length ?? 0) > 0;

  return (
    <>
      <TodayHeader
        documentTitle={t("patientHome.title")}
        greeting={firstName ? t("patientHome.greeting", { name: firstName }) : t("patientHome.title")}
        summary={hasDue ? t("patientHome.summaryDue") : t("patientHome.connectedSummary")}
      />
      <div className="flex flex-col gap-6 md:gap-7">
        <div className="grid items-stretch gap-5 md:grid-cols-2">
          <QueryState query={pathways}>{(list) => <PathwayPreview pathway={list[0]} />}</QueryState>
          <QueryState query={appointments}>{(list) => <NextAppointment appointment={list[0]} />}</QueryState>
        </div>
        <div className="grid items-stretch gap-6 md:grid-cols-2 md:gap-5">
          <section className={SECTION} aria-labelledby="contacts-title">
            <h2 id="contacts-title" className={SECTION_TITLE}>
              {t("patientHome.contactsTitle")}
            </h2>
            <QueryState query={pathways}>
              {(list) => (
                <QueryState query={appointments}>
                  {(items) => <CareContacts pathway={list[0]} appointments={items} />}
                </QueryState>
              )}
            </QueryState>
          </section>
          {/* On a phone what to do now comes before the contacts. */}
          <section className={cn(SECTION, "max-md:-order-1")} aria-labelledby="for-you">
            <h2 id="for-you" className={SECTION_TITLE}>
              {t("patientHome.activityTitle")}
            </h2>
            <div className={PANEL}>
              <QueryState query={due}>
                {(list) =>
                  list.length > 0 ? (
                    <ul>
                      <ActionRow
                        to={paths.patient.questionnaires}
                        icon={ClipboardList}
                        title={t("patientHome.dueTitle")}
                        detail={t("patientHome.dueText")}
                        className="min-h-19 px-2"
                      />
                    </ul>
                  ) : null
                }
              </QueryState>
              <ul>
                <ActionRow
                  to={paths.patient.messages}
                  icon={MessageCircle}
                  title={t("nav.patientMessages")}
                  detail={t("patientHome.messagesDetail")}
                  className="min-h-19 px-2"
                />
              </ul>
              <section className="flex-1 py-3 md:py-4" aria-labelledby="upcoming-title">
                <h3 id="upcoming-title" className="mb-2 text-sm font-semibold">
                  {t("patientHome.laterTitle")}
                </h3>
                <QueryState query={appointments}>
                  {(list) =>
                    list.length > 1 ? (
                      <ul className="divide-y divide-border">
                        {list.slice(1, 4).map((appointment) => (
                          <li key={appointment.id} className="flex items-center gap-3 py-2">
                            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                              <CalendarDays size={20} aria-hidden="true" />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-1 break-words">
                              <strong className="font-semibold">{appointment.professional_name}</strong>
                              <span className="text-sm text-muted-foreground first-letter:uppercase">
                                {formatWeekday(appointment.starts_at)} · {formatTime(appointment.starts_at)}
                              </span>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">{t("patientHome.laterEmpty")}</p>
                    )
                  }
                </QueryState>
              </section>
              <CardLink href={paths.patient.appointments}>{t("patientHome.viewActivityAppointments")}</CardLink>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

// React Router loads a lazy route's component from this export.
