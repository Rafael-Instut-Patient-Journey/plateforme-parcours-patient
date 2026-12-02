import { Download, MessageSquare, Route, Star, TrendingDown, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useDashboard } from "../../../api/analytics";
import { QueryState } from "../../../components/feedback/QueryState";
import { formatChange, formatMonthShort, formatNumber } from "../../../lib/format";
import { DIMENSIONS } from "../../../lib/labels";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { downloadCsv, type Cell } from "../../../lib/csv";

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
    <section className="rf-analytics-stat" aria-label={title}>
      <h2>
        <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
        {title}
      </h2>
      <p className="rf-analytics-stat__value">
        {value}
        {suffix && <small>{suffix}</small>}
      </p>
      {subtitle && <p className="rf-muted">{subtitle}</p>}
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
          <div className="rf-analytics">
            <p className="rf-muted rf-analytics__privacy">{t("dashboard.privacy", { count: data.min_group_size })}</p>
            <div className="rf-analytics__metrics">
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
            <div className="rf-analytics__detail">
              <section className="rf-panel rf-analytics__chart" aria-labelledby="quality-title">
                <h2 id="quality-title" className="rf-title">
                  {t("dashboard.qualityOfLife")}
                </h2>
                <p className="rf-muted">{t("dashboard.qualityCaption")}</p>
                {data.quality_of_life.length > 0 ? (
                  <div className="rf-trend" role="group" aria-labelledby="quality-title">
                    {data.quality_of_life.slice(-6).map((month) => (
                      <div className="rf-trend__column" key={month.period}>
                        <div className="rf-trend__track">
                          {month.average !== null && (
                            <span
                              className="rf-trend__bar"
                              style={{ height: `${Math.min(100, Math.max(0, month.average))}%` }}
                            />
                          )}
                        </div>
                        <span className="rf-trend__month">{formatMonthShort(month.period)}</span>
                        <span className="rf-trend__value">{shown(month.average)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rf-muted">{t("dashboard.notAvailable")}</p>
                )}
              </section>
              <section className="rf-panel rf-analytics__participation">
                <h2 className="rf-title">{t("dashboard.participation")}</h2>
                <p className="rf-analytics-stat__value">{shown(data.satisfaction.respondents)}</p>
                <p className="rf-muted">{t("dashboard.respondents")}</p>
              </section>
            </div>
            <section className="rf-panel" aria-labelledby="change-title">
              <h2 id="change-title" className="rf-title">
                {t("dashboard.selfAssessment")}
              </h2>
              <p className="rf-muted">{t("dashboard.assessmentScale")}</p>
              <div className="rf-table-wrap">
                <table className="rf-table">
                  <tbody>
                    {DIMENSIONS.map((key) => {
                      const value =
                        data.self_assessment.by_dimension.find((dimension) => dimension.dimension === key)
                          ?.average_change ?? null;
                      return (
                        <tr key={key}>
                          <th scope="row">{t(`labels.dimension.${key}`)}</th>
                          <td className="rf-num">{value === null ? hidden : formatChange(value)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </QueryState>
    </>
  );
}

export { DashboardPage as Component };
