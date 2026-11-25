"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_CHROME, ChartTooltipCard } from "@/components/charts/chart-tooltip";

export type MonthlyPoint = { label: string; value: number | null; n: number };

const SERIES = "var(--chart-1)";
const one = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const KINDS = {
  score: {
    domain: [1, 5] as [number, number],
    ticks: [1, 2, 3, 4, 5],
    format: (v: number) => one.format(v),
    zeroLine: false,
  },
  nps: {
    domain: [-100, 100] as [number, number],
    ticks: [-100, -50, 0, 50, 100],
    format: (v: number) => (v > 0 ? `+${v}` : String(v)),
    zeroLine: true,
  },
  rate: {
    domain: [0, 50] as [number, number],
    ticks: [0, 10, 20, 30, 40, 50],
    format: (v: number) => `${one.format(v)} %`,
    tickFormat: (v: number) => `${v} %`,
    zeroLine: false,
  },
};

/** One indicator per chart (never two y-scales): satisfaction or NPS over months. */
export function MonthlyChart({
  title,
  data,
  kind,
  countLabel = "réponses",
}: {
  title: string;
  data: MonthlyPoint[];
  kind: keyof typeof KINDS;
  /** What `n` counts, in the tooltip. */
  countLabel?: string;
}) {
  const { domain, ticks, format, zeroLine } = KINDS[kind];
  const settings = KINDS[kind];
  const tickFormat = "tickFormat" in settings ? settings.tickFormat : format;
  const hasGaps = data.some((d) => d.value === null);
  return (
    <figure className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 16, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid {...CHART_CHROME.grid} />
            <XAxis
              dataKey="label"
              tick={CHART_CHROME.axisTick}
              axisLine={CHART_CHROME.axisLine}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={domain}
              ticks={ticks}
              tick={CHART_CHROME.axisTick}
              tickFormatter={tickFormat}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            {zeroLine ? <ReferenceLine y={0} stroke="var(--chart-axis)" /> : null}
            <Tooltip
              cursor={CHART_CHROME.cursor}
              isAnimationActive={false}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const point = payload[0].payload as MonthlyPoint;
                return (
                  <ChartTooltipCard
                    title={point.label}
                    rows={[
                      {
                        key: "v",
                        label: point.value === null ? "effectif insuffisant" : title,
                        value: point.value === null ? "—" : format(point.value),
                        color: SERIES,
                      },
                      { key: "n", label: countLabel, value: String(point.n), color: "transparent" },
                    ]}
                  />
                );
              }}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke={SERIES}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              connectNulls={false}
              dot={{ r: 4, fill: SERIES, stroke: "var(--card)", strokeWidth: 2 }}
              activeDot={{ r: 5, fill: SERIES, stroke: "var(--card)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {hasGaps ? (
        <p className="text-muted-foreground text-xs">
          Les mois sans point ont un effectif insuffisant pour être affichés.
        </p>
      ) : null}
    </figure>
  );
}
