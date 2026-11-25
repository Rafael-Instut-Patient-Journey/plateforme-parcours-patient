import type { MeasureType } from "@/generated/prisma/enums";
import {
  MEASURE_META,
  ALL_MEASURE_TYPES,
  measureTrend,
  type MeasurePoint,
  type MeasureTrend,
} from "@/modules/clinical/measures";

/** Points drawn in a measure sparkline (stat tile convention). */
export const SPARKLINE_POINTS = 12;

export type MeasureSummary = {
  type: MeasureType;
  label: string;
  count: number;
  latest: MeasurePoint;
  /** Lowest and highest main value over the whole history. */
  min: number;
  max: number;
  trend: MeasureTrend | null;
  /** The latest points, oldest first, for the sparkline. */
  recent: MeasurePoint[];
};

/** One summary per measure type that has data, in the usual type order. */
export function summarizeMeasures(points: MeasurePoint[]): MeasureSummary[] {
  const sorted = [...points].sort(
    (a, b) => new Date(a.measuredAt).getTime() - new Date(b.measuredAt).getTime(),
  );
  return ALL_MEASURE_TYPES.flatMap((type) => {
    const series = sorted.filter((p) => p.type === type);
    if (series.length === 0) return [];
    const values = series.map((p) => p.value);
    return [
      {
        type,
        label: MEASURE_META[type].label,
        count: series.length,
        latest: series.at(-1)!,
        min: Math.min(...values),
        max: Math.max(...values),
        trend: measureTrend(type, series),
        recent: series.slice(-SPARKLINE_POINTS),
      },
    ];
  });
}

type AnsweredItem = {
  question: { type: string };
  valueNumber: number | null;
};

type ResponseLike = { submittedAt: Date; items: AnsweredItem[] };

export type ResponseHighlights = {
  /** Mean of every 1-5 satisfaction answer of this patient, rounded to 0.1. */
  satisfactionAverage: number | null;
  satisfactionAnswers: number;
  /** Most recent 0-10 recommendation score. */
  lastRecommendation: { value: number; submittedAt: Date } | null;
};

/** The patient's own satisfaction figures (shown to their doctor only). */
export function responseHighlights(responses: ResponseLike[]): ResponseHighlights {
  const likert = responses.flatMap((r) =>
    r.items.filter((i) => i.question.type === "LIKERT_5" && i.valueNumber !== null),
  );
  const total = likert.reduce((sum, i) => sum + i.valueNumber!, 0);
  const newestFirst = [...responses].sort(
    (a, b) => b.submittedAt.getTime() - a.submittedAt.getTime(),
  );
  let lastRecommendation: ResponseHighlights["lastRecommendation"] = null;
  for (const response of newestFirst) {
    const nps = response.items.find(
      (i) => i.question.type === "NPS_0_10" && i.valueNumber !== null,
    );
    if (nps) {
      lastRecommendation = { value: nps.valueNumber!, submittedAt: response.submittedAt };
      break;
    }
  }
  return {
    satisfactionAverage: likert.length ? Math.round((total / likert.length) * 10) / 10 : null,
    satisfactionAnswers: likert.length,
    lastRecommendation,
  };
}
