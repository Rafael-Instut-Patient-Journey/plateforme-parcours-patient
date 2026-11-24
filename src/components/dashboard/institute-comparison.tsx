import { INSTITUTE_LABELS } from "@/lib/labels";
import type { DashboardData } from "@/modules/dashboard/service";
import { formatNps, formatRate, formatScore, formatWait } from "./format";

// The three validated categorical slots, in fixed order (tokens.css).
const COLORS = {
  RAFAEL: "var(--chart-1)",
  HARTMANN: "var(--chart-2)",
  SHAPTAL: "var(--chart-3)",
} as const;

type Metric = {
  label: string;
  /** Bar length as a 0–1 share of the metric's own scale. */
  share: (value: number) => number;
  format: (value: number) => string;
  pick: (row: DashboardData["institutes"][number]) => { value: number | null; n: number };
  hint: string;
};

const METRICS: Metric[] = [
  {
    label: "Satisfaction moyenne",
    share: (v) => v / 5,
    format: (v) => `${formatScore(v)} / 5`,
    pick: (r) => r.satisfaction,
    hint: "plus haut = mieux",
  },
  {
    label: "NPS",
    share: (v) => (v + 100) / 200,
    format: formatNps,
    pick: (r) => r.nps,
    hint: "de −100 à +100",
  },
  {
    label: "Taux de réponse",
    share: (v) => v,
    format: formatRate,
    pick: (r) => r.responseRate,
    hint: "plus haut = mieux",
  },
  {
    label: "Temps d'attente moyen",
    share: (v) => Math.min(v / 60, 1),
    format: formatWait,
    pick: (r) => r.wait,
    hint: "plus court = mieux (échelle 0–60 min)",
  },
];

/**
 * Rafaël, Hartmann and Shaptal, one row per indicator, each on its own scale
 * (never a shared axis for different units). Values are always labelled.
 */
export function InstituteComparison({ data }: { data: DashboardData }) {
  return (
    <figure className="bg-card flex flex-col gap-4 rounded-xl border p-4">
      <figcaption className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-medium">Comparaison des instituts</span>
        <span className="text-muted-foreground flex gap-4 text-xs" aria-hidden>
          {data.institutes.map((row) => (
            <span key={row.institute} className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-sm"
                style={{ backgroundColor: COLORS[row.institute] }}
              />
              {INSTITUTE_LABELS[row.institute]}
            </span>
          ))}
        </span>
      </figcaption>
      <dl className="space-y-4">
        {METRICS.map((metric) => (
          <div key={metric.label} className="space-y-1.5">
            <dt className="flex items-baseline justify-between gap-2 text-sm">
              <span>{metric.label}</span>
              <span className="text-muted-foreground text-xs">{metric.hint}</span>
            </dt>
            {data.institutes.map((row) => {
              const stat = metric.pick(row);
              return (
                <dd key={row.institute} className="flex items-center gap-3">
                  <span className="text-muted-foreground w-20 shrink-0 text-xs">
                    {INSTITUTE_LABELS[row.institute].replace("Institut ", "")}
                  </span>
                  <span className="bg-muted relative h-2.5 flex-1 overflow-hidden rounded-full">
                    {stat.value !== null ? (
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{
                          width: `${Math.max(2, metric.share(stat.value) * 100)}%`,
                          backgroundColor: COLORS[row.institute],
                        }}
                      />
                    ) : null}
                  </span>
                  <span className="w-20 shrink-0 text-right text-sm font-semibold tabular-nums">
                    {stat.value === null ? (
                      <span className="text-muted-foreground text-xs font-normal">
                        n &lt; {data.threshold}
                      </span>
                    ) : (
                      metric.format(stat.value)
                    )}
                  </span>
                </dd>
              );
            })}
          </div>
        ))}
      </dl>
    </figure>
  );
}
