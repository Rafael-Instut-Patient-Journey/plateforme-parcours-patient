"use client";

import { ChevronDown, Phone } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { cn } from "cn";
import type { Schemas } from "../../../api/core/client";
import { useLostPatients, useReviewFollowUp } from "../../../api/reception";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatPhone } from "../../../lib/format";
import { paths } from "@/lib/paths";
import { CallHistory, CallLogForm, FollowUpSummary, LastCallLine } from "../../reception/call_backs/CallAttempts";

type LostPatient = Schemas["LostPatient"];

/** Patients in the coordinator's care teams who may have dropped out: why the rules flagged
 * them, the calls made, and the coordinator's decision. Nothing is decided automatically. */
export function LostPage() {
  const { t } = useTranslation();
  const lost = useLostPatients();

  return (
    // Left-aligned with the space's other pages; each row keeps a comfortable width.
    <div className="max-w-5xl">
      <PageHeader title={t("lost.title")} />
      <p className="-mt-2 mb-8 max-w-2xl text-muted-foreground">{t("lost.intro")}</p>
      <QueryState query={lost}>
        {(list) => {
          if (list.length === 0) return <NobodyLost />;
          const toReview = list.filter((p) => p.follow_up.status === "possibly_lost");
          const confirmed = list.filter((p) => p.follow_up.status === "confirmed_lost");
          return (
            <div className="grid gap-10">
              {toReview.length > 0 && <LostGroup title={t("lost.toReview")} items={toReview} />}
              {confirmed.length > 0 && <LostGroup title={t("lost.confirmed")} items={confirmed} />}
            </div>
          );
        }}
      </QueryState>
    </div>
  );
}

/** The care-path drawing's family: a trail whose stops are all joined, sprigs along the way. */
function StillOnThePath() {
  const trail = "M10 104 C 44 104, 50 78, 80 78 S 124 50, 150 50 S 196 30, 222 28";
  const stops = [
    [80, 78],
    [150, 50],
    [222, 28],
  ];
  return (
    <svg viewBox="0 0 240 120" className="h-auto w-52 shrink-0 text-primary" aria-hidden="true" focusable="false">
      <g fill="currentColor" fillOpacity="0.05">
        <circle cx="176" cy="52" r="44" />
        <circle cx="62" cy="86" r="32" />
      </g>
      <path
        d={trail}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      {/* Sprigs along the trail. */}
      {[
        [114, 72, -12],
        [190, 46, 10],
      ].map(([x, y, r]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${r})`} fill="currentColor" fillOpacity="0.28">
          <path d="M0 0 C -7 -9, -6 -20, 0 -26 C 6 -20, 7 -9, 0 0 Z" />
          <path d="M0 -6 C 9 -9, 14 -16, 16 -23 C 7 -22, 2 -14, 0 -6 Z" fillOpacity="0.7" />
        </g>
      ))}
      {stops.map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="11" fill="currentColor" />
          <path d="M-5 0 l3.5 3.5 l6.5 -7" fill="none" stroke="var(--card)" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}

function NobodyLost() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-6 border-y border-border py-10 sm:flex-row sm:items-center sm:gap-10">
      <StillOnThePath />
      <div className="flex max-w-md flex-col gap-1.5">
        <p className="text-lg font-semibold tracking-tight">{t("lost.empty")}</p>
        <p className="text-muted-foreground">{t("lost.emptyHint")}</p>
      </div>
    </div>
  );
}

function LostGroup({ title, items }: { title: string; items: LostPatient[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-baseline gap-2.5 text-base font-semibold tracking-tight">
        {title}
        <span className="text-sm font-normal text-muted-foreground tabular-nums">{items.length}</span>
      </h2>
      <ul className="divide-y divide-border border-y border-border">
        {items.map((p) => (
          <LostRow key={p.patient_id} patient={p} />
        ))}
      </ul>
    </section>
  );
}

/** One patient: why they were flagged, where they stand, the calls, and the decision. */
function LostRow({ patient: p }: { patient: LostPatient }) {
  const { t } = useTranslation();
  const review = useReviewFollowUp();
  const [callsOpen, setCallsOpen] = useState(false);
  const panelId = useId();
  const confirmed = p.follow_up.status === "confirmed_lost";
  const deciding = review.isPending ? review.variables?.decision : undefined;

  return (
    <li className="py-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
        <article className="grid min-w-0 flex-1 gap-1.5">
          <h3 className="text-lg font-semibold tracking-tight">
            <Link
              className="rounded-sm text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={paths.pro.patient(p.patient_id)}
            >
              {p.patient_name}
            </Link>
          </h3>
          <FollowUpSummary flag={p.follow_up} />
          <p className="text-sm text-muted-foreground">
            {p.last_appointment_at
              ? t("lost.lastAppointment", { date: formatDate(p.last_appointment_at) })
              : t("lost.noAppointment")}
            {" · "}
            {p.next_appointment_at
              ? t("lost.next", { date: formatDate(p.next_appointment_at) })
              : t("lost.nothingBooked")}
          </p>
          <LastCallLine attempts={p.attempts} />
          {confirmed && p.follow_up.decided_at && (
            <p className="text-sm text-muted-foreground">
              {p.follow_up.decided_by_name
                ? t("followUp.decidedBy", {
                    date: formatDate(p.follow_up.decided_at),
                    name: p.follow_up.decided_by_name,
                  })
                : t("followUp.decided", { date: formatDate(p.follow_up.decided_at) })}
            </p>
          )}
        </article>
        <div className="flex flex-wrap items-center gap-2 max-sm:*:flex-1 md:max-w-sm md:justify-end">
          <Button
            variant="secondary"
            onClick={() => review.mutate({ patient_id: p.patient_id, decision: "resumed" })}
            pending={deciding === "resumed"}
          >
            {t("lost.resumed")} <span className="sr-only">{t("lost.forName", { name: p.patient_name })}</span>
          </Button>
          {!confirmed && (
            <ConfirmButton
              question={t("lost.confirmQuestion", { name: p.patient_name })}
              confirmLabel={t("lost.confirm")}
              onConfirm={() => review.mutate({ patient_id: p.patient_id, decision: "confirmed_lost" })}
              pending={deciding === "confirmed_lost"}
            >
              {t("lost.confirm")} <span className="sr-only">{t("lost.forName", { name: p.patient_name })}</span>
            </ConfirmButton>
          )}
        </div>
      </div>
      {review.isError && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {t("lost.failed")}
        </p>
      )}
      <div className="mt-3 -ml-4 flex flex-wrap items-center gap-2">
        {p.phone && (
          <a
            className={cn(buttonVariants({ variant: "ghost" }), "tabular-nums")}
            href={`tel:${p.phone}`}
            aria-label={t("callBacks.call", { name: p.patient_name })}
          >
            <Phone aria-hidden="true" />
            {formatPhone(p.phone)}
          </a>
        )}
        <Button
          variant="quiet"
          aria-expanded={callsOpen}
          aria-controls={panelId}
          onClick={() => setCallsOpen((value) => !value)}
        >
          {t("lost.calls")}
          {p.attempts.length > 0 && <Badge variant="count">{p.attempts.length}</Badge>}{" "}
          <span className="sr-only">{t("lost.forName", { name: p.patient_name })}</span>
          <ChevronDown className={cn("transition-transform", callsOpen && "rotate-180")} aria-hidden="true" />
        </Button>
      </div>
      {callsOpen && (
        <div id={panelId} className="mt-3 grid gap-6 rounded-lg bg-muted/50 p-4 md:grid-cols-5 md:p-5">
          <div className="grid content-start gap-3 md:col-span-2">
            <h4 className="text-sm font-semibold">{t("calls.history")}</h4>
            <CallHistory attempts={p.attempts} />
          </div>
          <div className="md:col-span-3">
            <CallLogForm patientId={p.patient_id} patientName={p.patient_name} />
          </div>
        </div>
      )}
    </li>
  );
}
