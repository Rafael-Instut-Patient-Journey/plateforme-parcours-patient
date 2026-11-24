import type { Dimension, Institute } from "@/generated/prisma/enums";
import { INSTITUTES } from "@/lib/labels";
import type { WaitFact } from "@/modules/appointments/queries";
import type { AssignmentFact, ResponseFact } from "@/modules/questionnaires/queries";
import { DIMENSIONS, DIMENSION_LABELS } from "@/modules/questionnaires/labels";

/**
 * Pure aggregation functions of the patient-experience dashboard.
 *
 * Definitions (shown on the dashboard, tested against an independent SQL computation):
 * - satisfaction: mean of every 1–5 answer of the responses in scope;
 * - NPS: % of 9–10 answers minus % of 0–6 answers to "recommendation" questions;
 * - response rate: completed / sent, over questionnaires sent during the period;
 * - waiting time: mean of (called − arrived), for visits of the period.
 * Any aggregate built on fewer than MIN_SAMPLE observations is withheld (null).
 */
export const MIN_SAMPLE = 5;

export type Stat = { value: number | null; n: number };

export type DashboardFilters = { institute?: Institute; doctorId?: string };

const round = (value: number, digits: number) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

function withheld(value: number | null, n: number, threshold: number, digits: number): Stat {
  return { value: n >= threshold && value !== null ? round(value, digits) : null, n };
}

export function filterFacts<T extends { institute: Institute; doctorId: string | null }>(
  facts: T[],
  filters: DashboardFilters,
): T[] {
  return facts.filter(
    (f) =>
      (!filters.institute || f.institute === filters.institute) &&
      (!filters.doctorId || f.doctorId === filters.doctorId),
  );
}

// ─── Satisfaction & NPS ─────────────────────────────────────────────────────

function likertValues(responses: ResponseFact[], dimension?: Dimension): number[] {
  return responses.flatMap((r) =>
    r.answers
      .filter(
        (a) =>
          a.type === "LIKERT_5" &&
          a.valueNumber !== null &&
          (dimension === undefined || a.dimension === dimension),
      )
      .map((a) => a.valueNumber!),
  );
}

/** Responses that contain at least one answer of the measured kind. */
function respondents(
  responses: ResponseFact[],
  type: "LIKERT_5" | "NPS_0_10",
  dimension?: Dimension,
) {
  return responses.filter((r) =>
    r.answers.some(
      (a) =>
        a.type === type &&
        a.valueNumber !== null &&
        (dimension === undefined || a.dimension === dimension),
    ),
  ).length;
}

export function satisfaction(responses: ResponseFact[], threshold = MIN_SAMPLE): Stat {
  return withheld(mean(likertValues(responses)), respondents(responses, "LIKERT_5"), threshold, 2);
}

export type NpsStat = {
  value: number | null;
  n: number;
  promoters: number;
  passives: number;
  detractors: number;
};

export function nps(responses: ResponseFact[], threshold = MIN_SAMPLE): NpsStat {
  const scores = responses.flatMap((r) =>
    r.answers
      .filter((a) => a.type === "NPS_0_10" && a.valueNumber !== null)
      .map((a) => a.valueNumber!),
  );
  const promoters = scores.filter((s) => s >= 9).length;
  const detractors = scores.filter((s) => s <= 6).length;
  const passives = scores.length - promoters - detractors;
  const n = scores.length;
  const value = n ? ((promoters - detractors) / n) * 100 : null;
  return {
    value: n >= threshold && value !== null ? Math.round(value) : null,
    n,
    promoters,
    passives,
    detractors,
  };
}

// ─── Response rate & waiting time ───────────────────────────────────────────

export function responseRate(
  assignments: AssignmentFact[],
  threshold = MIN_SAMPLE,
): Stat & {
  completed: number;
} {
  const completed = assignments.filter((a) => a.completed).length;
  const n = assignments.length;
  return { ...withheld(n ? completed / n : null, n, threshold, 4), completed };
}

export function averageWait(waits: WaitFact[], threshold = MIN_SAMPLE): Stat {
  return withheld(mean(waits.map((w) => w.waitMinutes)), waits.length, threshold, 1);
}

// ─── Breakdowns ─────────────────────────────────────────────────────────────

const monthKeyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
});

/** "2026-05" in the institute's time zone. */
export function monthKey(date: Date): string {
  return monthKeyFormat.format(date).slice(0, 7);
}

/** Every month key between two dates, inclusive. */
export function monthRange(from: Date, to: Date): string[] {
  const keys: string[] = [];
  const [fy, fm] = monthKey(from).split("-").map(Number);
  const last = monthKey(to);
  for (let y = fy, m = fm; ; m++) {
    if (m > 12) {
      m = 1;
      y++;
    }
    const key = `${y}-${String(m).padStart(2, "0")}`;
    keys.push(key);
    if (key >= last) break;
  }
  return keys;
}

export type MonthPoint = { month: string; satisfaction: Stat; nps: NpsStat; responses: number };

export function monthlySeries(
  responses: ResponseFact[],
  months: string[],
  threshold = MIN_SAMPLE,
): MonthPoint[] {
  return months.map((month) => {
    const inMonth = responses.filter((r) => monthKey(r.submittedAt) === month);
    return {
      month,
      satisfaction: satisfaction(inMonth, threshold),
      nps: nps(inMonth, threshold),
      responses: inMonth.length,
    };
  });
}

export type DimensionPoint = { dimension: Dimension; label: string; mean: Stat };

/** Mean score per dimension, for the dimensions that have answers. */
export function dimensionBreakdown(
  responses: ResponseFact[],
  threshold = MIN_SAMPLE,
): DimensionPoint[] {
  return DIMENSIONS.map((dimension) => ({
    dimension,
    label: DIMENSION_LABELS[dimension],
    mean: withheld(
      mean(likertValues(responses, dimension)),
      respondents(responses, "LIKERT_5", dimension),
      threshold,
      2,
    ),
  })).filter((point) => point.mean.n > 0);
}

export type InstituteComparison = {
  institute: Institute;
  satisfaction: Stat;
  nps: NpsStat;
  responseRate: Stat;
  wait: Stat;
};

export function compareInstitutes(
  responses: ResponseFact[],
  assignments: AssignmentFact[],
  waits: WaitFact[],
  threshold = MIN_SAMPLE,
): InstituteComparison[] {
  return INSTITUTES.map((institute) => ({
    institute,
    satisfaction: satisfaction(filterFacts(responses, { institute }), threshold),
    nps: nps(filterFacts(responses, { institute }), threshold),
    responseRate: responseRate(filterFacts(assignments, { institute }), threshold),
    wait: averageWait(
      waits.filter((w) => w.institute === institute),
      threshold,
    ),
  }));
}

export type CommentItem = {
  id: string;
  text: string;
  submittedAt: Date;
  institute: Institute;
  questionnaireTitle: string;
};

/** Latest free-text comments (no patient identity), only if the scope is large enough. */
export function recentComments(
  responses: ResponseFact[],
  limit = 6,
  threshold = MIN_SAMPLE,
): CommentItem[] {
  if (responses.length < threshold) return [];
  return responses
    .flatMap((r) =>
      r.answers
        .filter((a) => a.type === "FREE_TEXT" && a.valueText?.trim())
        .map((a, index) => ({
          id: `${r.responseId}-${index}`,
          text: a.valueText!.trim(),
          submittedAt: r.submittedAt,
          institute: r.institute,
          questionnaireTitle: r.questionnaireTitle,
        })),
    )
    .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
    .slice(0, limit);
}
