"use client";

import { CalendarCheck, CalendarX2, ChevronDown, Download, Ellipsis, Phone, PhoneOff } from "lucide-react";
import { useId, useState } from "react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "cn";
import { downloadCsv } from "../../../lib/csv";
import { formatDate, formatPhone, formatTime } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { CallHistory, CallLogForm, FollowUpSummary, LastCallLine } from "./CallAttempts";

type CallBack = Schemas["CallBack"];

export function CallBacksPage() {
  const { t } = useTranslation();
  const callBacks = useCallBacks();
  usePageTitle(t("callBacks.title"));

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
    <div>
      {/* The export is occasional office work: it waits in a menu, so calling comes first. */}
      <div className="mb-3 flex items-start justify-between gap-4">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("callBacks.title")}</h1>
        {callBacks.data && callBacks.data.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" className="shrink-0" aria-label={t("callBacks.more")}>
                <Ellipsis aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent data-space="desk" align="end" className="w-auto min-w-56">
              <DropdownMenuItem className="min-h-11 gap-2.5 px-3" onSelect={() => exportList(callBacks.data)}>
                <Download aria-hidden="true" />
                {t("export.csv")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="mb-7 max-w-2xl text-sm text-muted-foreground">{t("callBacks.intro")}</p>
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

/** One person to call: who, how often they missed, when last, what's booked, the number to
 * dial, the calls already made, and logging the one just made. */
function CallRow({ callBack: c }: { callBack: CallBack }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:flex-nowrap md:px-5">
        <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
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
            <LastCallLine attempts={c.attempts} />
            {c.follow_up && <FollowUpSummary flag={c.follow_up} />}
          </div>
        </div>
        <div className="flex w-full shrink-0 flex-wrap gap-2 sm:ml-13 sm:w-auto md:ml-0">
          {c.phone ? (
            <a
              className={cn(buttonVariants({ variant: "outline" }), "tabular-nums max-sm:flex-1")}
              href={`tel:${c.phone}`}
              aria-label={t("callBacks.call", { name: c.patient_name })}
            >
              <Phone className="text-primary" aria-hidden="true" />
              {formatPhone(c.phone)}
            </a>
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <PhoneOff size={16} strokeWidth={1.75} aria-hidden="true" />
              {t("callBacks.noPhone")}
            </span>
          )}
          <Button
            variant="secondary"
            className="max-sm:flex-1"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
          >
            {t("calls.log")} <span className="sr-only">{t("calls.forName", { name: c.patient_name })}</span>
            <ChevronDown className={cn("transition-transform", open && "rotate-180")} aria-hidden="true" />
          </Button>
        </div>
      </div>
      {open && (
        <div
          id={panelId}
          className="grid gap-6 border-t border-border bg-muted/40 px-4 py-5 md:grid-cols-5 md:px-5 md:pl-18"
        >
          <div className="md:col-span-3">
            <CallLogForm patientId={c.patient_id} patientName={c.patient_name} />
          </div>
          <div className="grid content-start gap-3 md:col-span-2">
            <h3 className="text-sm font-semibold">{t("calls.history")}</h3>
            <CallHistory attempts={c.attempts} />
          </div>
        </div>
      )}
    </li>
  );
}
