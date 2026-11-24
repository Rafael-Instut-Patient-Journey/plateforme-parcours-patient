const W = 200;
const H = 44;
const PAD = 7;

/**
 * Static sparkline of a 0-100 score over the pathway reviews (stat tile
 * convention: trend in the de-emphasis ink, latest point in the accent).
 * Fixed 0-100 scale so that two tiles read on the same footing.
 */
export function ScoreSparkline({
  points,
  label,
}: {
  points: { at: Date; value: number }[];
  label: string;
}) {
  if (points.length < 2) return null;
  const t0 = points[0].at.getTime();
  const t1 = points.at(-1)!.at.getTime();
  const x = (t: number) => (t1 === t0 ? W / 2 : PAD + ((t - t0) / (t1 - t0)) * (W - 2 * PAD));
  const y = (v: number) => H - PAD - (v / 100) * (H - 2 * PAD);
  const coords = points.map((p) => [x(p.at.getTime()), y(p.value)] as const);
  const [lastX, lastY] = coords.at(-1)!;
  const summary = `${label} : ${points.map((p) => p.value).join(", puis ")} sur 100`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
      <title>{summary}</title>
      <line
        x1={PAD}
        x2={W - PAD}
        y1={y(50)}
        y2={y(50)}
        stroke="var(--chart-grid)"
        strokeDasharray="3 3"
      />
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
