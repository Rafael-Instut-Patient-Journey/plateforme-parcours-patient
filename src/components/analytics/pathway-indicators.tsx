import {
  CalendarX,
  ClipboardCheck,
  HeartPulse,
  Hourglass,
  Inbox,
  PhoneCall,
  Route,
  Target,
  ThumbsUp,
  Timer,
  type LucideIcon,
} from "lucide-react";
import { MonthlyChart } from "@/components/dashboard/monthly-chart";
import { formatMonthKey, formatRate } from "@/components/dashboard/format";
import type { Stat } from "@/modules/dashboard/aggregate";
import { MIN_SAMPLE } from "@/modules/dashboard/aggregate";
import { DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import type { PathwayIndicators as Data } from "@/modules/analytics/service";
import { PATHWAY_STATUS_LABELS, REFERRAL_CHANNEL_LABELS } from "@/modules/pathways/labels";
import { formatDayLong } from "@/lib/format";
import { BarList } from "./bar-list";

const one = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

type Tile = {
  icon: LucideIcon;
  label: string;
  value: string | null;
  unit?: string;
  detail: string;
  stat?: Stat;
};

function IndicatorTile({ tile }: { tile: Tile }) {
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
          <p className="text-muted-foreground text-xs">
            Effectif insuffisant ({tile.stat?.n ?? 0} &lt; {MIN_SAMPLE})
          </p>
        </>
      ) : (
        <>
          <p className="text-3xl font-semibold tabular-nums">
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

const rate = (s: Stat) => (s.value === null ? null : formatRate(s.value));
const daysValue = (s: Stat) => (s.value === null ? null : one.format(s.value));

/** The pathway indicators page (« pilotage »), for the coordination and the secretariat. */
export function PathwayIndicators({ data }: { data: Data }) {
  const { referrals, pathways, attendance, recalls } = data;
  const qol = pathways.qualityOfLife;
  const activity: Tile[] = [
    {
      icon: Inbox,
      label: "Demandes reçues",
      value: String(referrals.total),
      detail: `${referrals.pending} en attente de décision`,
    },
    {
      icon: ThumbsUp,
      label: "Taux d'acceptation",
      value: rate(referrals.acceptanceRate),
      detail: `sur ${referrals.acceptanceRate.n} décisions`,
      stat: referrals.acceptanceRate,
    },
    {
      icon: Timer,
      label: "Délai de décision",
      value: daysValue(referrals.decisionDays),
      unit: "jours",
      detail: `médiane, ${referrals.decisionDays.n} demandes`,
      stat: referrals.decisionDays,
    },
    {
      icon: Hourglass,
      label: "Délai d'entrée",
      value: daysValue(referrals.entryDays),
      unit: "jours",
      detail: `médiane de la demande à l'hôpital de jour, ${referrals.entryDays.n} patients`,
      stat: referrals.entryDays,
    },
    {
      icon: CalendarX,
      label: "Taux d'absence",
      value: rate(attendance.noShowRate),
      detail: `sur ${attendance.noShowRate.n} rendez-vous passés`,
      stat: attendance.noShowRate,
    },
    {
      icon: PhoneCall,
      label: "Patients à rappeler",
      value: String(recalls.open),
      detail:
        recalls.resolutionDays.value === null
          ? `${recalls.resolved} rappels clos sur la période`
          : `résolus en ${one.format(recalls.resolutionDays.value)} jours (médiane)`,
    },
  ];
  const outcomes: Tile[] = [
    {
      icon: ClipboardCheck,
      label: "Parcours menés à terme",
      value: rate(pathways.completionRate),
      detail: `des ${pathways.completionRate.n} parcours clos`,
      stat: pathways.completionRate,
    },
    {
      icon: Target,
      label: "Objectifs atteints",
      value: rate(pathways.objectives.rate),
      detail: `${pathways.objectives.achieved} sur ${pathways.objectives.total} objectifs fixés`,
      stat: pathways.objectives.rate,
    },
  ];
  if (qol) {
    outcomes.push(
      {
        icon: HeartPulse,
        label: "Qualité de vie (0-100)",
        value:
          qol.initial.value === null || qol.latest.value === null
            ? null
            : `${qol.initial.value} → ${qol.latest.value}`,
        detail: `moyenne au premier et au dernier bilan, ${qol.initial.n} parcours`,
        stat: qol.initial,
      },
      {
        icon: Route,
        label: "Qualité de vie améliorée",
        value: rate(qol.improved),
        detail: `des ${qol.improved.n} patients ayant au moins deux bilans`,
        stat: qol.improved,
      },
    );
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="activity-title" className="space-y-3">
        <h2 id="activity-title" className="font-semibold">
          Activité depuis le {formatDayLong(data.since)}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {activity.map((tile) => (
            <IndicatorTile key={tile.label} tile={tile} />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <MonthlyChart
            title="Taux d'absence par mois (%)"
            kind="rate"
            countLabel="rendez-vous"
            data={attendance.byMonth.map((m) => ({
              label: formatMonthKey(m.month),
              value: m.rate.value,
              n: m.rate.n,
            }))}
          />
          <BarList
            title="Demandes d'entrée par canal"
            items={referrals.byChannel.map((c) => ({
              key: c.channel,
              label: REFERRAL_CHANNEL_LABELS[c.channel],
              value: c.count,
            }))}
          />
        </div>
        <BarList
          title="Rendez-vous honorés par discipline"
          items={attendance.byDiscipline.map((d) => ({
            key: d.discipline ?? "COORDINATION",
            label: d.discipline ? DISCIPLINE_LABELS[d.discipline] : "Coordination",
            value: d.count,
          }))}
        />
      </section>

      <section aria-labelledby="outcomes-title" className="space-y-3">
        <h2 id="outcomes-title" className="font-semibold">
          Parcours
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {outcomes.map((tile) => (
            <IndicatorTile key={tile.label} tile={tile} />
          ))}
        </div>
        <BarList
          title="Parcours par statut"
          items={pathways.byStatus.map((s) => ({
            key: s.status,
            label: PATHWAY_STATUS_LABELS[s.status],
            value: s.count,
          }))}
        />
      </section>

      <p className="text-muted-foreground text-xs">
        Définitions : taux d&apos;acceptation = demandes acceptées / demandes décidées ; délais en
        médiane ; taux d&apos;absence = absences / (rendez-vous honorés + absences), annulations
        exclues ; parcours menés à terme = parcours terminés / parcours clos (terminés, interrompus,
        perdus de vue). Un indicateur calculé sur moins de {MIN_SAMPLE} observations n&apos;est pas
        affiché.
      </p>
    </div>
  );
}
