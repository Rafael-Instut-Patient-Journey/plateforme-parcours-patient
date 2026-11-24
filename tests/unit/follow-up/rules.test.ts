import { describe, expect, it } from "vitest";
import { lostToFollowUpSignals, recallPriority } from "@/modules/follow-up/rules";

const now = new Date(2026, 10, 24, 12);
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

const calm = {
  consecutiveNoShows: 0,
  lastVisitAt: daysAgo(10),
  hasUpcoming: true,
  openedAt: daysAgo(1),
  failedAttempts: 0,
  urgent: false,
};

describe("recallPriority", () => {
  it("is low for a patient who comes and has a next appointment", () => {
    expect(recallPriority(calm, now)).toEqual({ score: 0, level: "BASSE", reasons: [] });
  });

  it("adds up absences, failed attempts, missing appointment, time without visit and waiting", () => {
    const result = recallPriority(
      {
        consecutiveNoShows: 2,
        failedAttempts: 3,
        hasUpcoming: false,
        lastVisitAt: daysAgo(62),
        openedAt: daysAgo(15),
        urgent: false,
      },
      now,
    );
    // 2×3 + 3×2 + 3 + 4 (≥ 60 days) + 2 (two weeks waiting)
    expect(result.score).toBe(21);
    expect(result.level).toBe("HAUTE");
    expect(result.reasons).toEqual([
      "2 absences sans prévenir",
      "3 tentatives sans réponse",
      "aucun rendez-vous prévu",
      "62 jours sans venue",
      "à rappeler depuis 15 jours",
    ]);
  });

  it("caps each factor so that one cannot drown the others", () => {
    const many = recallPriority({ ...calm, consecutiveNoShows: 6, failedAttempts: 10 }, now);
    expect(many.score).toBe(2 * 3 + 3 * 2);
    expect(recallPriority({ ...calm, openedAt: daysAgo(90) }, now).score).toBe(3);
  });

  it("puts an urgent request in medium priority on its own", () => {
    const urgent = recallPriority({ ...calm, urgent: true, hasUpcoming: false }, now);
    expect(urgent).toMatchObject({ score: 6, level: "MOYENNE" });
    expect(urgent.reasons).toContain("demande urgente");
  });
});

describe("lostToFollowUpSignals (thresholds in pathways/config.ts)", () => {
  it("raises no signal for a patient who comes", () => {
    expect(lostToFollowUpSignals({ ...calm }, now)).toEqual([]);
  });

  it("signals two consecutive absences, three unanswered calls, sixty days without visit", () => {
    expect(lostToFollowUpSignals({ ...calm, consecutiveNoShows: 2 }, now)).toEqual([
      "2 absences consécutives sans prévenir",
    ]);
    expect(lostToFollowUpSignals({ ...calm, failedAttempts: 3 }, now)).toEqual([
      "3 tentatives de rappel sans réponse",
    ]);
    expect(
      lostToFollowUpSignals({ ...calm, hasUpcoming: false, lastVisitAt: daysAgo(61) }, now),
    ).toEqual(["61 jours sans venue et aucun rendez-vous prévu"]);
  });

  it("does not count a long gap when a next appointment is planned", () => {
    expect(lostToFollowUpSignals({ ...calm, lastVisitAt: daysAgo(90) }, now)).toEqual([]);
  });

  it("follows a configured threshold", () => {
    const strict = { lostConsecutiveNoShows: 1, lostFailedAttempts: 3, lostDaysWithoutVisit: 60 };
    expect(
      lostToFollowUpSignals({ ...calm, consecutiveNoShows: 1 }, now, strict as never),
    ).toHaveLength(1);
  });
});
