import { formatMeasureValue, type MeasurePoint } from "@/modules/clinical/measures";
import { formatShortDate } from "@/lib/format";

const W = 200;
const H = 44;
const PAD_X = 6;
const PAD_Y = 7;

/**
 * Static sparkline for the printed report (stat tile convention): the trend
 * in the de-emphasis ink, the latest point in the accent with a surface ring.
 * One series, one axis; exact values live in the measure table.
 */
export function MeasureSparkline({ points, label }: { points: MeasurePoint[]; label: string }) {
  if (points.length < 2) return null;
  const times = points.map((p) => new Date(p.measuredAt).getTime());
  const values = points.map((p) => p.value);
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [v0, v1] = [Math.min(...values), Math.max(...values)];
  const x = (t: number) => (t1 === t0 ? W / 2 : PAD_X + ((t - t0) / (t1 - t0)) * (W - 2 * PAD_X));
  const y = (v: number) =>
    v1 === v0 ? H / 2 : H - PAD_Y - ((v - v0) / (v1 - v0)) * (H - 2 * PAD_Y);
  const coords = points.map((p, i) => [x(times[i]), y(p.value)] as const);
  const [lastX, lastY] = coords.at(-1)!;
  const first = points[0];
  const last = points.at(-1)!;
  const summary = `${label} : de ${formatMeasureValue(first)} le ${formatShortDate(first.measuredAt)} à ${formatMeasureValue(last)} le ${formatShortDate(last.measuredAt)}`;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={summary}
      className="h-auto w-full overflow-visible"
    >
      <title>{summary}</title>
      <polyline
        points={coords.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="var(--chart-muted-ink)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={lastX}
        cy={lastY}
        r={4}
        fill="var(--chart-1)"
        stroke="var(--card)"
        strokeWidth={2}
      />
    </svg>
  );
}
