import { describe, expect, it } from "vitest";
import {
  DISCIPLINE_SCORES,
  MEASURE_META,
  REPORT_SCORE_TYPES,
  SCORE_TYPES,
  interpretScore,
  measureTrend,
  reportInputSchema,
  type MeasurePoint,
} from "@/modules/clinical/measures";
import { DISCIPLINES } from "@/modules/auth/disciplines";

const label = (type: Parameters<typeof interpretScore>[0], value: number) =>
  interpretScore(type, value)?.label;

describe("validated thresholds of the normed scores", () => {
  it("HADS: 0-7 none, 8-10 doubtful, 11-21 certain", () => {
    expect(label("HADS_ANXIETY", 7)).toBe("absence de symptomatologie");
    expect(label("HADS_ANXIETY", 8)).toBe("symptomatologie douteuse");
    expect(label("HADS_DEPRESSION", 10)).toBe("symptomatologie douteuse");
    expect(label("HADS_DEPRESSION", 11)).toBe("symptomatologie certaine");
    expect(label("HADS_DEPRESSION", 21)).toBe("symptomatologie certaine");
  });

  it("MNA-SF: 0-7 malnourished, 8-11 at risk, 12-14 normal", () => {
    expect(label("MNA_SF", 7)).toBe("dénutrition");
    expect(label("MNA_SF", 8)).toBe("risque de dénutrition");
    expect(label("MNA_SF", 11)).toBe("risque de dénutrition");
    expect(label("MNA_SF", 12)).toBe("état nutritionnel normal");
  });

  it("DN4: neuropathic pain from 4", () => {
    expect(interpretScore("DN4", 3)?.tone).toBe("ok");
    expect(interpretScore("DN4", 4)?.tone).toBe("alert");
  });

  it("PSS-10: 0-13 low, 14-26 moderate, 27-40 high", () => {
    expect(label("PSS_10", 13)).toBe("stress faible");
    expect(label("PSS_10", 14)).toBe("stress modéré");
    expect(label("PSS_10", 26)).toBe("stress modéré");
    expect(label("PSS_10", 27)).toBe("stress élevé");
  });

  it("ECOG and 0-10 ratings", () => {
    expect(interpretScore("ECOG", 1)?.tone).toBe("ok");
    expect(interpretScore("ECOG", 2)?.tone).toBe("warn");
    expect(interpretScore("ECOG", 3)?.tone).toBe("alert");
    expect(label("PAIN", 0)).toBe("absente");
    expect(label("PAIN", 4)).toBe("modérée");
    expect(label("FATIGUE", 7)).toBe("intense");
  });

  it("gives no reading for scales whose norms depend on age and sex", () => {
    expect(interpretScore("SIX_MINUTE_WALK", 420)).toBeNull();
    expect(interpretScore("GRIP_STRENGTH", 24)).toBeNull();
  });

  it("covers every value of each scale with its bands", () => {
    for (const type of SCORE_TYPES) {
      const { bands, max, min } = MEASURE_META[type];
      if (!bands) continue;
      expect(bands.at(-1)!.upTo).toBe(max);
      expect(bands[0].upTo).toBeGreaterThanOrEqual(min);
      const ups = bands.map((b) => b.upTo);
      expect(ups).toEqual([...ups].sort((a, b) => a - b));
    }
  });

  it("offers scores to every discipline, all enterable with a report", () => {
    for (const discipline of DISCIPLINES) {
      expect(DISCIPLINE_SCORES[discipline].length).toBeGreaterThan(0);
      for (const type of DISCIPLINE_SCORES[discipline]) {
        expect(REPORT_SCORE_TYPES).toContain(type);
      }
    }
  });

  it("judges a score trend in its clinical direction", () => {
    const point = (value: number, day: number): MeasurePoint => ({
      id: String(day),
      type: "MNA_SF",
      value,
      value2: null,
      unit: "/14",
      measuredAt: new Date(2026, 9, day).toISOString(),
      authorName: "x",
    });
    expect(measureTrend("MNA_SF", [point(8, 1), point(12, 20)])?.verdict).toBe("better");
    expect(
      measureTrend("HADS_ANXIETY", [
        { ...point(12, 1), type: "HADS_ANXIETY" },
        { ...point(6, 20), type: "HADS_ANXIETY" },
      ])?.verdict,
    ).toBe("better");
  });
});

describe("report and scores entered together", () => {
  const base = { content: "Bilan psychologique initial.", discipline: "PSYCHOLOGIE" as const };

  it("keeps the filled scores and drops the empty ones", () => {
    const parsed = reportInputSchema.parse({
      ...base,
      scores: { HADS_ANXIETY: "9", HADS_DEPRESSION: " " },
    });
    expect(parsed.scores).toEqual([{ type: "HADS_ANXIETY", value: 9 }]);
    expect(parsed.discipline).toBe("PSYCHOLOGIE");
    expect(parsed.appointmentId).toBeNull();
  });

  it("accepts a decimal comma where the scale allows decimals", () => {
    const parsed = reportInputSchema.parse({ ...base, scores: { GRIP_STRENGTH: "24,5" } });
    expect(parsed.scores).toEqual([{ type: "GRIP_STRENGTH", value: 24.5 }]);
  });

  it("rejects out-of-range, non-integer and unknown scores, on the score's field", () => {
    const outOfRange = reportInputSchema.safeParse({ ...base, scores: { HADS_ANXIETY: "22" } });
    expect(outOfRange.success).toBe(false);
    expect(outOfRange.error?.issues[0].path).toEqual(["scores", "HADS_ANXIETY"]);
    expect(outOfRange.error?.issues[0].message).toBe("HADS — anxiété : entre 0 et 21");
    expect(reportInputSchema.safeParse({ ...base, scores: { PSS_10: "12.5" } }).success).toBe(
      false,
    );
    expect(
      reportInputSchema.safeParse({ ...base, scores: { BLOOD_PRESSURE: "120" } }).success,
    ).toBe(false);
    expect(reportInputSchema.safeParse({ ...base, scores: { IQ: "100" } }).success).toBe(false);
  });

  it("requires a report text", () => {
    expect(reportInputSchema.safeParse({ ...base, content: " " }).success).toBe(false);
  });
});
