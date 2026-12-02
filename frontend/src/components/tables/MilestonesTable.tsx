import { useTranslation } from "react-i18next";

import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { Schemas } from "../../api/core/client";
import { DIMENSIONS } from "../../lib/labels";

type Milestone = Schemas["PatientMilestone"];

/** Each 0–4 score in its own colour, from the theme's palette, so the same score reads the same everywhere. */
const SCORE_COLOUR: Record<number, string> = {
  0: "text-foreground",
  1: "text-destructive",
  2: "text-warning",
  3: "text-success",
  4: "text-info",
};

/** The 0–4 self-assessment at each milestone, one column per milestone, so progress reads across. */
export function MilestonesTable({ milestones }: { milestones: Milestone[] }) {
  const { t } = useTranslation();
  return (
    <div className="max-w-2xl rounded-card border border-border bg-card">
      <Table className="tabular-nums">
        <TableCaption className="mt-0 caption-top px-5 py-4 text-left">{t("milestones.caption")}</TableCaption>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead
              scope="col"
              className="px-4 text-xs font-semibold tracking-wider text-muted-foreground uppercase"
            >
              {t("milestones.dimension")}
            </TableHead>
            {milestones.map((m) => (
              <TableHead
                key={m.kind}
                scope="col"
                className="px-4 text-right text-xs font-semibold tracking-wider text-muted-foreground uppercase"
              >
                {t(`labels.milestone.${m.kind}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {DIMENSIONS.map((key) => (
            <TableRow key={key}>
              <TableHead scope="row" className="px-4 font-semibold">
                {t(`labels.dimension.${key}`)}
              </TableHead>
              {milestones.map((m) => {
                const score = m[key];
                return (
                  <TableCell key={m.kind} className="px-4 py-3 text-right">
                    {score !== undefined && score !== null ? (
                      <span className={`text-2xl font-extrabold ${SCORE_COLOUR[score] ?? ""}`}>{score}</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
