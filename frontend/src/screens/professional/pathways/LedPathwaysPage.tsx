"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useLedPathways } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatDate } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { instituteToday } from "../../../lib/time";
import { paths } from "@/lib/paths";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const HEAD = "h-11 px-4 text-xs font-semibold text-muted-foreground";
const CELL = "px-4 py-3 whitespace-normal wrap-anywhere";

export function LedPathwaysPage() {
  const { t } = useTranslation();
  const pathways = useLedPathways();
  const today = instituteToday();

  return (
    <>
      <PageHeader title={t("ledPathways.title")} />
      <QueryState
        query={pathways}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("ledPathways.empty"),
          children: (
            <Link
              className="inline-flex min-h-11 items-center font-semibold underline decoration-primary underline-offset-4"
              href={paths.pro.patients}
            >
              {t("ledPathways.seeUnassigned")}
            </Link>
          ),
        }}
      >
        {(list) => (
          <div className="overflow-hidden rounded-card border border-border bg-card">
            <Table className="tabular-nums">
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead scope="col" className={HEAD}>
                    {t("ledPathways.patient")}
                  </TableHead>
                  <TableHead scope="col" className={HEAD}>
                    {t("ledPathways.openedOn")}
                  </TableHead>
                  <TableHead scope="col" className={HEAD}>
                    {t("ledPathways.nextMilestone")}
                  </TableHead>
                  <TableHead scope="col" className={HEAD}>
                    {t("ledPathways.dueAround")}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((p) => {
                  const late = p.next_due_on !== null && p.next_due_on < today;
                  return (
                    <TableRow key={p.id}>
                      <TableCell className={CELL}>
                        <Link
                          className="inline-flex min-h-11 items-center font-semibold underline decoration-primary underline-offset-4"
                          href={paths.pro.patient(p.patient_id)}
                        >
                          {p.patient_name}
                        </Link>
                      </TableCell>
                      <TableCell className={CELL}>{formatDate(p.opened_at)}</TableCell>
                      <TableCell className={CELL}>
                        {p.next_milestone ? t(`labels.milestone.${p.next_milestone}`) : t("ledPathways.allDone")}
                      </TableCell>
                      <TableCell className={CELL}>
                        {p.next_due_on ? formatDate(p.next_due_on) : "—"}{" "}
                        {late && <Badge variant="destructive">{t("ledPathways.late")}</Badge>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </QueryState>
    </>
  );
}

// React Router loads a lazy route's component from this export.
