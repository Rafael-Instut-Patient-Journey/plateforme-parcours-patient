import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";

import { usePermissions } from "../../../api/identity_access";
import { useClosePathway, useOpenPathway, usePatientPathways, type Pathway } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { formatDate } from "../../../lib/format";
import { CarePlan } from "../../../components/patient/CarePlan";
import { MilestonesTable } from "../../../components/tables/MilestonesTable";
import { MilestoneForm } from "./MilestoneForm";
import { NeedForm } from "./NeedForm";

const MILESTONE_ORDER = ["intake", "review", "final"] as const;

/** A label beside its value, in a fixed-width column so the values line up; stacked on phones. */
function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-5">
      <dt className="text-sm font-medium text-muted-foreground sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 font-semibold break-words text-foreground">{children}</dd>
    </div>
  );
}

export function PathwaySection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const pathways = usePatientPathways(patientId);
  const canLead = usePermissions().leadPathways;
  const open = useOpenPathway();

  return (
    <section className="mb-8" aria-labelledby="pathway-title">
      <h2 id="pathway-title" className="mb-4 text-lg font-semibold tracking-tight">
        {t("pathway.title")}
      </h2>
      <QueryState query={pathways}>
        {(list) => {
          const current = list[0];
          if (!current || current.status === "closed") {
            return (
              <div className="flex flex-col gap-5">
                <p>
                  {current
                    ? t("pathway.lastClosed", { date: formatDate(current.closed_at ?? "") })
                    : t("pathway.noneOpen")}
                </p>
                {canLead && (
                  <div>
                    <Button onClick={() => open.mutate(patientId)} pending={open.isPending}>
                      {t("pathway.open")}
                    </Button>
                  </div>
                )}
                {current && <PathwayDetails pathway={current} />}
              </div>
            );
          }
          return (
            <div className="flex flex-col gap-5">
              <PathwayDetails pathway={current} />
              {canLead && <CoordinatorActions pathway={current} />}
              <div className="max-w-2xl">
                <NeedForm pathwayId={current.id} coordinatorName={current.coordinator_name} />
              </div>
            </div>
          );
        }}
      </QueryState>
    </section>
  );
}

function PathwayDetails({ pathway }: { pathway: Pathway }) {
  const { t } = useTranslation();
  return (
    <>
      <p>
        <Trans
          i18nKey="pathway.coordination"
          values={{ name: pathway.coordinator_name, date: formatDate(pathway.opened_at) }}
          components={{ strong: <strong /> }}
        />
        {pathway.closed_at ? t("pathway.closedOn", { date: formatDate(pathway.closed_at) }) : ""}
      </p>
      {pathway.milestones.length > 0 && <MilestonesTable milestones={pathway.milestones} />}
      {pathway.milestones.map((m) => (
        <details
          key={m.kind}
          className="group rounded-card border border-border bg-card transition-colors open:border-border-strong"
        >
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 font-semibold [&::-webkit-details-marker]:hidden">
            {t(`labels.milestone.${m.kind}`)} · {formatDate(m.recorded_at)}
            <ChevronDown
              className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="px-5 pb-5 leading-relaxed text-muted-foreground">
            <CarePlan goals={m.goal_codes} disciplines={m.discipline_codes} />
          </div>
          <dl className="grid gap-2 px-5 pb-5 leading-relaxed">
            {m.symptoms.length > 0 && (
              <>
                <Item label={t("pathway.symptoms")}>
                  {m.symptoms.map((s) => `${s.name} (${s.intensity})`).join(", ")}
                </Item>
              </>
            )}
            {m.goals && (
              <>
                <Item label={t("pathway.goals")}>{m.goals}</Item>
              </>
            )}
            {m.plan && (
              <>
                <Item label={t("pathway.plan")}>{m.plan}</Item>
              </>
            )}
            {m.note && (
              <>
                <Item label={t("pathway.note")}>{m.note}</Item>
              </>
            )}
          </dl>
        </details>
      ))}
    </>
  );
}

function CoordinatorActions({ pathway }: { pathway: Pathway }) {
  const { t } = useTranslation();
  const close = useClosePathway();
  const [recording, setRecording] = useState(false);
  const recorded = new Set(pathway.milestones.map((m) => m.kind));
  const next = MILESTONE_ORDER.find((kind) => !recorded.has(kind));

  return (
    <div className="flex flex-col gap-5">
      {next && !recording && (
        <div>
          <Button onClick={() => setRecording(true)}>{t(`pathway.record.${next}`)}</Button>
        </div>
      )}
      {next && recording && (
        <div className="flex max-w-2xl min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6">
          <h3 className="text-lg font-semibold tracking-tight">{t(`labels.milestone.${next}`)}</h3>
          <MilestoneForm pathwayId={pathway.id} kind={next} onDone={() => setRecording(false)} />
          <div>
            <Button variant="secondary" onClick={() => setRecording(false)}>
              {t("pathway.closeWithoutSaving")}
            </Button>
          </div>
        </div>
      )}
      <div>
        <ConfirmButton
          question={t("pathway.closeQuestion")}
          confirmLabel={t("pathway.close")}
          onConfirm={() => close.mutate(pathway.id)}
          pending={close.isPending}
        >
          {t("pathway.close")}
        </ConfirmButton>
      </div>
    </div>
  );
}
