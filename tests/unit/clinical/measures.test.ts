import { describe, expect, it } from "vitest";
import { formatMeasureValue, measureInputSchema } from "@/modules/clinical/measures";

describe("measure input validation (shared client/server)", () => {
  it("accepts a weight with a decimal comma", () => {
    const parsed = measureInputSchema.parse({ type: "WEIGHT", value: "64,5" });
    expect(parsed.value).toBe(64.5);
    expect(parsed.value2).toBeNull();
  });

  it("requires the diastolic value for blood pressure", () => {
    const result = measureInputSchema.safeParse({ type: "BLOOD_PRESSURE", value: "125" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["value2"]);
    const ok = measureInputSchema.parse({ type: "BLOOD_PRESSURE", value: "125", value2: "80" });
    expect([ok.value, ok.value2]).toEqual([125, 80]);
  });

  it("rejects out-of-range and non-integer scores", () => {
    expect(measureInputSchema.safeParse({ type: "FATIGUE", value: "11" }).success).toBe(false);
    expect(measureInputSchema.safeParse({ type: "PAIN", value: "3.5" }).success).toBe(false);
    expect(measureInputSchema.safeParse({ type: "WEIGHT", value: "" }).success).toBe(false);
    expect(measureInputSchema.safeParse({ type: "WEIGHT", value: "abc" }).success).toBe(false);
  });

  it("rejects a measure dated in the future", () => {
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 16);
    expect(
      measureInputSchema.safeParse({ type: "WEIGHT", value: "70", measuredAt: future }).success,
    ).toBe(false);
  });

  it("formats values with their unit", () => {
    expect(formatMeasureValue({ type: "BLOOD_PRESSURE", value: 125, value2: 80 })).toBe(
      "125/80 mmHg",
    );
    expect(formatMeasureValue({ type: "FATIGUE", value: 4, value2: null })).toBe("4/10");
    expect(formatMeasureValue({ type: "WEIGHT", value: 64.5, value2: null })).toBe("64,5 kg");
  });
});
