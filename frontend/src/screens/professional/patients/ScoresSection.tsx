import { useTranslation } from "react-i18next";

import { usePatientScores } from "../../../api/questionnaires";
import { QueryState } from "../../../components/feedback/QueryState";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableRow } from "@/components/ui/table";
import { formatChange, formatMonth, formatNumber } from "../../../lib/format";

// Three milestones per pathway; a fourth row keeps an earlier monthly answer in view.
const RESULTS_SHOWN = 4;

export function ScoresSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const scores = usePatientScores(patientId);

  return (
    <section
      className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="scores-title"
    >
      <h2 id="scores-title" className="text-lg font-semibold tracking-tight">
        {t("scores.title")}
      </h2>
      <QueryState query={scores} empty={{ isEmpty: (list) => list.length === 0, title: t("scores.empty") }}>
        {(list) => (
          <Table className="text-base tabular-nums">
            <TableCaption className="mt-0 caption-top pb-2 text-left">{t("scores.captionMilestones")}</TableCaption>
            <TableBody>
              {list
                .slice(-RESULTS_SHOWN)
                .reverse()
                .map((s) => (
                  <TableRow key={s.id}>
                    <TableHead scope="row" className="h-auto py-3 font-medium first-letter:uppercase">
                      {s.milestone ? t(`questionnaireMilestones.${s.milestone}`) : formatMonth(s.period)}
                    </TableHead>
                    <TableCell className="py-3 text-right font-semibold">{formatNumber(s.score)}</TableCell>
                    <TableCell className="py-3 text-right text-sm text-muted-foreground">
                      {s.change === null ? "" : formatChange(s.change)}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        )}
      </QueryState>
    </section>
  );
}
