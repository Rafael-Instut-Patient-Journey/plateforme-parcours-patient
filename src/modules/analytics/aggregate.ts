import type {
  AppointmentStatus,
  Discipline,
  PathwayStatus,
  ReferralChannel,
  ReferralStatus,
} from "@/generated/prisma/enums";
import { MIN_SAMPLE, monthKey, type Stat } from "@/modules/dashboard/aggregate";

/**
 * Pure aggregation functions of the pathway indicators (« pilotage »).
 *
 * Definitions (shown on the page, tested):
 * - acceptance rate: accepted / decided, over requests registered in the period;
 * - decision delay: median days from the request to the decision;
 * - entry delay: median days from the request to the day hospital, for the
 *   day hospitals held in the period;
 * - completion rate: completed / closed pathways (completed, interrupted, lost);
 * - no-show rate: no-shows / (attended + no-shows), cancellations excluded;
 * - quality of life: mean 0-100 score at the first and at the latest review,
 *   for pathways with at least two scored reviews.
 * Rates, delays and means on fewer than MIN_SAMPLE observations are withheld.
 */
const DAY = 86_400_000;

const round = (value: number, digits = 1) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const mean = (values: readonly number[]) =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

function stat(value: number | null, n: number, digits = 1): Stat {
  return { value: n >= MIN_SAMPLE && value !== null ? round(value, digits) : null, n };
}

const days = (from: Date, to: Date) => (to.getTime() - from.getTime()) / DAY;

// ─── Demandes d'entrée ───────────────────────────────────────────────────────

export type ReferralFact = {
  channel: ReferralChannel;
  status: ReferralStatus;
  createdAt: Date;
  decidedAt: Date | null;
  /** Day hospital of the resulting pathway, when booked. */
  hdjAt: Date | null;
};

export const REFERRAL_CHANNELS: ReferralChannel[] = ["FONDATEUR", "MEDECIN_PARTENAIRE", "SITE_WEB"];

export function referralIndicators(facts: readonly ReferralFact[], since: Date, now: Date) {
  const period = facts.filter((f) => f.createdAt >= since);
  const decided = period.filter(
    (f) => (f.status === "ACCEPTEE" || f.status === "REFUSEE") && f.decidedAt,
  );
  const accepted = decided.filter((f) => f.status === "ACCEPTEE");
  // Entries of the period: day hospitals held since `since`, whenever the request came.
  const entered = facts.filter(
    (f) => f.status === "ACCEPTEE" && f.hdjAt && f.hdjAt >= since && f.hdjAt <= now,
  );
  return {
    total: period.length,
    byChannel: REFERRAL_CHANNELS.map((channel) => ({
      channel,
      count: period.filter((f) => f.channel === channel).length,
    })),
    pending: facts.filter((f) => f.status === "A_TRAITER" || f.status === "EN_COMMISSION").length,
    acceptanceRate: stat(
      decided.length ? accepted.length / decided.length : null,
      decided.length,
      3,
    ),
    decisionDays: stat(median(decided.map((f) => days(f.createdAt, f.decidedAt!))), decided.length),
    entryDays: stat(median(entered.map((f) => days(f.createdAt, f.hdjAt!))), entered.length),
  };
}

// ─── Parcours ────────────────────────────────────────────────────────────────

export type PathwayFact = {
  status: PathwayStatus;
  objectivesTotal: number;
  objectivesAchieved: number;
  qualityOfLife: { first: number | null; last: number | null };
};

export const PATHWAY_STATUSES: PathwayStatus[] = [
  "HDJ_A_PLANIFIER",
  "EN_COURS",
  "TERMINE",
  "INTERROMPU",
  "PERDU_DE_VUE",
];

export function pathwayIndicators(facts: readonly PathwayFact[]) {
  const closed = facts.filter((f) => ["TERMINE", "INTERROMPU", "PERDU_DE_VUE"].includes(f.status));
  const completed = closed.filter((f) => f.status === "TERMINE").length;
  const objectivesTotal = facts.reduce((sum, f) => sum + f.objectivesTotal, 0);
  const objectivesAchieved = facts.reduce((sum, f) => sum + f.objectivesAchieved, 0);
  const pairs = facts.flatMap((f) =>
    f.qualityOfLife.first !== null && f.qualityOfLife.last !== null
      ? [{ first: f.qualityOfLife.first, last: f.qualityOfLife.last }]
      : [],
  );
  return {
    byStatus: PATHWAY_STATUSES.map((status) => ({
      status,
      count: facts.filter((f) => f.status === status).length,
    })),
    completionRate: stat(closed.length ? completed / closed.length : null, closed.length, 3),
    objectives: {
      achieved: objectivesAchieved,
      total: objectivesTotal,
      rate: stat(objectivesTotal ? objectivesAchieved / objectivesTotal : null, objectivesTotal, 3),
    },
    qualityOfLife: {
      initial: stat(mean(pairs.map((p) => p.first)), pairs.length, 0),
      latest: stat(mean(pairs.map((p) => p.last)), pairs.length, 0),
      improved: stat(
        pairs.length ? pairs.filter((p) => p.last > p.first).length / pairs.length : null,
        pairs.length,
        3,
      ),
    },
  };
}

// ─── Assiduité et activité ───────────────────────────────────────────────────

export type VisitFact = {
  startsAt: Date;
  status: AppointmentStatus;
  /** Discipline of the practitioner (null for a coordinator). */
  discipline: Discipline | null;
};

const held = (f: VisitFact) => f.status === "DONE" || f.status === "NO_SHOW";

/** No-show rate per month (cancellations and future visits excluded). */
export function noShowByMonth(facts: readonly VisitFact[], months: readonly string[], now: Date) {
  return months.map((month) => {
    const inMonth = facts.filter(
      (f) => f.startsAt < now && held(f) && monthKey(f.startsAt) === month,
    );
    const noShows = inMonth.filter((f) => f.status === "NO_SHOW").length;
    return {
      month,
      rate: stat(inMonth.length ? (noShows / inMonth.length) * 100 : null, inMonth.length, 1),
    };
  });
}

export function noShowRate(facts: readonly VisitFact[], since: Date, now: Date): Stat {
  const inPeriod = facts.filter((f) => f.startsAt >= since && f.startsAt < now && held(f));
  const noShows = inPeriod.filter((f) => f.status === "NO_SHOW").length;
  return stat(inPeriod.length ? noShows / inPeriod.length : null, inPeriod.length, 3);
}

/** Attended visits per discipline over the period, most active first. */
export function activityByDiscipline(facts: readonly VisitFact[], since: Date, now: Date) {
  const counts = new Map<Discipline | null, number>();
  for (const f of facts) {
    if (f.status !== "DONE" || f.startsAt < since || f.startsAt >= now) continue;
    counts.set(f.discipline, (counts.get(f.discipline) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([discipline, count]) => ({ discipline, count }))
    .sort((a, b) => b.count - a.count || String(a.discipline).localeCompare(String(b.discipline)));
}

// ─── Rappels ─────────────────────────────────────────────────────────────────

export type RecallFact = { createdAt: Date; resolvedAt: Date | null };

export function recallIndicators(facts: readonly RecallFact[], since: Date) {
  const resolved = facts.filter((f) => f.resolvedAt && f.resolvedAt >= since);
  return {
    open: facts.filter((f) => !f.resolvedAt).length,
    resolved: resolved.length,
    resolutionDays: stat(
      median(resolved.map((f) => days(f.createdAt, f.resolvedAt!))),
      resolved.length,
    ),
  };
}
