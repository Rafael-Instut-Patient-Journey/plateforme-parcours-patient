import { Clock, Gauge, MailCheck, Smile, type LucideIcon } from "lucide-react";
import type { DashboardData } from "@/modules/dashboard/service";
import { formatNps, formatRate, formatScore, formatWait, insufficient } from "./format";

type Tile = {
  icon: LucideIcon;
  label: string;
  value: string | null;
  unit?: string;
  detail: string;
};

function KpiTile({ tile, threshold, n }: { tile: Tile; threshold: number; n: number }) {
  const Icon = tile.icon;
  return (
    <div className="bg-card flex flex-col gap-2 rounded-xl border p-4">
      <p className="text-muted-foreground flex items-center gap-2 text-sm">
        <Icon className="text-primary size-4" aria-hidden />
        {tile.label}
      </p>
      {tile.value === null ? (
        <>
          <p className="text-muted-foreground text-3xl font-semibold">—</p>
          <p className="text-muted-foreground text-xs">{insufficient({ n }, threshold)}</p>
        </>
      ) : (
        <>
          <p className="text-3xl font-semibold">
            {tile.value}
            {tile.unit ? (
              <span className="text-muted-foreground ml-1 text-base font-normal">{tile.unit}</span>
            ) : null}
          </p>
          <p className="text-muted-foreground text-xs">{tile.detail}</p>
        </>
      )}
    </div>
  );
}

export function KpiTiles({ data }: { data: DashboardData }) {
  const { kpis, threshold } = data;
  const tiles: (Tile & { n: number })[] = [
    {
      icon: Smile,
      label: "Satisfaction moyenne",
      value: kpis.satisfaction.value === null ? null : formatScore(kpis.satisfaction.value),
      unit: "/ 5",
      detail: `${kpis.satisfaction.n} réponses`,
      n: kpis.satisfaction.n,
    },
    {
      icon: Gauge,
      label: "NPS",
      value: kpis.nps.value === null ? null : formatNps(kpis.nps.value),
      detail: `${kpis.nps.n} notes de recommandation`,
      n: kpis.nps.n,
    },
    {
      icon: MailCheck,
      label: "Taux de réponse",
      value: kpis.responseRate.value === null ? null : formatRate(kpis.responseRate.value),
      detail: `${kpis.responseRate.completed} sur ${kpis.responseRate.n} questionnaires envoyés`,
      n: kpis.responseRate.n,
    },
    {
      icon: Clock,
      label: "Temps d'attente moyen",
      value: kpis.wait.value === null ? null : formatWait(kpis.wait.value),
      detail: `${kpis.wait.n} passages en salle d'attente`,
      n: kpis.wait.n,
    },
  ];
  return (
    <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {tiles.map((tile) => (
        <KpiTile key={tile.label} tile={tile} threshold={threshold} n={tile.n} />
      ))}
    </section>
  );
}
