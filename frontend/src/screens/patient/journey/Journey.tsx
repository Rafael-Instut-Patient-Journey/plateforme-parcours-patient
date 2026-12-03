"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "react-i18next";

import { paths } from "@/lib/paths";
import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import { formatDate } from "../../../lib/format";

type Pathway = Schemas["PatientPathway"];
const MILESTONES = ["intake", "review", "final"] as const;
type StepState = "complete" | "next" | "pending";

function milestoneStates(
  pathway: Pathway | undefined,
): { kind: (typeof MILESTONES)[number]; state: StepState; date?: string }[] {
  const next = MILESTONES.find((kind) => !pathway?.milestones.some((m) => m.kind === kind));
  return MILESTONES.map((kind) => {
    const recorded = pathway?.milestones.find((m) => m.kind === kind);
    if (recorded) return { kind, state: "complete", date: recorded.recorded_at };
    return { kind, state: pathway?.status === "open" && next === kind ? "next" : "pending" };
  });
}

/**
 * The care path drawn as a winding trail with its three assessments as stops: filled when
 * recorded, ringed when next. Drawn in `currentColor` on a soft surface. Decorative; the same
 * facts are listed in text beside it.
 */
function JourneyPicture({ steps }: { steps: StepState[] }) {
  const stops = [
    [62, 150],
    [182, 92],
    [300, 46],
  ];
  const trail = "M10 186 C 60 186, 40 150, 62 150 S 130 120, 182 92 S 250 40, 300 46 S 350 30, 356 18";
  return (
    <svg viewBox="0 0 360 200" className="h-auto w-full" aria-hidden="true" focusable="false">
      <g fill="var(--card)" opacity="0.7">
        <circle cx="292" cy="74" r="62" />
        <circle cx="78" cy="148" r="46" />
      </g>
      <path d={trail} fill="none" stroke="var(--card)" strokeWidth="12" strokeLinecap="round" />
      <path
        d={trail}
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      {/* Sprigs along the trail. */}
      {[
        [110, 150, -20],
        [236, 92, 15],
        [330, 90, -10],
      ].map(([x, y, r]) => (
        <g key={`${x}`} transform={`translate(${x} ${y}) rotate(${r})`} fill="currentColor" fillOpacity="0.35">
          <path d="M0 0 C -8 -10, -6 -22, 0 -28 C 6 -22, 8 -10, 0 0 Z" />
          <path d="M0 -6 C 10 -10, 16 -18, 18 -26 C 8 -24, 2 -16, 0 -6 Z" fillOpacity="0.7" />
        </g>
      ))}
      {stops.map(([x, y], index) => {
        const state = steps[index];
        return (
          <g key={index} transform={`translate(${x} ${y})`}>
            {state === "next" && <circle r="22" fill="currentColor" fillOpacity="0.14" />}
            <circle
              r="14"
              fill={state === "complete" ? "currentColor" : "var(--card)"}
              stroke="currentColor"
              strokeOpacity={state === "pending" ? 0.35 : 1}
              strokeWidth="2.5"
            />
            {state === "complete" && (
              <path d="M-6 0 l4 4 l8 -8" fill="none" stroke="var(--card)" strokeWidth="3" strokeLinecap="round" />
            )}
            {state === "next" && <circle r="5" fill="currentColor" />}
          </g>
        );
      })}
    </svg>
  );
}

function StepMark({ state }: { state: StepState }) {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" focusable="false">
      <circle
        cx="12"
        cy="12"
        r="10"
        fill={state === "complete" ? "currentColor" : "var(--card)"}
        stroke="currentColor"
        strokeOpacity={state === "pending" ? 0.35 : 1}
        strokeWidth="2"
      />
      {state === "complete" && (
        <path d="M7.5 12.5 l3 3 l6 -6.5" fill="none" stroke="var(--card)" strokeWidth="2.2" strokeLinecap="round" />
      )}
      {state === "next" && <circle cx="12" cy="12" r="4" fill="currentColor" />}
    </svg>
  );
}

/**
 * Where the patient is in their care path, drawn and listed, on a soft surface. On the home it
 * links to the pathway page; on that page it carries the pathway's dates instead.
 */
export function Journey({ pathway, onPathwayPage = false }: { pathway: Pathway | undefined; onPathwayPage?: boolean }) {
  const { t } = useTranslation();
  const steps = milestoneStates(pathway);
  return (
    <section
      className="grid min-w-0 gap-6 rounded-card bg-primary-soft p-6 md:grid-cols-2 md:items-center md:p-8"
      aria-labelledby="journey-title"
    >
      <div className="flex min-w-0 flex-col gap-5">
        {onPathwayPage ? (
          <h2 id="journey-title" className="text-2xl font-semibold tracking-tight">
            {t("patientHome.pathwayHeadline")}
          </h2>
        ) : (
          <div>
            <h2 id="journey-title" className="text-2xl font-semibold tracking-tight">
              {t("patientHome.journeyTitle")}
            </h2>
            <p className="mt-1 text-lg text-muted-foreground">{t("patientHome.pathwayHeadline")}</p>
          </div>
        )}
        <ol className="flex flex-col gap-3" aria-label={t("patientPathway.stepsTitle")}>
          {steps.map(({ kind, state, date }) => (
            <li key={kind} data-state={state} className="flex items-start gap-3">
              <StepMark state={state} />
              <span className="min-w-0">
                <span className={cn("block", state === "pending" ? "font-medium" : "font-semibold")}>
                  {t(`labels.milestone.${kind}`)}
                </span>
                <span className="block text-sm text-muted-foreground">
                  {date
                    ? formatDate(date)
                    : t(state === "next" ? "patientHome.nextMilestone" : "patientHome.stepLater")}
                </span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1 border-t border-border-strong pt-4">
          {!pathway ? (
            <p className="text-sm text-muted-foreground">{t("patientPathway.notStartedHint")}</p>
          ) : (
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">{t("patientPathway.coordinator")}</dt>
                <dd className="font-semibold">{pathway.coordinator_name}</dd>
              </div>
              {onPathwayPage && (
                <div>
                  <dt className="text-muted-foreground">{t("patientPathway.start")}</dt>
                  <dd className="font-semibold">{formatDate(pathway.opened_at)}</dd>
                </div>
              )}
              {onPathwayPage && pathway.closed_at && (
                <div>
                  <dt className="text-muted-foreground">{t("patientPathway.end")}</dt>
                  <dd className="font-semibold">{formatDate(pathway.closed_at)}</dd>
                </div>
              )}
            </dl>
          )}
          {!onPathwayPage && (
            <Link
              href={paths.patient.pathway}
              className="mt-1 inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary underline-offset-4 hover:underline"
            >
              {t("patientHome.viewPathway")} <ArrowRight size={18} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      <div className="mx-auto w-full max-w-60 text-primary max-md:order-first md:max-w-none">
        <JourneyPicture steps={steps.map((step) => step.state)} />
      </div>
    </section>
  );
}
