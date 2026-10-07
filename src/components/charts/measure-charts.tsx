"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowDownRight, ArrowUpRight, Minus, Table2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MeasureType } from "@/generated/prisma/enums";
import { formatDateTime, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  MEASURE_META,
  MEASURE_TYPES,
  formatMeasureValue,
  type MeasurePoint,
} from "@/modules/clinical/measures";
import { CHART_CHROME, ChartTooltipCard } from "./chart-tooltip";

const SERIES_1 = "var(--chart-1)";
const SERIES_2 = "var(--chart-2)";
const monthTick = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Paris",
});

const axisNumber = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

type Row = { t: number; value: number; value2: number | null; id: string };

function Trend({ type, points }: { type: MeasureType; points: MeasurePoint[] }) {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points.at(-1)!;
  const diff = last.value - first.value;
  const meta = MEASURE_META[type];
  const rounded = Math.round(diff * 10) / 10;
  const steady = Math.abs(rounded) < (meta.integer ? 1 : 0.5);
  // Only fatigue, pain and activity have a clinical "better" direction here.
  const judged = meta.lowerIsBetter !== undefined || type === "PHYSICAL_ACTIVITY";
  const better = meta.lowerIsBetter ? diff < 0 : diff > 0;
  const Icon = steady ? Minus : diff > 0 ? ArrowUpRight : ArrowDownRight;
  const label = steady ? "stable" : judged ? (better ? "en amélioration" : "à surveiller") : "";
  return (
    <p
      className={cn(
        "flex items-center gap-1 text-xs",
        !judged || steady ? "text-muted-foreground" : better ? "text-success" : "text-warning",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      <span>
        {steady
          ? ""
          : `${rounded > 0 ? "+" : ""}${new Intl.NumberFormat("fr-FR").format(rounded)} `}
        depuis le {formatShortDate(first.measuredAt)}
        {label ? ` · ${label}` : ""}
      </span>
    </p>
  );
}

function MeasureChart({ type, points }: { type: MeasureType; points: MeasurePoint[] }) {
  const meta = MEASURE_META[type];
  const rows: Row[] = points.map((p) => ({
    id: p.id,
    t: new Date(p.measuredAt).getTime(),
    value: p.value,
    value2: p.value2,
  }));
  const last = points.at(-1)!;
  const twoSeries = Boolean(meta.secondary);
  const domain: [number | string, number | string] =
    meta.unit === "/10" ? [0, 10] : ["auto", "auto"];

  return (
    <figure className="bg-card flex flex-col gap-2 rounded-xl border p-4">
      <figcaption className="space-y-0.5">
        <p className="text-muted-foreground text-sm">{meta.label}</p>
        <p className="text-2xl font-semibold">{formatMeasureValue(last)}</p>
        <Trend type={type} points={points} />
      </figcaption>
      {twoSeries ? (
        <ul className="text-muted-foreground flex gap-4 text-xs" aria-label="Légende">
          <li className="flex items-center gap-1.5">
            <span
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: SERIES_1 }}
              aria-hidden
            />
            {meta.primaryLabel}
          </li>
          <li className="flex items-center gap-1.5">
            <span
              className="h-0.5 w-3 rounded-full"
              style={{ backgroundColor: SERIES_2 }}
              aria-hidden
            />
            {meta.secondary!.label}
          </li>
        </ul>
      ) : null}
      {rows.length > 1 ? (
        <div className="h-36" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid {...CHART_CHROME.grid} />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(t: number) => monthTick.format(t)}
                tick={CHART_CHROME.axisTick}
                axisLine={CHART_CHROME.axisLine}
                tickLine={false}
                tickCount={4}
                minTickGap={24}
              />
              <YAxis
                domain={domain}
                tick={CHART_CHROME.axisTick}
                axisLine={false}
                tickLine={false}
                width={44}
                allowDecimals={!meta.integer}
                tickFormatter={(v: number) => axisNumber.format(v)}
              />
              <Tooltip
                cursor={CHART_CHROME.cursor}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload as Row;
                  return (
                    <ChartTooltipCard
                      title={formatDateTime(row.t)}
                      rows={[
                        {
                          key: "v1",
                          label: meta.primaryLabel ?? meta.label,
                          value: `${new Intl.NumberFormat("fr-FR").format(row.value)} ${meta.unit}`,
                          color: SERIES_1,
                        },
                        ...(twoSeries && row.value2 !== null
                          ? [
                              {
                                key: "v2",
                                label: meta.secondary!.label,
                                value: `${row.value2} ${meta.unit}`,
                                color: SERIES_2,
                              },
                            ]
                          : []),
                      ]}
                    />
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke={SERIES_1}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={{ r: 4, fill: SERIES_1, stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 5, fill: SERIES_1, stroke: "var(--card)", strokeWidth: 2 }}
                isAnimationActive={false}
              />
              {twoSeries ? (
                <Line
                  type="monotone"
                  dataKey="value2"
                  stroke={SERIES_2}
                  strokeWidth={2}
                  dot={{ r: 4, fill: SERIES_2, stroke: "var(--card)", strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: SERIES_2, stroke: "var(--card)", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-muted-foreground text-xs">Une seule mesure pour le moment.</p>
      )}
    </figure>
  );
}

/**
 * Follow-up measures as small multiples (one chart per measure, one axis each),
 * with a table view as the accessible twin of the charts.
 */
export function MeasureCharts({
  measures,
  emptyText = "Aucune mesure enregistrée pour le moment.",
}: {
  measures: MeasurePoint[];
  emptyText?: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const byType = useMemo(() => {
    const groups = new Map<MeasureType, MeasurePoint[]>();
    for (const type of MEASURE_TYPES) {
      const points = measures.filter((m) => m.type === type);
      if (points.length) groups.set(type, points);
    }
    return groups;
  }, [measures]);

  if (measures.length === 0) {
    return (
      <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
        {emptyText}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((v) => !v)}
          aria-pressed={showTable}
        >
          <Table2 aria-hidden />
          {showTable ? "Afficher les courbes" : "Afficher le tableau des valeurs"}
        </Button>
      </div>
      {showTable ? (
        <div className="bg-card overflow-x-auto rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Mesure</TableHead>
                <TableHead>Valeur</TableHead>
                <TableHead>Saisie par</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...measures].reverse().map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="tabular-nums">{formatDateTime(m.measuredAt)}</TableCell>
                  <TableCell>{MEASURE_META[m.type].label}</TableCell>
                  <TableCell className="font-medium tabular-nums">
                    {formatMeasureValue(m)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{m.authorName}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[...byType.entries()].map(([type, points]) => (
            <MeasureChart key={type} type={type} points={points} />
          ))}
        </div>
      )}
    </div>
  );
}
