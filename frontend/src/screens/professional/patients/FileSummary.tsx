import { useTranslation } from "react-i18next";

import { usePatientPathways, type Pathway } from "../../../api/pathways";
import type { Schemas } from "../../../api/core/client";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ActionSection } from "../../../components/layout/ActionSection";
import { ResizableSplit } from "../../../components/layout/ResizableSplit";
import { CareTeamSection } from "../../../components/patient/CareTeamSection";
import { formatDate } from "../../../lib/format";
import { DIMENSIONS } from "../../../lib/labels";
import { ClinicalProfileSection } from "./ClinicalProfileSection";
import { FileDetails } from "./FileDetails";
import { NeedForm } from "./NeedForm";
import { ScoresSection } from "./ScoresSection";

type Patient = Schemas["PatientDetail"];

const PANEL = "rounded-card border border-border bg-card p-5 shadow-card md:p-6";
/** The self-assessment's highest answer. */
const MAX_SCORE = 4;

/** What a practitioner reads before a session: the clinical picture, how the patient feels, and who is around them. */
export function FileSummary({ patient, onSeePathway }: { patient: Patient; onSeePathway: () => void }) {
  const { t } = useTranslation();
  const pathways = usePatientPathways(patient.id);
  const open = pathways.data?.find((p) => p.status === "open");

  return (
    <ResizableSplit id="patient-file" sidePosition="right" defaultSide={32} gutter="mx-3" className="items-start">
      <div className="flex min-w-0 flex-col gap-5">
        <ClinicalProfileSection patientId={patient.id} />
        <section className={`flex min-w-0 flex-col gap-4 ${PANEL}`} aria-labelledby="self-title">
          <QueryState query={pathways}>
            {(list) => <SelfAssessment pathway={list[0]} onSeePathway={onSeePathway} />}
          </QueryState>
        </section>
        {open && (
          <ActionSection
            id="need-title"
            className={PANEL}
            title={t("need.title")}
            summary={<p className="text-sm text-muted-foreground">{t("need.hint")}</p>}
            action={t("need.open", { name: open.coordinator_name })}
            form={() => <NeedForm pathwayId={open.id} coordinatorName={open.coordinator_name} />}
          />
        )}
      </div>
      <aside className="flex min-w-0 flex-col gap-5">
        <CareTeamSection patientId={patient.id} />
        <FileDetails patient={patient} />
        <ScoresSection patientId={patient.id} />
      </aside>
    </ResizableSplit>
  );
}

/** The latest review's five answers. One neutral colour: a score is not a clinical reading. */
function SelfAssessment({ pathway, onSeePathway }: { pathway: Pathway | undefined; onSeePathway: () => void }) {
  const { t } = useTranslation();
  const latest = pathway?.milestones.at(-1);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="self-title" className="text-lg font-semibold tracking-tight">
            {t("patientFile.selfAssessment")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {latest
              ? t("patientFile.selfAssessmentOf", {
                  milestone: t(`labels.milestone.${latest.kind}`),
                  date: formatDate(latest.recorded_at),
                })
              : t("patientFile.noSelfAssessment")}
          </p>
        </div>
        {pathway && (
          <Button variant="quiet" className="-mr-3 text-primary max-sm:-ml-4" onClick={onSeePathway}>
            {t("patientFile.seePathway")}
          </Button>
        )}
      </div>
      {latest && (
        <dl className="flex flex-col divide-y divide-border">
          {DIMENSIONS.map((key) => {
            const score = latest[key];
            return (
              <div key={key} className="grid min-h-11 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2ch] items-center gap-4">
                <dt className="text-sm font-medium">{t(`labels.dimension.${key}`)}</dt>
                <dd className="order-last text-right font-semibold tabular-nums">{score ?? "—"}</dd>
                <dd className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${((score ?? 0) / MAX_SCORE) * 100}%` }}
                  />
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </>
  );
}
