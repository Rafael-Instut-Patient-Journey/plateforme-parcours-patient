"use client";

/**
 * Tooltip body shared by the Recharts charts: the value leads (strong ink),
 * the series name follows, keyed with a short line of the series color.
 */
export type TooltipRow = { key: string; label: string; value: string; color: string };

export function ChartTooltipCard({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="bg-popover text-popover-foreground min-w-36 rounded-lg border px-3 py-2 text-xs shadow-md">
      <p className="text-muted-foreground mb-1">{title}</p>
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-0.5 w-3 rounded-full"
              style={{ backgroundColor: row.color }}
            />
            <span className="text-foreground font-semibold">{row.value}</span>
            <span className="text-muted-foreground">{row.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Recharts-compatible chrome: hairline grid and recessive axes. */
export const CHART_CHROME = {
  grid: { stroke: "var(--chart-grid)", vertical: false },
  axisTick: { fill: "var(--chart-muted-ink)", fontSize: 11 },
  axisLine: { stroke: "var(--chart-axis)" },
  cursor: { stroke: "var(--chart-axis)", strokeWidth: 1 },
} as const;
