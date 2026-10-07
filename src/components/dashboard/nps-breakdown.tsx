import type { DashboardData } from "@/modules/dashboard/service";
import { formatNps, insufficient } from "./format";

const SEGMENTS = [
  { key: "detractors", label: "Détracteurs (0–6)", color: "var(--diverging-negative)" },
  { key: "passives", label: "Neutres (7–8)", color: "var(--diverging-neutral)" },
  { key: "promoters", label: "Promoteurs (9–10)", color: "var(--diverging-positive)" },
] as const;

/** NPS composition: one stacked bar, diverging colours, every segment labelled in the legend. */
export function NpsBreakdown({ data }: { data: DashboardData }) {
  const { nps } = data.kpis;
  const total = nps.n;
  return (
    <figure className="bg-card flex flex-col gap-4 rounded-xl border p-4">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">Recommandation (NPS)</span>
        <span className="text-2xl font-semibold">
          {nps.value === null ? "—" : formatNps(nps.value)}
        </span>
      </figcaption>
      {nps.value === null ? (
        <p className="text-muted-foreground text-sm">{insufficient(nps, data.threshold)}</p>
      ) : (
        <>
          <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {SEGMENTS.map((segment) =>
              nps[segment.key] > 0 ? (
                <span
                  key={segment.key}
                  style={{
                    width: `${(nps[segment.key] / total) * 100}%`,
                    backgroundColor: segment.color,
                  }}
                />
              ) : null,
            )}
          </div>
          <ul className="grid gap-1.5 text-sm">
            {SEGMENTS.map((segment) => (
              <li key={segment.key} className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: segment.color }}
                  aria-hidden
                />
                <span className="flex-1">{segment.label}</span>
                <span className="font-semibold tabular-nums">
                  {Math.round((nps[segment.key] / total) * 100)} %
                </span>
                <span className="text-muted-foreground w-10 text-right text-xs tabular-nums">
                  {nps[segment.key]}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground text-xs">
            NPS = % de promoteurs − % de détracteurs, sur {total} notes.
          </p>
        </>
      )}
    </figure>
  );
}
