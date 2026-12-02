"use client";

import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import { useMyPathways } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatDate } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { CarePlan } from "../../../components/patient/CarePlan";
import { MilestonesTable } from "../../../components/tables/MilestonesTable";

export function PatientPathwayPage() {
  const { t } = useTranslation();
  const pathways = useMyPathways();

  return (
    <div className="mx-auto max-w-3xl">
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
          <>
            {/* The pathway at a glance: who coordinates it and since when. */}
            <section className="mb-8 rounded-card bg-primary-soft p-5 md:p-6">
              <div className="flex flex-wrap gap-x-8 gap-y-4">
                <div>
                  <span className="mb-1 block text-sm text-muted-foreground">{t("patientPathway.coordinator")}</span>
                  <strong className="text-lg font-semibold text-foreground">{current.coordinator_name}</strong>
                </div>
                <div>
                  <span className="mb-1 block text-sm text-muted-foreground">{t("patientPathway.start")}</span>
                  <strong className="text-lg font-semibold text-foreground">{formatDate(current.opened_at)}</strong>
                </div>
                {current.closed_at && (
                  <div>
                    <span className="mb-1 block text-sm text-muted-foreground">{t("patientPathway.end")}</span>
                    <strong className="text-lg font-semibold text-foreground">{formatDate(current.closed_at)}</strong>
                  </div>
                )}
              </div>
            </section>

            {current.milestones.length === 0 ? (
              <p className="text-lg leading-relaxed">{t("patientPathway.noMilestones")}</p>
            ) : (
              <>
                {/* The self-assessment table: it carries its own frame. */}
                <section className="mb-8" aria-labelledby="scores-title">
                  <h2 id="scores-title" className="mb-4 text-lg font-semibold tracking-tight">
                    {t("patientPathway.scoresTitle")}
                  </h2>
                  <MilestonesTable milestones={current.milestones} />
                </section>

                {/* The reviews, in order, on a line. */}
                <section className="mb-8">
                  <h2 className="mb-4 text-lg font-semibold tracking-tight">{t("patientPathway.stepsTitle")}</h2>
                  <div className="relative mt-5 flex flex-col gap-6 before:absolute before:top-2.5 before:bottom-0 before:left-5 before:w-0.75 before:rounded-full before:bg-border">
                    {current.milestones.map((m) => (
                      <div key={m.kind} className="relative pl-15 max-sm:pl-10">
                        <span
                          aria-hidden="true"
                          className="absolute top-1.5 left-3.5 z-10 size-4 rounded-full border-4 border-card bg-primary ring-2 ring-primary"
                        />
                        <div className="flex flex-col gap-4 rounded-card border border-border bg-card p-5">
                          <h3 className="mb-4 flex flex-wrap items-baseline justify-between gap-2 text-xl font-medium text-foreground">
                            <span>{t(`labels.milestone.${m.kind}`)}</span>
                            <span className="text-sm font-bold text-primary">{formatDate(m.recorded_at)}</span>
                          </h3>

                          <div className="flex flex-col gap-4">
                            <CarePlan goals={m.goal_codes} disciplines={m.discipline_codes} />
                            {m.goals && (
                              <div>
                                <strong className="mb-1 block text-sm font-semibold text-primary">
                                  {t("patientPathway.goals")}
                                </strong>
                                <span className="text-foreground">{m.goals}</span>
                              </div>
                            )}
                            {m.plan && (
                              <div>
                                <strong className="mb-1 block text-sm font-semibold text-primary">
                                  {t("patientPathway.plan")}
                                </strong>
                                <span className="text-foreground">{m.plan}</span>
                              </div>
                            )}
                            {m.symptoms.length > 0 && (
                              <div>
                                <strong className="mb-1 block text-sm font-semibold text-primary">
                                  {t("patientPathway.symptoms")}
                                </strong>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {m.symptoms.map((s, idx) => (
                                    <Badge key={idx} variant="tag">
                                      {t("patientPathway.symptom", { name: s.name })}
                                      <strong className="text-foreground">{s.intensity}</strong>
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
