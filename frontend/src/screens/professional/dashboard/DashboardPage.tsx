"use client";

import { Download, MessageSquare, Route, Star, TrendingDown, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useDashboard } from "../../../api/analytics";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatChange, formatMonthShort, formatNumber } from "../../../lib/format";
import { DIMENSIONS } from "../../../lib/labels";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv, type Cell } from "../../../lib/csv";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

const STAT_VALUE =
  "text-2xl leading-tight font-semibold tracking-tight tabular-nums wrap-anywhere md:text-3xl xl:text-4xl";
const PANEL = "flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6";
const PANEL_TITLE = "text-lg font-semibold tracking-tight";

function StatCard({
  title,
  value,
  suffix,
  subtitle,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  suffix?: string;
  subtitle?: string;
  icon: LucideIcon;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-card border border-border bg-card p-4" aria-label={title}>
      <h2 className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="shrink-0 text-primary" size={18} strokeWidth={1.7} aria-hidden="true" />
        {title}
      </h2>
      <p className={`mt-2 ${STAT_VALUE}`}>
        {value}
        {suffix && <small className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">{suffix}</small>}
      </p>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </section>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const dashboard = useDashboard();
  const hidden = t("dashboard.hidden");
  const shown = (value: number | null) => (value === null ? hidden : formatNumber(value));

  return (
    <>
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
        {(data) => (
          <div className="grid gap-5">
            <p className="text-sm text-muted-foreground">{t("dashboard.privacy", { count: data.min_group_size })}</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard title={t("dashboard.activePathways")} value={data.active_pathways} icon={Route} />
              <StatCard
                title={t("dashboard.noShowRate")}
                value={shown(data.attendance.no_show_rate)}
                suffix={data.attendance.no_show_rate === null ? undefined : "%"}
                subtitle={
                  data.attendance.no_show === null
                    ? t("dashboard.recentNoShowsFew")
                    : t("dashboard.recentNoShows", { count: data.attendance.no_show })
                }
                icon={TrendingDown}
              />
              <StatCard
                title={t("dashboard.satisfaction")}
                value={shown(data.satisfaction.average)}
                suffix={data.satisfaction.average === null ? undefined : t("dashboard.outOf100")}
                subtitle={t("dashboard.atPathwayEnd")}
                icon={Star}
              />
              <StatCard
                title={t("dashboard.sessionSatisfaction")}
                value={shown(data.session_satisfaction.average)}
                suffix={data.session_satisfaction.average === null ? undefined : t("dashboard.outOf100")}
                subtitle={
                  data.session_satisfaction.ratings === null
                    ? t("dashboard.sessionRatingsFew")
                    : t("dashboard.sessionRatings", { count: data.session_satisfaction.ratings })
                }
                icon={MessageSquare}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <section className={`${PANEL} md:col-span-2`} aria-labelledby="quality-title">
                <h2 id="quality-title" className={PANEL_TITLE}>
                  {t("dashboard.qualityOfLife")}
                </h2>
                <p className="text-sm text-muted-foreground">{t("dashboard.qualityCaption")}</p>
                {data.quality_of_life.length > 0 ? (
                  <div className="flex gap-3" role="group" aria-labelledby="quality-title">
                    {data.quality_of_life.slice(-6).map((month, index, months) => (
                      <div className="grid min-w-0 flex-1 gap-1 text-center" key={month.period}>
                        <div className="flex h-30 items-end justify-center border-b border-border">
                          {month.average !== null && (
                            <span
                              className={`block min-h-1 w-full max-w-8 rounded-t-sm ${index === months.length - 1 ? "bg-primary" : "bg-primary/25"}`}
                              style={{ height: `${Math.min(100, Math.max(0, month.average))}%` }}
                            />
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {formatMonthShort(month.period)}
                        </span>
                        <span className="text-xs font-medium tabular-nums">{shown(month.average)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("dashboard.notAvailable")}</p>
                )}
              </section>
              <section className={PANEL}>
                <h2 className={PANEL_TITLE}>{t("dashboard.participation")}</h2>
                <p className={STAT_VALUE}>{shown(data.satisfaction.respondents)}</p>
                <p className="text-sm text-muted-foreground">{t("dashboard.respondents")}</p>
              </section>
            </div>
            <section className={PANEL} aria-labelledby="change-title">
              <h2 id="change-title" className={PANEL_TITLE}>
                {t("dashboard.selfAssessment")}
              </h2>
              <p className="text-sm text-muted-foreground">{t("dashboard.assessmentScale")}</p>
              <div className="overflow-hidden rounded-card border border-border bg-card">
                <Table className="tabular-nums">
                  <TableBody>
                    {DIMENSIONS.map((key) => {
                      const value =
                        data.self_assessment.by_dimension.find((dimension) => dimension.dimension === key)
                          ?.average_change ?? null;
                      return (
                        <TableRow key={key}>
                          <th
                            scope="row"
                            className="w-2/3 bg-muted px-4 py-3 text-left text-sm font-semibold text-muted-foreground"
                          >
                            {t(`labels.dimension.${key}`)}
                          </th>
                          <TableCell className="px-4 py-3 text-right">
                            {value === null ? hidden : formatChange(value)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </section>
          </div>
        )}
      </QueryState>
    </>
  );
}
