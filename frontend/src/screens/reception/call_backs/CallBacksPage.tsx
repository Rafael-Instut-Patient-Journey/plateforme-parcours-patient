"use client";

import { CalendarCheck, CalendarX2, Download, Phone, PhoneOff } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import type { Schemas } from "../../../api/core/client";
import { useCallBacks } from "../../../api/reception";
import { paths } from "@/lib/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv } from "../../../lib/csv";
import { formatDate, formatPhone, formatTime } from "../../../lib/format";
import { initials } from "../../../lib/initials";

type CallBack = Schemas["CallBack"];

export function CallBacksPage() {
  const { t } = useTranslation();
  const callBacks = useCallBacks();

  function exportList(list: CallBack[]) {
    downloadCsv(
      "a-rappeler.csv",
      [t("export.patient"), t("export.phone"), t("export.missed"), t("export.lastMissed"), t("export.next")],
      list.map((c) => [
        c.patient_name,
        c.phone ? formatPhone(c.phone) : null,
        c.missed,
        `${formatDate(c.last_missed_at)} ${formatTime(c.last_missed_at)}`,
        c.next_appointment_at
          ? `${formatDate(c.next_appointment_at)} ${formatTime(c.next_appointment_at)}`
          : t("export.nothingBooked"),
      ]),
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t("callBacks.title")}>
        {callBacks.data && callBacks.data.length > 0 && (
          <Button variant="secondary" onClick={() => exportList(callBacks.data)}>
            <Download aria-hidden="true" />
            {t("export.csv")}
          </Button>
        )}
      </PageHeader>
      <p className="-mt-2 mb-7 max-w-2xl text-sm text-muted-foreground">{t("callBacks.intro")}</p>
      <QueryState
        query={callBacks}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("callBacks.empty"),
          children: <p>{t("callBacks.emptyHint")}</p>,
        }}
      >
        {(list) => {
          // Nothing booked yet comes first: those are the calls that can bring someone back.
          const unbooked = list.filter((c) => !c.next_appointment_at);
          const rebooked = list.filter((c) => c.next_appointment_at);
          return (
            <div className="flex flex-col gap-6">
              {unbooked.length > 0 && (
                <CallGroup icon={CalendarX2} title={t("callBacks.nothingBooked")} items={unbooked} urgent />
              )}
              {rebooked.length > 0 && (
                <CallGroup icon={CalendarCheck} title={t("callBacks.rebooked")} items={rebooked} />
              )}
            </div>
          );
        }}
      </QueryState>
    </div>
  );
}

function CallGroup({
  icon: Icon,
  title,
  items,
  urgent = false,
}: {
  icon: typeof CalendarX2;
  title: string;
  items: CallBack[];
  urgent?: boolean;
}) {
  const id = useId();
  return (
    <section className="overflow-hidden rounded-card border border-border bg-card shadow-card" aria-labelledby={id}>
      <div className="flex min-h-12 items-center gap-2.5 border-b border-border bg-muted/60 px-4 md:px-5">
        <Icon
          className={urgent ? "text-destructive" : "text-primary"}
          size={17}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <h2 id={id} className="text-sm font-semibold tracking-tight">
          {title}
        </h2>
        <Badge variant="count">{items.length}</Badge>
      </div>
      <ul className="divide-y divide-border">
        {items.map((c) => (
          <CallRow key={c.patient_id} callBack={c} />
        ))}
      </ul>
    </section>
  );
}

/** One person to call: who, how often they missed, when last, what's booked, and the number to dial. */
function CallRow({ callBack: c }: { callBack: CallBack }) {
  const { t } = useTranslation();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:flex-nowrap md:px-5">
      <div className="flex min-w-0 flex-1 basis-60 items-center gap-3">
        <Avatar className="size-10 shrink-0" aria-hidden="true">
          <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
            {initials(c.patient_name)}
          </AvatarFallback>
        </Avatar>
        <div className="grid min-w-0 gap-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Link
              className="rounded-sm font-semibold text-foreground decoration-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={paths.reception.patient(c.patient_id)}
              aria-label={t("callBacks.open", { name: c.patient_name })}
            >
              {c.patient_name}
            </Link>
            <Badge variant="destructive">{t("callBacks.missed", { count: c.missed })}</Badge>
          </p>
          <p className="text-sm text-muted-foreground">
            {t("callBacks.lastMissed", { date: formatDate(c.last_missed_at) })}
            {c.next_appointment_at && (
              <>
                {" · "}
                <span className="text-foreground">
                  {t("callBacks.next", {
                    date: formatDate(c.next_appointment_at),
                    time: formatTime(c.next_appointment_at),
                  })}
                </span>
              </>
            )}
          </p>
        </div>
      </div>
      {c.phone ? (
        <a
          className={cn(
            buttonVariants({ variant: "outline" }),
            "w-full shrink-0 tabular-nums sm:ml-13 sm:w-auto md:ml-0",
          )}
          href={`tel:${c.phone}`}
          aria-label={t("callBacks.call", { name: c.patient_name })}
        >
          <Phone className="text-primary" aria-hidden="true" />
          {formatPhone(c.phone)}
        </a>
      ) : (
        <span className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground sm:ml-13 md:ml-0">
          <PhoneOff size={16} strokeWidth={1.75} aria-hidden="true" />
          {t("callBacks.noPhone")}
        </span>
      )}
    </li>
  );
}
