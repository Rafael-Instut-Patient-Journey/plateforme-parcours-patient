"use client";

import type { TFunction } from "i18next";
import { Lock } from "lucide-react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";

import type { PathwayIndicators } from "../../../api/analytics";
import { formatDate, formatMonthShort, formatNumber } from "../../../lib/format";
import type { Cell } from "../../../lib/csv";
import { Figure, Panel, SECTION_TITLE, Suppressed } from "./DashboardParts";

// The self-assessment scale, 0 to 4.
const ASSESSMENT_MAX = 4;
// The no-show bars share one scale: the highest rate shown, rounded up to the next 5 points,
// and never less than 10 so a quiet half-year doesn't look alarming.
const RATE_STEP = 5;
const RATE_FLOOR = 10;
// Keeps "11,7 %" on one line in narrow columns.
const NBSP = " ";

type Delay = PathwayIndicators["intake_to_review"];

/** Rows for the dashboard's CSV export, in the same words as the screen. */
export function pathwayCsvRows(indicators: PathwayIndicators, t: TFunction, hidden: string): Cell[][] {
  const p = "dashboard.pathways";
  return [
    [t(`${p}.closed`), indicators.pathways.closed],
    [t(`${p}.closedWithFinal`), indicators.pathways.closed_with_final_rate ?? hidden],
    [t(`${p}.intakeToReview`), indicators.intake_to_review.median_days ?? hidden],
    [t(`${p}.reviewToFinal`), indicators.review_to_final.median_days ?? hidden],
    [t(`${p}.atIntake`), indicators.quality_of_life.intake_average ?? hidden],
    [t(`${p}.atLatest`), indicators.quality_of_life.latest_average ?? hidden],
    [t(`${p}.improved`), indicators.quality_of_life.improved_rate ?? hidden],
    ...indicators.attendance_by_month.map((m): Cell[] => [
      `${t("dashboard.noShowRate")} · ${m.period}`,
      m.no_show_rate ?? hidden,
    ]),
    ...indicators.attendance_by_discipline.map((d): Cell[] => [
      `${t("dashboard.noShowRate")} · ${d.discipline ?? t(`${p}.noDiscipline`)}`,
      d.no_show_rate,
    ]),
  ];
}

/** The gap between two milestones: its median in days and how many patients it covers. */
function DelaySegment({ delay, minGroup }: { delay: Delay; minGroup: number }) {
  const { t } = useTranslation();
  return (
    <li className="flex min-w-0 flex-1 gap-4 ps-1.5 sm:flex-col sm:gap-3 sm:px-3 sm:pt-1.5 sm:ps-3">
      <span className="w-px shrink-0 self-stretch bg-border-strong sm:h-px sm:w-full sm:self-auto" aria-hidden="true" />
      <span className="grid gap-1 py-3 sm:py-0 sm:text-center">
        {delay.median_days === null ? (
          <span className="sm:justify-self-center sm:text-start">
            <Suppressed minGroup={minGroup} />
          </span>
        ) : (
          <>
            <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
              {formatNumber(delay.median_days)}
              <span className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">
                {t("dashboard.pathways.days")}
              </span>
            </span>
            {delay.patients !== null && (
              <span className="text-xs text-muted-foreground">
                {t("dashboard.pathways.patients", { count: delay.patients })}
              </span>
            )}
          </>
        )}
      </span>
    </li>
  );
}

function MilestoneStop({ label, last = false }: { label: string; last?: boolean }) {
  return (
    <li className="flex shrink-0 items-center gap-3 sm:w-28 sm:flex-col sm:gap-2 sm:text-center">
      <span
        className={cn("size-3 shrink-0 rounded-full border-2 border-primary", last ? "bg-primary" : "bg-card")}
        aria-hidden="true"
      />
      <span className="text-sm font-medium">{label}</span>
    </li>
  );
}

/** Intake, review and final review on one line, the median gap written on each stretch. */
function MilestoneTrack({ indicators, minGroup }: { indicators: PathwayIndicators; minGroup: number }) {
  const { t } = useTranslation();
  return (
    <ol
      className="flex flex-col sm:my-auto sm:flex-row sm:items-start"
      aria-label={t("dashboard.pathways.delaysTitle")}
    >
      <MilestoneStop label={t("labels.milestone.intake")} />
      <DelaySegment delay={indicators.intake_to_review} minGroup={minGroup} />
      <MilestoneStop label={t("labels.milestone.review")} />
      <DelaySegment delay={indicators.review_to_final} minGroup={minGroup} />
      <MilestoneStop label={t("labels.milestone.final")} last />
    </ol>
  );
}

/** Where the average sits at intake and at the latest milestone, on the 0–4 scale. */
function ScoreRange({ from, to }: { from: number; to: number }) {
  const percent = (value: number) => (Math.min(ASSESSMENT_MAX, Math.max(0, value)) / ASSESSMENT_MAX) * 100;
  const low = percent(Math.min(from, to));
  const high = percent(Math.max(from, to));
  return (
    <span className="relative block h-2 w-full rounded-full bg-muted" aria-hidden="true">
      <span
        className="absolute inset-y-0 rounded-full bg-primary/30"
        style={{ left: `${low}%`, width: `${high - low}%` }}
      />
      <span
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card"
        style={{ left: `${percent(from)}%` }}
      />
      <span
        className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
        style={{ left: `${percent(to)}%` }}
      />
    </span>
  );
}

function QualityOfLife({ indicators, minGroup }: { indicators: PathwayIndicators; minGroup: number }) {
  const { t } = useTranslation();
  const quality = indicators.quality_of_life;
  if (quality.intake_average === null || quality.latest_average === null) {
    return <Suppressed minGroup={minGroup} />;
  }
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-2 gap-4">
        {(
          [
            ["atIntake", quality.intake_average],
            ["atLatest", quality.latest_average],
          ] as const
        ).map(([key, value]) => (
          <div className="grid gap-1" key={key}>
            <dt className="text-sm text-muted-foreground">{t(`dashboard.pathways.${key}`)}</dt>
            <dd className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
              {formatNumber(value)}
              <span className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">
                {t("dashboard.pathways.outOf4")}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <ScoreRange from={quality.intake_average} to={quality.latest_average} />
      {quality.improved_rate !== null && (
        <p className="border-t border-border pt-4 text-sm">
          <span className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
            {formatNumber(quality.improved_rate)}
            <span className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">%</span>
          </span>{" "}
          <span className="text-muted-foreground">
            {t("dashboard.pathways.improved")}
            {quality.patients !== null && ` · ${t("dashboard.pathways.patients", { count: quality.patients })}`}
          </span>
        </p>
      )}
    </div>
  );
}

function MonthlyNoShows({ indicators }: { indicators: PathwayIndicators }) {
  const { t } = useTranslation();
  const months = indicators.attendance_by_month;
  const highest = Math.max(0, ...months.map((m) => m.no_show_rate ?? 0));
  const scale = Math.max(RATE_FLOOR, Math.ceil(highest / RATE_STEP) * RATE_STEP);
  return (
    <ol className="flex gap-2 sm:gap-3" aria-label={t("dashboard.pathways.monthlyTitle")}>
      {months.map((month, index) => (
        <li className="grid min-w-0 flex-1 content-start gap-1.5 text-center" key={month.period}>
          <div className="flex h-28 items-end justify-center border-b border-border">
            {month.no_show_rate !== null ? (
              <span
                className={cn(
                  "block min-h-1 w-full max-w-10 rounded-t",
                  index === months.length - 1 ? "bg-primary" : "bg-primary/30",
                )}
                style={{ height: `${(month.no_show_rate / scale) * 100}%` }}
              />
            ) : (
              <Lock size={14} strokeWidth={1.7} className="mb-2 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">{formatMonthShort(month.period)}</span>
          <span className="text-xs font-medium whitespace-nowrap tabular-nums sm:text-sm">
            {month.no_show_rate === null ? (
              <span className="font-normal text-muted-foreground">{t("dashboard.hidden")}</span>
            ) : (
              `${formatNumber(month.no_show_rate)}${NBSP}%`
            )}
          </span>
          {month.patients !== null && (
            <span className="text-xs text-muted-foreground tabular-nums">
              <span className="sr-only">{t("dashboard.pathways.patients", { count: month.patients })}</span>
              <span aria-hidden="true">n = {month.patients}</span>
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function DisciplineNoShows({ indicators, minGroup }: { indicators: PathwayIndicators; minGroup: number }) {
  const { t } = useTranslation();
  const rows = indicators.attendance_by_discipline;
  return (
    <div className="grid gap-3">
      {rows.length > 0 ? (
        <table className="w-full text-sm tabular-nums">
          <thead className="sr-only">
            <tr>
              <th scope="col">{t("dashboard.pathways.discipline")}</th>
              <th scope="col">{t("dashboard.noShowRate")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={row.discipline ?? ""}>
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  <span className="block font-medium">{row.discipline ?? t("dashboard.pathways.noDiscipline")}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t("dashboard.pathways.volume", {
                      appointments: t("dashboard.pathways.appointments", { count: row.appointments }),
                      patients: t("dashboard.pathways.patients", { count: row.patients }),
                    })}
                  </span>
                </th>
                <td className="py-3 text-right align-top font-medium whitespace-nowrap">
                  {formatNumber(row.no_show_rate)}
                  {NBSP}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-sm text-muted-foreground">{t("dashboard.notAvailable")}</p>
      )}
      {indicators.hidden_disciplines > 0 && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock size={12} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
          {t("dashboard.pathways.hiddenDisciplines", { count: indicators.hidden_disciplines, min: minGroup })}
        </p>
      )}
    </div>
  );
}

/**
 * How pathways move through their milestones and how often sessions are missed: the figures a
 * monthly review of the method can draw on. Each block names its period and its patients.
 */
export function PathwaySection({ indicators, minGroup }: { indicators: PathwayIndicators; minGroup: number }) {
  const { t } = useTranslation();
  const counts = indicators.pathways;
  const attendanceSince = formatDate(indicators.attendance_since);
  return (
    <section aria-labelledby="pathway-indicators-title" className="grid gap-4 border-t border-border pt-8">
      <header className="grid gap-1">
        <h2 id="pathway-indicators-title" className={cn(SECTION_TITLE, "text-lg")}>
          {t("dashboard.pathways.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {indicators.since
            ? t("dashboard.pathways.since", { date: formatDate(indicators.since) })
            : t("dashboard.pathways.sinceNone")}
        </p>
      </header>
      <dl className="grid grid-cols-2 overflow-hidden rounded-card border border-border bg-card lg:grid-cols-3">
        <Figure
          className="border-r border-b lg:border-b-0"
          label={t("dashboard.activePathways")}
          value={counts.open}
          minGroup={minGroup}
        />
        <Figure
          className="border-b lg:border-r lg:border-b-0"
          label={t("dashboard.pathways.closed")}
          value={counts.closed}
          minGroup={minGroup}
        />
        <Figure
          className="col-span-2 lg:col-span-1"
          label={t("dashboard.pathways.closedWithFinal")}
          value={counts.closed_with_final_rate}
          unit="%"
          note={
            counts.closed_patients === null
              ? undefined
              : t("dashboard.pathways.closedOver", { count: counts.closed_patients })
          }
          minGroup={minGroup}
        />
      </dl>
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel
          level={3}
          className="lg:col-span-7"
          title={t("dashboard.pathways.delaysTitle")}
          caption={t("dashboard.pathways.delaysCaption")}
        >
          <MilestoneTrack indicators={indicators} minGroup={minGroup} />
        </Panel>
        <Panel
          level={3}
          className="lg:col-span-5"
          title={t("dashboard.pathways.qualityTitle")}
          caption={t("dashboard.pathways.qualityCaption")}
        >
          <QualityOfLife indicators={indicators} minGroup={minGroup} />
        </Panel>
        <Panel
          level={3}
          className="lg:col-span-7"
          title={t("dashboard.pathways.monthlyTitle")}
          caption={t("dashboard.pathways.monthlyCaption", { date: attendanceSince })}
        >
          <MonthlyNoShows indicators={indicators} />
        </Panel>
        <Panel
          level={3}
          className="lg:col-span-5"
          title={t("dashboard.pathways.disciplineTitle")}
          caption={t("dashboard.pathways.disciplineCaption", { date: attendanceSince, count: minGroup })}
        >
          <DisciplineNoShows indicators={indicators} minGroup={minGroup} />
        </Panel>
      </div>
    </section>
  );
}
