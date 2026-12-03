"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { useMe } from "../../../api/identity_access";
import { useGroupSessions, useMyAppointments, type PlanningSlot } from "../../../api/scheduling";
import { CalendarBoard, useCalendarPeriod } from "../../../components/appointments/planning/CalendarBoard";
import { MiniMonth } from "../../../components/appointments/planning/MiniMonth";
import { toneDot, type Person } from "../../../components/appointments/planning/views";
import { PageHeader } from "../../../components/layout/PageHeader";
import { ResizableSplit } from "../../../components/layout/ResizableSplit";
import { addDays, instituteDate, instituteDateTime } from "../../../lib/time";

const REFRESH_MS = 60_000;

/**
 * A practitioner's (or coordinator's) own planning: their consultations and the group sessions they
 * lead, in the same calendar as the shared planning (day, week, month, year, calendar or list).
 */
export function SchedulePage() {
  const { t } = useTranslation();
  const me = useMe().data;
  const calendar = useCalendarPeriod();
  const { period, anchor, setAnchor } = calendar;
  const range = {
    start: instituteDateTime(period.start).toISOString(),
    end: instituteDateTime(addDays(period.start, period.days)).toISOString(),
  };
  const appointments = useMyAppointments(range, REFRESH_MS);
  const groups = useGroupSessions(range);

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
          patient_name: a.patient_name,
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

  const side = (
    <aside
      className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-card border border-border bg-card p-4 shadow-card"
      aria-label={t("planning.pickDay")}
    >
      <MiniMonth anchor={anchor} onPick={setAnchor} busy={busy} />
      <dl className="grid gap-2 border-t border-border pt-3 text-sm">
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
    </aside>
  );

  return (
    <div className="flex flex-col gap-5" data-layout="full">
      <PageHeader title={t("schedule.title")} />
      <div className="lg:h-[max(36rem,calc(100dvh-16rem))]">
        <ResizableSplit
          id="my-planning"
          defaultSide={22}
          side={side}
          main={<CalendarBoard state={calendar} slots={board} people={people} label={t("schedule.title")} />}
          className="h-full"
        />
      </div>
    </div>
  );
}
