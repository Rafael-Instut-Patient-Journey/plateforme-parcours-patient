"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useCallBacks } from "../../../api/reception";
import { paths } from "@/lib/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv } from "../../../lib/csv";
import { formatDate, formatPhone, formatTime } from "../../../lib/format";

export function CallBacksPage() {
  const { t } = useTranslation();
  const callBacks = useCallBacks();

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("callBacks.title")}>
        {callBacks.data && callBacks.data.length > 0 && (
          <Button
            variant="secondary"
            onClick={() =>
              downloadCsv(
                "a-rappeler.csv",
                [t("export.patient"), t("export.phone"), t("export.missed"), t("export.lastMissed"), t("export.next")],
                callBacks.data.map((c) => [
                  c.patient_name,
                  c.phone ? formatPhone(c.phone) : null,
                  c.missed,
                  `${formatDate(c.last_missed_at)} ${formatTime(c.last_missed_at)}`,
                  c.next_appointment_at
                    ? `${formatDate(c.next_appointment_at)} ${formatTime(c.next_appointment_at)}`
                    : t("export.nothingBooked"),
                ]),
              )
            }
          >
            {t("export.csv")}
          </Button>
        )}
      </PageHeader>
      <p className="mb-8 text-sm text-muted-foreground">{t("callBacks.intro")}</p>
      <QueryState
        query={callBacks}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("callBacks.empty"),
          children: <p>{t("callBacks.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <ul className="divide-y divide-border rounded-card border border-border bg-card px-4 shadow-card md:px-5">
            {list.map((c) => (
              <li key={c.patient_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="flex flex-wrap items-center gap-x-2">
                    <Link
                      className="inline-flex min-h-11 items-center rounded-sm font-semibold underline decoration-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      href={paths.reception.patient(c.patient_id)}
                      aria-label={t("callBacks.open", { name: c.patient_name })}
                    >
                      {c.patient_name}
                    </Link>{" "}
                    <Badge variant="destructive">{t("callBacks.missed", { count: c.missed })}</Badge>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t("callBacks.lastMissed", { date: formatDate(c.last_missed_at) })} ·{" "}
                    {c.next_appointment_at
                      ? t("callBacks.next", {
                          date: formatDate(c.next_appointment_at),
                          time: formatTime(c.next_appointment_at),
                        })
                      : t("callBacks.nothingBooked")}
                  </p>
                </div>
                {c.phone ? (
                  <a
                    className={cn(buttonVariants({ variant: "outline" }), "tabular-nums")}
                    href={`tel:${c.phone}`}
                    aria-label={t("callBacks.call", { name: c.patient_name })}
                  >
                    {formatPhone(c.phone)}
                  </a>
                ) : (
                  <span className="text-sm text-muted-foreground">{t("callBacks.noPhone")}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
