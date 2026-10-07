import { Info } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PERIODS, type DashboardData } from "@/modules/dashboard/service";
import { CommentsList } from "./comments-list";
import { DashboardFilters } from "./dashboard-filters";
import { DimensionChart } from "./dimension-chart";
import { formatMonthKey, formatNps, formatScore } from "./format";
import { InstituteComparison } from "./institute-comparison";
import { KpiTiles } from "./kpi-tiles";
import { MonthlyChart } from "./monthly-chart";
import { NpsBreakdown } from "./nps-breakdown";

/** Patient-experience dashboard (aggregates only, PLAN.md §7 and §11). */
export function ExperienceDashboard({
  data,
  doctors,
}: {
  data: DashboardData;
  /** Doctor filter options (secretariat only). */
  doctors?: { id: string; name: string }[];
}) {
  const monthly = data.monthly.map((m) => ({
    label: formatMonthKey(m.month),
    satisfaction: m.satisfaction,
    nps: m.nps,
    n: m.responses,
  }));

  return (
    <div className="space-y-6">
      <DashboardFilters
        periods={Object.entries(PERIODS).map(([value, p]) => ({ value, label: p.label }))}
        doctors={doctors?.map((d) => ({ value: d.id, label: d.name }))}
      />

      <KpiTiles data={data} />

      <div className="grid gap-4 xl:grid-cols-2">
        <MonthlyChart
          title="Satisfaction moyenne par mois (sur 5)"
          kind="score"
          data={monthly.map((m) => ({ label: m.label, value: m.satisfaction.value, n: m.n }))}
        />
        <MonthlyChart
          title="NPS par mois"
          kind="nps"
          data={monthly.map((m) => ({ label: m.label, value: m.nps.value, n: m.n }))}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <DimensionChart
          threshold={data.threshold}
          data={data.dimensions.map((d) => ({ label: d.label, value: d.mean.value, n: d.mean.n }))}
        />
        <NpsBreakdown data={data} />
        <InstituteComparison data={data} />
      </div>

      <CommentsList data={data} />

      <details className="bg-card rounded-xl border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Données détaillées (tableau)
        </summary>
        <div className="mt-4 grid gap-6 lg:grid-cols-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mois</TableHead>
                <TableHead className="text-right">Réponses</TableHead>
                <TableHead className="text-right">Satisfaction</TableHead>
                <TableHead className="text-right">NPS</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthly.map((m) => (
                <TableRow key={m.label}>
                  <TableCell>{m.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{m.n}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {m.satisfaction.value === null ? "—" : formatScore(m.satisfaction.value)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {m.nps.value === null ? "—" : formatNps(m.nps.value)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Dimension</TableHead>
                <TableHead className="text-right">Réponses</TableHead>
                <TableHead className="text-right">Moyenne / 5</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.dimensions.map((d) => (
                <TableRow key={d.dimension}>
                  <TableCell>{d.label}</TableCell>
                  <TableCell className="text-right tabular-nums">{d.mean.n}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {d.mean.value === null ? "—" : formatScore(d.mean.value)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </details>

      <p className="text-muted-foreground flex gap-2 text-xs">
        <Info className="size-4 shrink-0" aria-hidden />
        <span>
          Indicateurs agrégés uniquement, aucun nom affiché. Un indicateur n&apos;est montré
          qu&apos;à partir de {data.threshold} réponses. Satisfaction : moyenne des réponses notées
          de 1 à 5. NPS : % de notes 9–10 moins % de notes 0–6. Taux de réponse : questionnaires
          complétés sur questionnaires envoyés dans la période. Attente : de l&apos;arrivée à
          l&apos;appel du patient. Une réponse est rattachée au médecin de la consultation
          concernée, à défaut au médecin référent.
        </span>
      </p>
    </div>
  );
}
