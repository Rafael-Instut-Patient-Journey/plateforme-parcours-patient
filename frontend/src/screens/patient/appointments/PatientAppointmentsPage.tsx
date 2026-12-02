"use client";

import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useMyAppointments } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { StatusBadge } from "../../../components/feedback/StatusBadge";
import { formatTime, formatWeekday } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { MyGroupSessions } from "./MyGroupSessions";
import { RateSessions } from "./RateSessions";

export function PatientAppointmentsPage() {
  const { t } = useTranslation();
  const appointments = useMyAppointments();

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t("patientAppointments.title")} />
      <QueryState
        query={appointments}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("patientAppointments.empty"),
          children: <p className="text-lg leading-relaxed">{t("patientAppointments.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <section className="mb-8 flex flex-col gap-4" aria-label={t("patientAppointments.title")}>
            <p className="text-sm text-muted-foreground">{t("patientAppointments.intro")}</p>
            <div className="divide-y divide-border rounded-card border border-border bg-card">
              {list.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 md:px-5">
                  <div className="flex min-w-0 flex-1 basis-52 items-start gap-3 md:items-center">
                    <CalendarDays className="shrink-0 text-primary" size={20} strokeWidth={1.7} aria-hidden="true" />
                    <div className="flex min-w-0 flex-col gap-1">
                      <strong className="font-semibold first-letter:uppercase">{formatWeekday(a.starts_at)}</strong>
                      <span className="text-sm text-muted-foreground">
                        {formatTime(a.starts_at)} – {formatTime(a.ends_at)}
                      </span>
                    </div>
                  </div>
                  <div className="order-last flex min-w-0 basis-full flex-col gap-1 break-words md:order-none md:flex-1 md:basis-48">
                    <strong className="font-semibold">{a.professional_name}</strong>
                    <span className="text-sm text-muted-foreground">{t("patientHome.appointmentLabel")}</span>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </section>
        )}
      </QueryState>
      <MyGroupSessions />
      <RateSessions />
    </div>
  );
}

// React Router loads a lazy route's component from this export.
