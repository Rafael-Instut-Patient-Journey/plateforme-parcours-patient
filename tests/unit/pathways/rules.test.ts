import { describe, expect, it } from "vitest";
import { PATHWAY_CONFIG } from "@/modules/pathways/config";
import {
  hdjSessions,
  isHdjSession,
  isReviewDue,
  nextReviewDate,
  scaleScore,
  suggestedReviewKind,
} from "@/modules/pathways/rules";

const day = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

describe("scaleScore (quality of life and well-being, 0-100)", () => {
  it("rescales the mean of the 1-5 answers", () => {
    expect(scaleScore([1, 1, 1])).toBe(0);
    expect(scaleScore([5, 5])).toBe(100);
    expect(scaleScore([3, 4, 4, 5])).toBe(75); // mean 4 → (4 − 1) / 4
    expect(scaleScore([2, 3])).toBe(38); // mean 2.5 → 37.5, rounded
  });

  it("ignores unanswered and out-of-range values, and needs one answer", () => {
    expect(scaleScore([3, null, 7, 0])).toBe(50);
    expect(scaleScore([null, null])).toBeNull();
    expect(scaleScore([])).toBeNull();
  });
});

describe("review timing", () => {
  it("plans the next review after the configured interval", () => {
    const next = nextReviewDate(day(2026, 1, 10));
    expect(Math.round((next.getTime() - day(2026, 1, 10).getTime()) / 86_400_000)).toBe(
      PATHWAY_CONFIG.reviewIntervalDays,
    );
  });

  it("flags a review due within the warning window, or overdue", () => {
    const now = day(2026, 3, 1);
    expect(isReviewDue(day(2026, 3, 10), now)).toBe(true);
    expect(isReviewDue(day(2026, 2, 1), now)).toBe(true);
    expect(isReviewDue(day(2026, 4, 30), now)).toBe(false);
    expect(isReviewDue(null, now)).toBe(false);
  });

  it("suggests the initial, then follow-up, then final review", () => {
    const started = day(2026, 1, 5);
    expect(suggestedReviewKind({ startedAt: null, reviewKinds: [] }, day(2026, 1, 5))).toBe(
      "INITIAL",
    );
    expect(
      suggestedReviewKind({ startedAt: started, reviewKinds: ["INITIAL"] }, day(2026, 3, 20)),
    ).toBe("SUIVI");
    expect(
      suggestedReviewKind(
        { startedAt: started, reviewKinds: ["INITIAL", "SUIVI"] },
        day(2026, 7, 6),
      ),
    ).toBe("FINAL");
  });
});

describe("day-hospital sessions", () => {
  it("lists the configured weekdays at the configured time, from tomorrow", () => {
    // Wednesday 2 December 2026.
    const sessions = hdjSessions(day(2026, 12, 2, 9), 1);
    expect(sessions.map((s) => [s.getDate(), s.getHours(), s.getMinutes()])).toEqual([
      [4, 8, 30],
      [7, 8, 30],
      [9, 8, 30],
    ]);
    expect(sessions.every((s) => isHdjSession(s))).toBe(true);
  });

  it("refuses another day or time", () => {
    expect(isHdjSession(day(2026, 12, 8, 8, 30))).toBe(false); // Tuesday
    expect(isHdjSession(day(2026, 12, 7, 14, 0))).toBe(false); // Monday afternoon
  });
});
