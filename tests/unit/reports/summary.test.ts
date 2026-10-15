import { describe, expect, it } from "vitest";
import type { MeasureType } from "@/generated/prisma/enums";
import { measureTrend, type MeasurePoint } from "@/modules/clinical/measures";
import { SPARKLINE_POINTS, responseHighlights, summarizeMeasures } from "@/modules/reports/summary";

let seq = 0;
function point(type: MeasureType, value: number, day: number, value2: number | null = null) {
  return {
    id: `m${++seq}`,
    type,
    value,
    value2,
    unit: "",
    measuredAt: new Date(Date.UTC(2026, 4, day)).toISOString(),
    authorName: "Dr Test",
  } satisfies MeasurePoint;
}

describe("measureTrend", () => {
  it("needs at least two points", () => {
    expect(measureTrend("WEIGHT", [point("WEIGHT", 70, 1)])).toBeNull();
  });

  it("rounds the change and treats small weight changes as stable", () => {
    const trend = measureTrend("WEIGHT", [point("WEIGHT", 70, 1), point("WEIGHT", 70.34, 9)]);
    expect(trend).toMatchObject({ diff: 0.3, steady: true, verdict: null });
  });

  it("judges fatigue and pain downwards, activity upwards, and weight not at all", () => {
    expect(measureTrend("PAIN", [point("PAIN", 5, 1), point("PAIN", 3, 9)])?.verdict).toBe(
      "better",
    );
    expect(measureTrend("FATIGUE", [point("FATIGUE", 3, 1), point("FATIGUE", 6, 9)])?.verdict).toBe(
      "worse",
    );
    expect(
      measureTrend("PHYSICAL_ACTIVITY", [
        point("PHYSICAL_ACTIVITY", 30, 1),
        point("PHYSICAL_ACTIVITY", 90, 9),
      ])?.verdict,
    ).toBe("better");
    expect(measureTrend("WEIGHT", [point("WEIGHT", 70, 1), point("WEIGHT", 74, 9)])).toMatchObject({
      diff: 4,
      steady: false,
      verdict: null,
    });
  });
});

describe("summarizeMeasures", () => {
  it("returns one summary per measured type, in the usual order, from unsorted points", () => {
    const points = [
      point("PAIN", 2, 20),
      point("WEIGHT", 71, 10),
      point("PAIN", 6, 1),
      point("WEIGHT", 69.5, 1),
      point("PAIN", 4, 10),
    ];
    const [weight, pain, ...rest] = summarizeMeasures(points);
    expect(rest).toEqual([]);
    expect(weight).toMatchObject({ type: "WEIGHT", label: "Poids", count: 2, min: 69.5, max: 71 });
    expect(weight.latest.value).toBe(71);
    expect(pain).toMatchObject({ type: "PAIN", count: 3, min: 2, max: 6 });
    expect(pain.latest.value).toBe(2);
    expect(pain.trend).toMatchObject({ diff: -4, verdict: "better" });
    expect(pain.recent.map((p) => p.value)).toEqual([6, 4, 2]);
  });

  it("keeps only the latest points for the sparkline but the full range for min and max", () => {
    const points = Array.from({ length: 20 }, (_, i) => point("FATIGUE", i % 11, i + 1));
    const [fatigue] = summarizeMeasures(points);
    expect(fatigue.count).toBe(20);
    expect(fatigue.recent).toHaveLength(SPARKLINE_POINTS);
    expect(fatigue.recent.at(-1)!.value).toBe(19 % 11);
    expect([fatigue.min, fatigue.max]).toEqual([0, 10]);
  });

  it("returns nothing without measures", () => {
    expect(summarizeMeasures([])).toEqual([]);
  });
});

describe("responseHighlights", () => {
  const answer = (type: string, valueNumber: number | null) => ({
    question: { type },
    valueNumber,
  });

  it("averages every 1-5 answer and keeps the most recent recommendation score", () => {
    const highlights = responseHighlights([
      {
        submittedAt: new Date("2026-06-01"),
        items: [answer("LIKERT_5", 3), answer("NPS_0_10", 6), answer("FREE_TEXT", null)],
      },
      {
        submittedAt: new Date("2026-09-01"),
        items: [answer("LIKERT_5", 5), answer("LIKERT_5", 4), answer("LIKERT_5", null)],
      },
      {
        submittedAt: new Date("2026-07-01"),
        items: [answer("LIKERT_5", 4), answer("NPS_0_10", 9)],
      },
    ]);
    // (3 + 5 + 4 + 4) / 4 = 4, unanswered items ignored.
    expect(highlights.satisfactionAverage).toBe(4);
    expect(highlights.satisfactionAnswers).toBe(4);
    // The September response has no score: July's 9 is the latest one.
    expect(highlights.lastRecommendation).toEqual({
      value: 9,
      submittedAt: new Date("2026-07-01"),
    });
  });

  it("rounds the average to one decimal", () => {
    const { satisfactionAverage } = responseHighlights([
      {
        submittedAt: new Date("2026-06-01"),
        items: [answer("LIKERT_5", 4), answer("LIKERT_5", 4), answer("LIKERT_5", 5)],
      },
    ]);
    expect(satisfactionAverage).toBe(4.3);
  });

  it("has nothing to show without responses", () => {
    expect(responseHighlights([])).toEqual({
      satisfactionAverage: null,
      satisfactionAnswers: 0,
      lastRecommendation: null,
    });
  });
});
