"use client";

import { ChevronRight, Clock } from "lucide-react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { cn } from "cn";
import { useLedPathways } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatDate } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { instituteToday } from "../../../lib/time";
import { paths } from "@/lib/paths";

// The list's columns on a wide screen; on a phone each pathway stacks.
const COLUMNS = "md:grid md:grid-cols-12 md:items-center md:gap-x-4";

export function LedPathwaysPage() {
  const { t } = useTranslation();
  const pathways = useLedPathways();
  const today = instituteToday();

  return (
    <div className="mx-auto max-w-6xl">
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
        {(list) => {
          // The next review due comes first; pathways with every review done go last.
          const sorted = [...list].sort((a, b) => (a.next_due_on ?? "9999").localeCompare(b.next_due_on ?? "9999"));
          return (
            <>
              <p className="mb-3 text-sm text-muted-foreground">{t("ledPathways.count", { count: list.length })}</p>
              <div className="overflow-hidden rounded-card border border-border bg-card">
                <div
                  className={cn(
                    COLUMNS,
                    "hidden border-b border-border px-5 py-2.5 text-xs font-medium text-muted-foreground",
                  )}
                  aria-hidden="true"
                >
                  <span className="col-span-5">{t("ledPathways.patient")}</span>
                  <span className="col-span-3">{t("ledPathways.nextMilestone")}</span>
                  <span className="col-span-3">{t("ledPathways.dueAround")}</span>
                </div>
                <ul className="divide-y divide-border">
                  {sorted.map((p) => {
                    const late = p.next_due_on !== null && p.next_due_on < today;
                    return (
                      <li
                        key={p.id}
                        className={cn(
                          COLUMNS,
                          "relative flex flex-col gap-1 px-4 py-3.5 max-md:pr-10 transition-colors focus-within:bg-accent hover:bg-accent md:px-5",
                        )}
                      >
                        <div className="flex min-w-0 flex-col gap-0.5 md:col-span-5">
                          <Link
                            className="font-medium text-foreground no-underline after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                            href={paths.pro.patient(p.patient_id)}
                          >
                            {p.patient_name}
                          </Link>
                          <span className="text-sm text-muted-foreground">
                            {t("ledPathways.openedOnDate", { date: formatDate(p.opened_at) })}
                          </span>
                        </div>
                        <p className="text-sm md:col-span-3">
                          {p.next_milestone ? (
                            t(`labels.milestone.${p.next_milestone}`)
                          ) : (
                            <span className="text-muted-foreground">{t("ledPathways.allDone")}</span>
                          )}
                        </p>
                        <p className="flex flex-wrap items-center gap-x-2 text-sm tabular-nums md:col-span-3">
                          {p.next_due_on && (
                            <>
                              <span className="text-muted-foreground md:sr-only">{t("ledPathways.dueAround")}</span>
                              <span>{formatDate(p.next_due_on)}</span>
                            </>
                          )}
                          {late && (
                            <span className="inline-flex items-center gap-1 text-warning">
                              <Clock size={14} strokeWidth={1.7} aria-hidden="true" />
                              {t("ledPathways.late")}
                            </span>
                          )}
                        </p>
                        <ChevronRight
                          size={16}
                          strokeWidth={1.7}
                          className="absolute top-1/2 right-4 -translate-y-1/2 text-muted-foreground md:static md:col-span-1 md:translate-y-0 md:justify-self-end"
                          aria-hidden="true"
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
