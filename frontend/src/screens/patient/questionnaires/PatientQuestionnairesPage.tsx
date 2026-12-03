"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "cn";

import {
  useDueQuestionnaires,
  useMyMilestones,
  useMyScores,
  type MilestoneQuestionnaire,
} from "../../../api/questionnaires";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatChange, formatMonth, formatNumber } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatMilestoneDay, nextMilestone } from "./milestones";
import { QuestionnaireForm } from "./QuestionnaireForm";

const STATUS_VARIANT: Record<MilestoneQuestionnaire["status"], "success" | "info" | "neutral"> = {
  answered: "success",
  due: "info",
  upcoming: "neutral",
  missed: "neutral",
};

/** The pathway's three questionnaires as stops on a line: when each comes and where it stands. */
function MilestoneSchedule({ milestones }: { milestones: MilestoneQuestionnaire[] }) {
  const { t } = useTranslation();
  return (
    <section className="mb-8 lg:ml-auto lg:w-2/3 lg:pl-2.5" aria-labelledby="schedule-title">
      <h2 id="schedule-title" className="text-lg font-semibold tracking-tight">
        {t("patientQuestionnaires.scheduleTitle")}
      </h2>
      <p className="mt-1 mb-4 text-muted-foreground">{t("patientQuestionnaires.scheduleHint")}</p>
      <ol className="grid gap-3 md:grid-cols-3">
        {milestones.map((m) => (
          <li
            key={m.milestone}
            className={cn(
              "flex items-center justify-between gap-3 rounded-card border bg-card p-4 md:flex-col md:items-start md:gap-2",
              m.status === "due" ? "border-primary" : "border-border",
            )}
            aria-current={m.status === "due" ? "step" : undefined}
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-semibold">{t(`questionnaireMilestones.${m.milestone}`)}</span>
              <span className="text-sm text-muted-foreground">
                {t("patientQuestionnaires.around", { date: formatMilestoneDay(m.planned_on) })}
              </span>
            </div>
            <Badge variant={STATUS_VARIANT[m.status]}>{t(`questionnaireMilestones.status.${m.status}`)}</Badge>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PatientQuestionnairesPage() {
  const { t } = useTranslation();
  const due = useDueQuestionnaires();
  const scores = useMyScores();
  const milestones = useMyMilestones();
  const next = nextMilestone(milestones.data);
  const [lastScore, setLastScore] = useState<number | null>(null);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("patientQuestionnaires.title")} />

      {lastScore !== null && (
        <div className="mb-6 max-w-3xl rounded-card bg-success-soft p-5 md:p-6">
          <p className="font-semibold text-foreground" role="status">
            {t("patientQuestionnaires.thanks", { score: formatNumber(lastScore) })}
          </p>
        </div>
      )}

      <section className="mb-8" aria-labelledby="due-title">
        <QueryState
          query={due}
          empty={{
            isEmpty: (list) => list.length === 0,
            title: t("patientQuestionnaires.empty"),
            children: (
              <p>
                {next
                  ? t(`questionnaireMilestones.next.${next.milestone}`, { date: formatMilestoneDay(next.planned_on) })
                  : t("patientQuestionnaires.emptyHint")}
              </p>
            ),
          }}
        >
          {([next]) => (
            <QuestionnaireForm
              key={next.instrument}
              questionnaire={next}
              onSubmitted={setLastScore}
              headingId="due-title"
            />
          )}
        </QueryState>
      </section>

      {/* A schedule that fails to load shouldn't hide the questionnaire or the results. */}
      {milestones.data && milestones.data.length > 0 && <MilestoneSchedule milestones={milestones.data} />}

      <section className="mb-8 lg:mt-12 lg:ml-auto lg:w-2/3 lg:pl-2.5" aria-labelledby="results-title">
        <h2 id="results-title" className="mb-4 text-lg font-semibold tracking-tight">
          {t("patientQuestionnaires.resultsTitle")}
        </h2>
        <QueryState
          query={scores}
          empty={{ isEmpty: (list) => list.length === 0, title: t("patientQuestionnaires.noResults") }}
        >
          {(list) => (
            <div className="overflow-hidden rounded-card border border-border bg-card">
              <Table className="tabular-nums">
                <TableCaption className="mt-0 caption-top border-b border-border p-4 text-left">
                  {t("patientQuestionnaires.caption")}
                </TableCaption>
                <TableHeader className="bg-muted">
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="pl-5 text-muted-foreground">
                      {t("patientQuestionnaires.milestone")}
                    </TableHead>
                    <TableHead scope="col" className="px-4 text-right text-muted-foreground">
                      {t("patientQuestionnaires.score")}
                    </TableHead>
                    <TableHead scope="col" className="pr-5 text-right text-muted-foreground">
                      {t("patientQuestionnaires.change")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...list].reverse().map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="py-3 pl-5 first-letter:uppercase">
                        {s.milestone ? t(`questionnaireMilestones.${s.milestone}`) : formatMonth(s.period)}
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right">{formatNumber(s.score)}</TableCell>
                      <TableCell className="py-3 pr-5 text-right">
                        {s.change === null ? "—" : formatChange(s.change)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </QueryState>
      </section>
    </div>
  );
}
