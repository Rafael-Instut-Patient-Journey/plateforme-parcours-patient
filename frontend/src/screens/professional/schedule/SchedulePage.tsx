"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { useMe } from "../../../api/identity_access";
import { useAppointmentRooms } from "../../../api/rooms";
import { useGroupSessions, useMyAppointments, type PlanningSlot } from "../../../api/scheduling";
import { CalendarBoard, useCalendarPeriod } from "../../../components/appointments/planning/CalendarBoard";
import { CalendarLayout } from "../../../components/appointments/planning/CalendarLayout";
import { MiniMonth } from "../../../components/appointments/planning/MiniMonth";
import { toneDot, type Person } from "../../../components/appointments/planning/views";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatWeekday } from "../../../lib/format";
import { addDays, instituteDate, instituteDateTime } from "../../../lib/time";

const REFRESH_MS = 60_000;

/**
 * A practitioner's (or coordinator's) own planning: their consultations and the group sessions they
 * lead, in the same calendar as the shared planning (day, week, month, year, calendar or list).
 */
export function SchedulePage() {
  const { t } = useTranslation();
  const me = useMe().data;
  // One person: on a phone the day reads best as its timeline.
  const calendar = useCalendarPeriod("week", "calendar");
  const [panelOpen, setPanelOpen] = useState(false);
  const { period, anchor, setAnchor } = calendar;
  const range = {
    start: instituteDateTime(period.start).toISOString(),
    end: instituteDateTime(addDays(period.start, period.days)).toISOString(),
  };
  const appointments = useMyAppointments(range, REFRESH_MS);
  const groups = useGroupSessions(range);
  const rooms = useAppointmentRooms((appointments.data ?? []).map((a) => a.id));

  const slots: PlanningSlot[] = me
    ? [
        ...(appointments.data ?? []).map((a) => ({
          id: a.id,
          professional_id: me.id,
          professional_name: me.full_name,
          starts_at: a.starts_at,
          ends_at: a.ends_at,
          status: a.status,
          kind: a.kind,
          patient_id: a.patient_id,
          // The confirmed room travels with the name: the calendar shows it wherever it shows who.
          patient_name: rooms.has(a.id) ? `${a.patient_name} · ${rooms.get(a.id)}` : a.patient_name,
        })),
        // Coordinators receive every group session: keep the ones this person leads.
        ...(groups.data ?? [])
          .filter((s) => s.professional_id === me.id)
          .map((s) => ({
            id: `group-${s.id}`,
            professional_id: me.id,
            professional_name: me.full_name,
            starts_at: s.starts_at,
            ends_at: s.ends_at,
            status: s.status === "cancelled" ? ("cancelled" as const) : ("scheduled" as const),
            kind: "on_site" as const,
            patient_id: null,
            patient_name: `${s.title} · ${t("thera.group")}`,
          })),
      ].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    : [];
  // One query for the board: loading or failing while either source is.
  const board = {
    ...appointments,
    isPending: appointments.isPending || groups.isPending || !me,
    isError: appointments.isError || groups.isError,
    data: slots,
  } as UseQueryResult<PlanningSlot[]>;

  const people = new Map<string, Person>(me ? [[me.id, { ...me, tone: 0 }]] : []);
  const busy = new Set(slots.filter((s) => s.status !== "cancelled").map((s) => instituteDate(s.starts_at)));
  const consultations = slots.filter((s) => !s.id.startsWith("group-") && s.status !== "cancelled").length;
  const groupCount = slots.filter((s) => s.id.startsWith("group-") && s.status !== "cancelled").length;

  const side = (compact: boolean) => (
    <div className={cn("flex flex-col gap-4", compact && "sm:grid sm:grid-cols-2 sm:items-start sm:gap-6")}>
      <MiniMonth
        anchor={anchor}
        onPick={(day) => {
          setAnchor(day);
          if (compact) setPanelOpen(false);
        }}
        busy={busy}
      />
      <div className={cn("grid gap-3", !compact && "border-t border-border pt-3")}>
        <dl className="grid gap-2 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <i className={cn("size-2.5 rounded-full", toneDot(0))} aria-hidden="true" />
              {t("schedule.legendConsultations")}
            </dt>
            <dd className="font-semibold tabular-nums">{consultations}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{t("schedule.legendGroups")}</dt>
            <dd className="font-semibold tabular-nums">{groupCount}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted-foreground">{t("schedule.periodNote")}</p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-5" data-layout="full">
      <PageHeader title={t("schedule.title")} />
      <div className="lg:h-[max(36rem,calc(100dvh-16rem))]">
        <CalendarLayout
          id="my-planning"
          defaultSide={22}
          side={side}
          main={<CalendarBoard state={calendar} slots={board} people={people} label={t("schedule.title")} />}
          label={t("planning.pickDay")}
          summary={`${formatWeekday(`${anchor}T12:00:00Z`)} · ${t("schedule.consultations", { count: consultations })}`}
          open={panelOpen}
          onOpenChange={setPanelOpen}
          className="h-full"
        />
      </div>
    </div>
  );
}
