"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useMyAppointments, type Appointment } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatTime, formatWeekday } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { addDays, instituteDateTime, instituteToday } from "../../../lib/time";
import { paths } from "@/lib/paths";

const DAYS_SHOWN = 7;
const REFRESH_MS = 60_000;

function thisWeek() {
  const today = instituteToday();
  return {
    start: instituteDateTime(today).toISOString(),
    end: instituteDateTime(addDays(today, DAYS_SHOWN)).toISOString(),
  };
}

function byDay(appointments: Appointment[]): [string, Appointment[]][] {
  const days = new Map<string, Appointment[]>();
  for (const a of appointments) {
    const day = formatWeekday(a.starts_at);
    days.set(day, [...(days.get(day) ?? []), a]);
  }
  return [...days];
}

export function SchedulePage() {
  const { t } = useTranslation();
  const [range] = useState(thisWeek);
  const appointments = useMyAppointments(range, REFRESH_MS);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t("schedule.title")} />
      <QueryState query={appointments} empty={{ isEmpty: (list) => list.length === 0, title: t("schedule.empty") }}>
        {(list) =>
          byDay(list).map(([day, items]) => (
            <section key={day} className="mb-8" aria-label={day}>
              <h2 className="mb-4 text-lg font-semibold tracking-tight first-letter:uppercase">{day}</h2>
              <div className="divide-y divide-border rounded-card border border-border bg-card">
                {items.map((a) => (
                  <div key={a.id} className="flex items-center gap-4 px-5 py-4">
                    <div className="flex w-20 shrink-0 flex-col gap-1 tabular-nums sm:w-28">
                      <strong className="font-semibold">{formatTime(a.starts_at)}</strong>
                      <span className="text-sm text-muted-foreground">{formatTime(a.ends_at)}</span>
                    </div>
                    <Link
                      className="inline-flex min-h-11 min-w-0 flex-1 items-center font-semibold no-underline wrap-anywhere decoration-primary underline-offset-4 hover:underline"
                      href={paths.pro.patient(a.patient_id)}
                    >
                      {a.patient_name}
                    </Link>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </section>
          ))
        }
      </QueryState>
    </div>
  );
}
