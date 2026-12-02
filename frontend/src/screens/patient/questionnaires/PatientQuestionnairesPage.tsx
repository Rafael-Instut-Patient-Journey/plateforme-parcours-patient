"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useDueQuestionnaires, useMyScores } from "../../../api/questionnaires";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatChange, formatMonth, formatNumber } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { QuestionnaireForm } from "./QuestionnaireForm";

export function PatientQuestionnairesPage() {
  const { t } = useTranslation();
  const due = useDueQuestionnaires();
  const scores = useMyScores();
  const [lastScore, setLastScore] = useState<number | null>(null);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("patientQuestionnaires.title")} />

      {lastScore !== null && (
        <div className="mb-6 rounded-card bg-success-soft p-5 md:p-6">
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
            children: <p>{t("patientQuestionnaires.emptyHint")}</p>,
          }}
        >
          {([next]) => (
            <div className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-8">
              <h2 id="due-title" className="text-2xl font-semibold tracking-tight">
                {next.title}
              </h2>
              <QuestionnaireForm key={next.instrument} questionnaire={next} onSubmitted={setLastScore} />
            </div>
          )}
        </QueryState>
      </section>

      <section className="mb-8" aria-labelledby="results-title">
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
                      {t("patientQuestionnaires.month")}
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
                    <TableRow key={s.period}>
                      <TableCell className="py-3 pl-5 first-letter:uppercase">{formatMonth(s.period)}</TableCell>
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
