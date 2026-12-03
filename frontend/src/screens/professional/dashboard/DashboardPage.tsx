"use client";

import { Download, Lock, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";

import { useDashboard } from "../../../api/analytics";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatChange, formatDate, formatMonthShort, formatNumber, formatTime } from "../../../lib/format";
import { DIMENSIONS } from "../../../lib/labels";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv, type Cell } from "../../../lib/csv";

const SECTION_TITLE = "text-base font-semibold tracking-tight";
// The self-assessment scale: an average change can go from -4 to +4.
const SCALE = 4;

/**
 * A figure the API withheld because too few patients are behind it. Shown as a deliberate state
 * (a lock and the reason), never as a broken number; nothing about the value is guessed.
 */
function Suppressed({ minGroup, compact = false }: { minGroup: number; compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex gap-1.5 text-muted-foreground",
        compact ? "items-center text-sm" : "items-start text-base",
      )}
    >
      <Lock
        size={compact ? 14 : 16}
        strokeWidth={1.7}
        className={cn("shrink-0", !compact && "mt-1")}
        aria-hidden="true"
      />
      <span>
        <span className="font-medium text-foreground">{t("dashboard.hidden")}</span>
        {!compact && <span className="block text-xs">{t("dashboard.suppressedReason", { count: minGroup })}</span>}
        {compact && <span className="sr-only"> · {t("dashboard.suppressedReason", { count: minGroup })}</span>}
      </span>
    </span>
  );
}

/** One key figure: its name, the value (or the suppressed state) and a line of context. */
function Figure({
  label,
  value,
  unit,
  note,
  minGroup,
  className,
}: {
  className?: string;
  label: string;
  value: number | null;
  unit?: string;
  note?: string;
  minGroup: number;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 border-border px-5 py-5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex min-h-12 items-end">
        {value === null ? (
          <Suppressed minGroup={minGroup} />
        ) : (
          <span className="text-3xl leading-none font-semibold tracking-tight tabular-nums lg:text-4xl">
            {formatNumber(value)}
            {unit && <span className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>}
          </span>
        )}
      </dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

function Panel({
  title,
  caption,
  className,
  children,
}: {
  title: string;
  caption?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6", className)}
    >
      <header className="grid gap-1">
        <h2 className={SECTION_TITLE}>{title}</h2>
        {caption && <p className="text-sm text-muted-foreground">{caption}</p>}
      </header>
      {children}
    </section>
  );
}

/** A centred bar from -4 to +4: the direction and size of the average change, beside its number. */
function ChangeBar({ value }: { value: number }) {
  const width = `${(Math.min(SCALE, Math.abs(value)) / SCALE) * 50}%`;
  return (
    <span className="relative block h-2 w-full rounded-full bg-muted" aria-hidden="true">
      <span className="absolute inset-y-0 left-1/2 w-px bg-border-strong" />
      <span
        className={cn("absolute inset-y-0 rounded-full bg-primary", value >= 0 ? "left-1/2" : "right-1/2")}
        style={{ width }}
      />
    </span>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const dashboard = useDashboard();
  const hidden = t("dashboard.hidden");

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("dashboard.title")}>
        {dashboard.data && (
          <Button
            variant="secondary"
            onClick={() => {
              const data = dashboard.data;
              const rows: Cell[][] = [
                [t("dashboard.activePathways"), data.active_pathways],
                [t("dashboard.noShowRate"), data.attendance.no_show_rate ?? hidden],
                [t("dashboard.satisfaction"), data.satisfaction.average ?? hidden],
                [t("dashboard.sessionSatisfaction"), data.session_satisfaction.average ?? hidden],
                ...data.quality_of_life.map((m): Cell[] => [
                  `${t("dashboard.qualityOfLife")} · ${m.period}`,
                  m.average ?? hidden,
                ]),
              ];
              downloadCsv(
                `tableau-de-bord-${data.generated_at.slice(0, 10)}.csv`,
                [t("export.indicator"), t("export.value")],
                rows,
              );
            }}
          >
            <Download size={16} aria-hidden="true" /> {t("export.csv")}
          </Button>
        )}
      </PageHeader>
      <QueryState query={dashboard}>
        {(data) => {
          const minGroup = data.min_group_size;
          const months = data.quality_of_life.slice(-6);
          return (
            <div className="grid gap-6">
              <p className="flex gap-2 text-sm text-muted-foreground">
                <ShieldCheck size={16} strokeWidth={1.7} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {t("dashboard.privacy", { count: minGroup })}{" "}
                  <span className="block sm:inline">
                    {t("dashboard.generatedAt", {
                      date: formatDate(data.generated_at),
                      time: formatTime(data.generated_at),
                    })}
                  </span>
                </span>
              </p>
              <section aria-labelledby="key-figures-title">
                <h2 id="key-figures-title" className="sr-only">
                  {t("dashboard.keyFigures")}
                </h2>
                <dl className="grid grid-cols-2 overflow-hidden rounded-card border border-border bg-card lg:grid-cols-4">
                  <Figure
                    className="border-r border-b lg:border-b-0"
                    label={t("dashboard.activePathways")}
                    value={data.active_pathways}
                    minGroup={minGroup}
                  />
                  <Figure
                    className="border-b lg:border-r lg:border-b-0"
                    label={t("dashboard.noShowRate")}
                    value={data.attendance.no_show_rate}
                    unit="%"
                    note={
                      data.attendance.no_show === null
                        ? undefined
                        : t("dashboard.recentNoShows", { count: data.attendance.no_show })
                    }
                    minGroup={minGroup}
                  />
                  <Figure
                    className="border-r"
                    label={t("dashboard.satisfaction")}
                    value={data.satisfaction.average}
                    unit={t("dashboard.outOf100")}
                    note={t("dashboard.atPathwayEnd")}
                    minGroup={minGroup}
                  />
                  <Figure
                    label={t("dashboard.sessionSatisfaction")}
                    value={data.session_satisfaction.average}
                    unit={t("dashboard.outOf100")}
                    note={
                      data.session_satisfaction.ratings === null
                        ? undefined
                        : t("dashboard.sessionRatings", { count: data.session_satisfaction.ratings })
                    }
                    minGroup={minGroup}
                  />
                </dl>
              </section>
              <div className="grid gap-6 lg:grid-cols-12">
                <Panel
                  className="lg:col-span-8"
                  title={t("dashboard.qualityOfLife")}
                  caption={t("dashboard.qualityCaption")}
                >
                  {months.length > 0 ? (
                    <ol className="flex gap-3" aria-label={t("dashboard.qualityOfLife")}>
                      {months.map((month, index) => (
                        <li className="grid min-w-0 flex-1 gap-1.5 text-center" key={month.period}>
                          <div className="flex h-32 items-end justify-center border-b border-border">
                            {month.average !== null ? (
                              <span
                                className={cn(
                                  "block min-h-1 w-full max-w-10 rounded-t",
                                  index === months.length - 1 ? "bg-primary" : "bg-primary/30",
                                )}
                                style={{ height: `${Math.min(100, Math.max(0, month.average))}%` }}
                              />
                            ) : (
                              <Lock
                                size={14}
                                strokeWidth={1.7}
                                className="mb-2 text-muted-foreground"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {formatMonthShort(month.period)}
                          </span>
                          <span className="text-sm font-medium tabular-nums">
                            {month.average === null ? (
                              <span className="font-normal text-muted-foreground">{hidden}</span>
                            ) : (
                              formatNumber(month.average)
                            )}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t("dashboard.notAvailable")}</p>
                  )}
                </Panel>
                <Panel
                  className="lg:col-span-4"
                  title={t("dashboard.participation")}
                  caption={t("dashboard.respondents")}
                >
                  <div className="flex min-h-12 items-end">
                    {data.satisfaction.respondents === null ? (
                      <Suppressed minGroup={minGroup} />
                    ) : (
                      <span className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
                        {formatNumber(data.satisfaction.respondents)}
                      </span>
                    )}
                  </div>
                </Panel>
              </div>
              <Panel title={t("dashboard.selfAssessment")} caption={t("dashboard.assessmentScale")}>
                <table className="w-full text-sm tabular-nums">
                  <thead className="sr-only">
                    <tr>
                      <th scope="col">{t("dashboard.dimension")}</th>
                      <th scope="col">{t("dashboard.change")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {DIMENSIONS.map((key) => {
                      const value =
                        data.self_assessment.by_dimension.find((dimension) => dimension.dimension === key)
                          ?.average_change ?? null;
                      return (
                        <tr key={key}>
                          <th scope="row" className="py-3 pr-4 text-left font-medium">
                            {t(`labels.dimension.${key}`)}
                          </th>
                          <td className="hidden w-2/5 py-3 pr-6 sm:table-cell">
                            {value !== null && <ChangeBar value={value} />}
                          </td>
                          <td className="w-28 py-3 text-right">
                            {value === null ? <Suppressed minGroup={minGroup} compact /> : formatChange(value)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Panel>
            </div>
          );
        }}
      </QueryState>
    </div>
  );
}
