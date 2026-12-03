"use client";

import type { TFunction } from "i18next";
import { Lock } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import { formatChange, formatDate, formatMonth, formatNumber } from "../../../lib/format";
import { DIMENSIONS } from "../../../lib/labels";

type Unit = "count" | "percent" | "outOf100" | "outOf4" | "change" | "days";

/** One indicator: what it measures, its value (null when withheld), over which period, on what base. */
type Row = { key: string; label: string; value: number | null; unit: Unit; period: string; base?: string };

type Dashboard = Schemas["Dashboard"];

type Group = { key: string; title: string; rows: Row[]; note?: string };

const NBSP = " ";
const CELL = "px-4 py-3 align-top whitespace-normal max-md:p-0";
const HEAD = "h-10 px-4 text-xs font-medium text-muted-foreground";

/** "Juillet 2026": a period that starts a cell. */
function month(period: string) {
  const text = formatMonth(period);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function formatValue(value: number, unit: Unit, t: TFunction) {
  switch (unit) {
    case "percent":
      return `${formatNumber(value)}${NBSP}%`;
    case "outOf100":
      return `${formatNumber(value)}${NBSP}/${NBSP}100`;
    case "outOf4":
      return `${formatNumber(value)}${NBSP}/${NBSP}4`;
    case "change":
      return formatChange(value);
    case "days":
      return `${formatNumber(value)}${NBSP}${t("dashboard.pathways.days")}`;
    default:
      return formatNumber(value);
  }
}

/** The dashboard's figures as rows, grouped by subject, each figure once. */
export function indicatorGroups(data: Dashboard, t: TFunction): Group[] {
  const p = "dashboard.pathways";
  const a = "dashboard.admin";
  const ind = data.pathway_indicators;
  const patients = (count: number | null) => (count === null ? undefined : t(`${p}.patients`, { count }));
  const pathwaysSince = ind.since ? t(`${a}.since`, { date: formatDate(ind.since) }) : t(`${a}.noPeriod`);
  const attendanceSince = t(`${a}.since`, { date: formatDate(ind.attendance_since) });
  const attendance = data.attendance;
  const seen = attendance.done === null || attendance.no_show === null ? null : attendance.done + attendance.no_show;

  return [
    {
      key: "pathways",
      title: t(`${a}.groups.pathways`),
      rows: [
        {
          key: "active",
          label: t("dashboard.activePathways"),
          value: data.active_pathways,
          unit: "count",
          period: t(`${a}.on`, { date: formatDate(data.generated_at) }),
        },
        { key: "closed", label: t(`${p}.closed`), value: ind.pathways.closed, unit: "count", period: pathwaysSince },
        {
          key: "closedWithFinal",
          label: t(`${p}.closedWithFinal`),
          value: ind.pathways.closed_with_final_rate,
          unit: "percent",
          period: pathwaysSince,
          base: patients(ind.pathways.closed_patients),
        },
        {
          key: "intakeToReview",
          label: t(`${a}.intakeToReview`),
          value: ind.intake_to_review.median_days,
          unit: "days",
          period: pathwaysSince,
          base: patients(ind.intake_to_review.patients),
        },
        {
          key: "reviewToFinal",
          label: t(`${a}.reviewToFinal`),
          value: ind.review_to_final.median_days,
          unit: "days",
          period: pathwaysSince,
          base: patients(ind.review_to_final.patients),
        },
      ],
    },
    {
      key: "attendance",
      title: t(`${a}.groups.attendance`),
      rows: [
        {
          key: "noShow",
          label: t("dashboard.noShowRate"),
          value: attendance.no_show_rate,
          unit: "percent",
          period: t(`${a}.since`, { date: formatDate(attendance.since) }),
          base:
            seen === null
              ? undefined
              : t(`${a}.noShowsOf`, {
                  count: attendance.no_show ?? 0,
                  appointments: t(`${p}.appointments`, { count: seen }),
                }),
        },
        ...ind.attendance_by_month.map((m): Row => ({
          key: `month-${m.period}`,
          label: t(`${a}.noShowMonth`),
          value: m.no_show_rate,
          unit: "percent",
          period: month(m.period),
          base:
            m.appointments === null || m.patients === null
              ? undefined
              : t(`${p}.volume`, {
                  appointments: t(`${p}.appointments`, { count: m.appointments }),
                  patients: t(`${p}.patients`, { count: m.patients }),
                }),
        })),
        ...ind.attendance_by_discipline.map((d): Row => ({
          key: `discipline-${d.discipline ?? ""}`,
          label: t(`${a}.noShowDiscipline`, { discipline: d.discipline ?? t(`${p}.noDiscipline`) }),
          value: d.no_show_rate,
          unit: "percent",
          period: attendanceSince,
          base: t(`${p}.volume`, {
            appointments: t(`${p}.appointments`, { count: d.appointments }),
            patients: t(`${p}.patients`, { count: d.patients }),
          }),
        })),
      ],
      note:
        ind.hidden_disciplines > 0
          ? t(`${p}.hiddenDisciplines`, { count: ind.hidden_disciplines, min: data.min_group_size })
          : undefined,
    },
    {
      key: "satisfaction",
      title: t(`${a}.groups.satisfaction`),
      rows: [
        {
          key: "satisfaction",
          label: t(`${a}.satisfactionEnd`),
          value: data.satisfaction.average,
          unit: "outOf100",
          period: t("dashboard.atPathwayEnd"),
          base:
            data.satisfaction.respondents === null
              ? undefined
              : t(`${a}.respondents`, { count: data.satisfaction.respondents }),
        },
        {
          key: "sessionSatisfaction",
          label: t("dashboard.sessionSatisfaction"),
          value: data.session_satisfaction.average,
          unit: "outOf100",
          period: t(`${a}.afterSessions`),
          base:
            data.session_satisfaction.ratings === null
              ? undefined
              : [
                  t("dashboard.sessionRatings", { count: data.session_satisfaction.ratings }),
                  patients(data.session_satisfaction.patients),
                ]
                  .filter(Boolean)
                  .join(", "),
        },
        ...data.quality_of_life.map((m): Row => ({
          key: `quality-${m.period}`,
          label: t(`${a}.qualityOfLife`),
          value: m.average,
          unit: "outOf100",
          period: month(m.period),
        })),
      ],
    },
    {
      key: "assessment",
      title: t(`${a}.groups.assessment`),
      rows: [
        {
          key: "atIntake",
          label: t(`${a}.atIntake`),
          value: ind.quality_of_life.intake_average,
          unit: "outOf4",
          period: pathwaysSince,
          base: patients(ind.quality_of_life.patients),
        },
        {
          key: "atLatest",
          label: t(`${a}.atLatest`),
          value: ind.quality_of_life.latest_average,
          unit: "outOf4",
          period: pathwaysSince,
          base: patients(ind.quality_of_life.patients),
        },
        {
          key: "improved",
          label: t(`${a}.improved`),
          value: ind.quality_of_life.improved_rate,
          unit: "percent",
          period: pathwaysSince,
          base: patients(ind.quality_of_life.patients),
        },
        ...DIMENSIONS.map((key): Row => ({
          key: `dimension-${key}`,
          label: t(`${a}.dimensionChange`, { dimension: t(`labels.dimension.${key}`) }),
          value: data.self_assessment.by_dimension.find((d) => d.dimension === key)?.average_change ?? null,
          unit: "change",
          period: t(`${a}.intakeToFinal`),
          base:
            data.self_assessment.pathways === null
              ? undefined
              : t(`${a}.pathwaysBase`, { count: data.self_assessment.pathways }),
        })),
      ],
    },
  ];
}

function ValueCell({ row }: { row: Row }) {
  const { t } = useTranslation();
  if (row.value === null) {
    return (
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Lock size={14} strokeWidth={1.7} aria-hidden="true" />
        {t("dashboard.hidden")}
      </span>
    );
  }
  return <span className="inline-flex font-semibold whitespace-nowrap">{formatValue(row.value, row.unit, t)}</span>;
}

function BaseText({ row, minGroup }: { row: Row; minGroup: number }) {
  const { t } = useTranslation();
  if (row.value === null) return <>{t("dashboard.suppressedReason", { count: minGroup })}</>;
  return <>{row.base ?? "—"}</>;
}

/**
 * The administration's dashboard: the same figures and the same suppression as the coordination
 * one, read as a register. Each indicator on one row with its period and the base behind it.
 */
export function AdminIndicators({ data }: { data: Dashboard }) {
  const { t } = useTranslation();
  const minGroup = data.min_group_size;
  const groups = indicatorGroups(data, t);
  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      <Table className="tabular-nums max-md:block">
        <TableHeader className="max-md:sr-only">
          <TableRow className="hover:bg-transparent">
            <TableHead scope="col" className={HEAD}>
              {t("dashboard.admin.indicator")}
            </TableHead>
            <TableHead scope="col" className={cn(HEAD, "text-right")}>
              {t("dashboard.admin.value")}
            </TableHead>
            <TableHead scope="col" className={HEAD}>
              {t("dashboard.admin.period")}
            </TableHead>
            <TableHead scope="col" className={HEAD}>
              {t("dashboard.admin.base")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="max-md:block">
          {groups.map((group) => (
            <Fragment key={group.key}>
              <TableRow className="bg-muted hover:bg-muted max-md:block">
                <th colSpan={4} scope="colgroup" className="px-4 py-2 text-left text-sm font-semibold max-md:block">
                  {group.title}
                </th>
              </TableRow>
              {group.rows.map((row) => (
                <TableRow
                  key={row.key}
                  data-masked={row.value === null || undefined}
                  className="max-md:flex max-md:flex-wrap max-md:items-baseline max-md:gap-x-4 max-md:gap-y-0.5 max-md:px-4 max-md:py-3"
                >
                  <TableHead
                    scope="row"
                    className={cn(CELL, "h-auto font-medium text-foreground max-md:block max-md:min-w-0 max-md:flex-1")}
                  >
                    {row.label}
                  </TableHead>
                  <TableCell className={cn(CELL, "text-right max-md:block")}>
                    <ValueCell row={row} />
                  </TableCell>
                  <TableCell
                    className={cn(CELL, "text-muted-foreground max-md:block max-md:basis-full max-md:text-sm")}
                  >
                    <span className="sr-only">{t("dashboard.admin.period")} · </span>
                    {row.period}
                  </TableCell>
                  <TableCell
                    className={cn(
                      CELL,
                      "text-muted-foreground max-md:block max-md:basis-full max-md:text-sm",
                      row.value !== null && !row.base && "max-md:hidden",
                    )}
                  >
                    <span className="sr-only">{t("dashboard.admin.base")} · </span>
                    <BaseText row={row} minGroup={minGroup} />
                  </TableCell>
                </TableRow>
              ))}
              {group.note && (
                <TableRow className="hover:bg-transparent max-md:block">
                  <td colSpan={4} className="px-4 py-3 text-sm text-muted-foreground max-md:block">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock size={12} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
                      {group.note}
                    </span>
                  </td>
                </TableRow>
              )}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
