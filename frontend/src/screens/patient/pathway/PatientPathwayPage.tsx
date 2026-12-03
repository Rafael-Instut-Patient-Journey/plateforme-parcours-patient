"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import type { Schemas } from "../../../api/core/client";
import { useMyPathways } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { PageHeader } from "../../../components/layout/PageHeader";
import { CarePlan } from "../../../components/patient/CarePlan";
import { MilestonesTable } from "../../../components/tables/MilestonesTable";
import { formatDate } from "../../../lib/format";
import { Journey } from "../journey/Journey";

type Milestone = Schemas["PatientMilestone"];

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-sm font-medium text-muted-foreground">{label}</h4>
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

/** One recorded assessment: what was agreed with the patient, in their words first. */
function MilestoneCard({ milestone }: { milestone: Milestone }) {
  const { t } = useTranslation();
  return (
    <article className="flex flex-col gap-5 rounded-card border border-border bg-card p-5 shadow-card md:p-7">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-xl font-semibold tracking-tight">{t(`labels.milestone.${milestone.kind}`)}</h3>
        <span className="text-sm text-muted-foreground">{formatDate(milestone.recorded_at)}</span>
      </header>
      {milestone.goals && <Detail label={t("patientPathway.goals")}>{milestone.goals}</Detail>}
      {milestone.plan && <Detail label={t("patientPathway.plan")}>{milestone.plan}</Detail>}
      <CarePlan goals={milestone.goal_codes} disciplines={milestone.discipline_codes} />
      {milestone.symptoms.length > 0 && (
        <Detail label={t("patientPathway.symptoms")}>
          <ul className="mt-1 flex flex-wrap gap-2">
            {milestone.symptoms.map((s, idx) => (
              <li key={idx}>
                <Badge variant="tag">
                  {t("patientPathway.symptom", { name: s.name })}
                  <strong className="text-foreground">{s.intensity}</strong>
                </Badge>
              </li>
            ))}
          </ul>
        </Detail>
      )}
    </article>
  );
}

export function PatientPathwayPage() {
  const { t } = useTranslation();
  const pathways = useMyPathways();

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t("patientPathway.title")} />

      <QueryState
        query={pathways}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("patientPathway.notStarted"),
          children: <p>{t("patientPathway.notStartedHint")}</p>,
        }}
      >
        {([current]) => (
          <div className="flex flex-col gap-10">
            <Journey pathway={current} onPathwayPage />

            {current.milestones.length === 0 ? (
              <p className="text-lg leading-relaxed">{t("patientPathway.noMilestones")}</p>
            ) : (
              <>
                {/* The assessments in order, on a line, as the patient lived them. */}
                <section aria-labelledby="steps-title">
                  <h2 id="steps-title" className="mb-5 text-xl font-semibold tracking-tight">
                    {t("patientPathway.stepsTitle")}
                  </h2>
                  <ol className="relative flex flex-col gap-6 before:absolute before:top-3 before:bottom-3 before:left-3 before:w-0.5 before:rounded-full before:bg-border-strong">
                    {current.milestones.map((m) => (
                      <li key={m.kind} className="relative pl-10 md:pl-12">
                        <span
                          aria-hidden="true"
                          className="absolute top-6 left-1 size-4 rounded-full border-4 border-background bg-primary ring-2 ring-primary md:top-8"
                        />
                        <MilestoneCard milestone={m} />
                      </li>
                    ))}
                  </ol>
                </section>

                {/* The self-assessment scores: there for reference, never the headline. */}
                <section aria-labelledby="scores-title">
                  <h2 id="scores-title" className="mb-5 text-xl font-semibold tracking-tight">
                    {t("patientPathway.scoresTitle")}
                  </h2>
                  <MilestonesTable milestones={current.milestones} />
                </section>
              </>
            )}
          </div>
        )}
      </QueryState>
    </div>
  );
}
