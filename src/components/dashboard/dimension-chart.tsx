"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_CHROME, ChartTooltipCard } from "@/components/charts/chart-tooltip";

export type DimensionBar = { label: string; value: number | null; n: number };

const SERIES = "var(--chart-1)";
const one = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Mean score (1–5) per experience dimension: one series, value at the bar end. */
export function DimensionChart({ data, threshold }: { data: DimensionBar[]; threshold: number }) {
  const rows = data.map((d) => ({ ...d, plotted: d.value ?? 0 }));
  return (
    <figure className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <figcaption className="text-sm font-medium">Satisfaction par dimension (sur 5)</figcaption>
      <div style={{ height: Math.max(160, rows.length * 40 + 30) }} aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
            barCategoryGap={8}
          >
            <CartesianGrid {...CHART_CHROME.grid} horizontal={false} vertical />
            <XAxis
              type="number"
              domain={[0, 5]}
              ticks={[0, 1, 2, 3, 4, 5]}
              tick={CHART_CHROME.axisTick}
              axisLine={CHART_CHROME.axisLine}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              tick={{ ...CHART_CHROME.axisTick, fill: "var(--foreground)" }}
              axisLine={false}
              tickLine={false}
              width={104}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              isAnimationActive={false}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const row = payload[0].payload as DimensionBar;
                return (
                  <ChartTooltipCard
                    title={row.label}
                    rows={[
                      {
                        key: "v",
                        label: row.value === null ? "effectif insuffisant" : "sur 5",
                        value: row.value === null ? "—" : one.format(row.value),
                        color: SERIES,
                      },
                      { key: "n", label: "réponses", value: String(row.n), color: "transparent" },
                    ]}
                  />
                );
              }}
            />
            <Bar
              dataKey="plotted"
              fill={SERIES}
              barSize={20}
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="value"
                position="right"
                formatter={(value: unknown) =>
                  typeof value === "number" ? one.format(value) : `n < ${threshold}`
                }
                style={{ fill: "var(--foreground)", fontSize: 12, fontWeight: 600 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
