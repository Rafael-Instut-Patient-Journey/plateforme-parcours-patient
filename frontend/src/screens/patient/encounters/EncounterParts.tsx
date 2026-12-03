"use client";

import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

import { AppointmentKindTag } from "../../../components/appointments/AppointmentKindTag";
import { formatDayShort, formatMonthShort } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { instituteDate } from "../../../lib/time";
import { daysUntil, type Encounter } from "./encounters";

/** The encounter's name: the class for a group session, the discipline for an appointment
 * ("Sophrologie"), or "Rendez-vous individuel" when the practitioner has none on file. */
export function useEncounterTitle() {
  const { t } = useTranslation();
  return (encounter: Encounter) => encounter.title ?? t("patientEncounter.individual");
}

/** "Aujourd'hui", "Demain", "Dans 4 jours". */
export function useRelativeDay() {
  const { t } = useTranslation();
  return (startsAt: string) => {
    const days = daysUntil(startsAt);
    if (days <= 0) return t("patientEncounter.today");
    if (days === 1) return t("patientEncounter.tomorrow");
    return t("patientEncounter.inDays", { count: days });
  };
}

/** A small calendar leaf: weekday, day number, month. Decorative; the date is also written out. */
export function DateLeaf({ startsAt, quiet = false }: { startsAt: string; quiet?: boolean }) {
  const day = instituteDate(startsAt);
  const [weekday, date] = formatDayShort(day).split(" ");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex w-16 shrink-0 flex-col items-center gap-0.5 rounded-xl py-2.5",
        quiet ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary",
      )}
    >
      <span className="text-xs font-medium capitalize">{weekday.replace(".", "")}</span>
      <span className="text-2xl leading-none font-semibold tabular-nums">{date}</span>
      <span className="text-xs">{formatMonthShort(day.slice(0, 7))}</span>
    </span>
  );
}

/** The person the patient will meet, with what they are to the patient, and "by phone" when
 * the session is a call rather than a visit. */
export function EncounterPerson({
  encounter,
  quiet = false,
  className,
}: {
  encounter: Encounter;
  quiet?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <div className={cn("flex min-w-0 items-center gap-3", className)}>
      <Avatar className="size-11" aria-hidden="true">
        <AvatarFallback
          className={cn("font-semibold", quiet ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary")}
        >
          {initials(encounter.professionalName)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="font-semibold break-words">{encounter.professionalName}</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          {encounter.kind === "group" ? t("patientEncounter.leads") : t("patientHome.practitioner")}
          <AppointmentKindTag kind={encounter.mode} />
        </p>
      </div>
    </div>
  );
}

/** Marks a group class, so it never reads as a one-to-one appointment. */
export function GroupTag() {
  const { t } = useTranslation();
  return (
    <Badge variant="tag">
      <Users aria-hidden="true" />
      {t("patientEncounter.group")}
    </Badge>
  );
}
