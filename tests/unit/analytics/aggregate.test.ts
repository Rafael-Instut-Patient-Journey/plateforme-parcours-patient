import { describe, expect, it } from "vitest";
import {
  activityByDiscipline,
  median,
  noShowByMonth,
  noShowRate,
  pathwayIndicators,
  recallIndicators,
  referralIndicators,
  type PathwayFact,
  type ReferralFact,
  type VisitFact,
} from "@/modules/analytics/aggregate";

const d = (month: number, day: number, hour = 12) => new Date(2026, month - 1, day, hour);
const now = d(11, 25);
const since = d(6, 1, 0);

describe("median", () => {
  it("takes the middle value, or the mean of the two middle ones", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("referral indicators", () => {
  const referral = (overrides: Partial<ReferralFact>): ReferralFact => ({
    channel: "FONDATEUR",
    status: "ACCEPTEE",
    createdAt: d(9, 1),
    decidedAt: d(9, 3),
    hdjAt: d(9, 21),
    ...overrides,
  });
  const facts: ReferralFact[] = [
    referral({}), // decided in 2 days, entered in 20
    referral({ decidedAt: d(9, 5), hdjAt: d(9, 11) }), // 4 days, 10
    referral({ channel: "SITE_WEB", decidedAt: d(9, 11), hdjAt: d(10, 1) }), // 10, 30
    referral({ channel: "SITE_WEB", status: "REFUSEE", decidedAt: d(9, 7), hdjAt: null }), // 6
    referral({ channel: "MEDECIN_PARTENAIRE", decidedAt: d(9, 2), hdjAt: d(12, 1) }), // 1, future HDJ
    referral({ status: "A_TRAITER", decidedAt: null, hdjAt: null }),
    referral({ status: "EN_COMMISSION", decidedAt: null, hdjAt: null }),
    referral({ createdAt: d(3, 1), decidedAt: d(3, 2), hdjAt: d(3, 20) }), // before the period
    referral({ createdAt: d(5, 10), decidedAt: d(5, 12), hdjAt: d(6, 9) }), // entered in June: 30 days
  ];
  const result = referralIndicators(facts, since, now);

  it("counts the requests of the period by channel, and the pending ones", () => {
    expect(result.total).toBe(7);
    expect(result.byChannel).toEqual([
      { channel: "FONDATEUR", count: 4 },
      { channel: "MEDECIN_PARTENAIRE", count: 1 },
      { channel: "SITE_WEB", count: 2 },
    ]);
    expect(result.pending).toBe(2);
  });

  it("computes the acceptance rate over decided requests", () => {
    expect(result.acceptanceRate).toEqual({ value: 0.8, n: 5 }); // 4 accepted / 5 decided
  });

  it("takes the median decision delay", () => {
    expect(result.decisionDays).toEqual({ value: 4, n: 5 }); // 1, 2, 4, 6, 10
  });

  it("withholds the entry delay under five patients entered", () => {
    // Four day hospitals held in the period (the December one is in the future,
    // the March one before the period; the May request entered in June counts).
    expect(result.entryDays).toEqual({ value: null, n: 4 });
  });

  it("takes the median entry delay of the day hospitals held in the period", () => {
    const more = [
      ...facts,
      referral({ createdAt: d(10, 1), decidedAt: d(10, 2), hdjAt: d(10, 15) }), // 14 days
    ];
    // 10, 14, 20, 30, 30 days.
    expect(referralIndicators(more, since, now).entryDays).toEqual({ value: 20, n: 5 });
  });
});

describe("pathway indicators", () => {
  const pathway = (overrides: Partial<PathwayFact>): PathwayFact => ({
    status: "EN_COURS",
    objectivesTotal: 2,
    objectivesAchieved: 1,
    qualityOfLife: { first: 40, last: 60 },
    ...overrides,
  });
  const facts: PathwayFact[] = [
    pathway({}),
    pathway({ qualityOfLife: { first: 50, last: 45 } }),
    pathway({ status: "TERMINE", objectivesAchieved: 2, qualityOfLife: { first: 30, last: 70 } }),
    pathway({ status: "TERMINE", objectivesAchieved: 2, qualityOfLife: { first: 60, last: 80 } }),
    pathway({ status: "TERMINE", qualityOfLife: { first: 55, last: 55 } }),
    pathway({
      status: "INTERROMPU",
      objectivesAchieved: 0,
      qualityOfLife: { first: 45, last: null },
    }),
    pathway({ status: "PERDU_DE_VUE", objectivesAchieved: 0 }),
    pathway({ status: "TERMINE", objectivesTotal: 1, objectivesAchieved: 1 }),
    pathway({
      status: "HDJ_A_PLANIFIER",
      objectivesTotal: 0,
      objectivesAchieved: 0,
      qualityOfLife: { first: null, last: null },
    }),
  ];
  const result = pathwayIndicators(facts);

  it("counts pathways by status", () => {
    expect(Object.fromEntries(result.byStatus.map((s) => [s.status, s.count]))).toEqual({
      HDJ_A_PLANIFIER: 1,
      EN_COURS: 2,
      TERMINE: 4,
      INTERROMPU: 1,
      PERDU_DE_VUE: 1,
    });
  });

  it("computes the completion rate over closed pathways", () => {
    expect(result.completionRate).toEqual({ value: 0.667, n: 6 }); // 4 / 6
  });

  it("sums objectives", () => {
    // 1 + 1 + 2 + 2 + 1 + 0 + 0 + 1 + 0 achieved, over 7 × 2 + 1 + 0 set.
    expect(result.objectives.achieved).toBe(8);
    expect(result.objectives.total).toBe(15);
    expect(result.objectives.rate).toEqual({ value: 0.533, n: 15 });
  });

  it("compares first and latest quality of life on complete pairs only", () => {
    // Pairs: 40→60, 50→45, 30→70, 60→80, 55→55, 40→60, 40→60 (7 pairs).
    expect(result.qualityOfLife.initial).toEqual({ value: 45, n: 7 }); // 315 / 7
    expect(result.qualityOfLife.latest).toEqual({ value: 61, n: 7 }); // 430 / 7 = 61.4
    expect(result.qualityOfLife.improved).toEqual({ value: 0.714, n: 7 }); // 5 / 7
  });
});

describe("attendance and activity", () => {
  const visit = (
    date: Date,
    status: VisitFact["status"],
    discipline: VisitFact["discipline"] = "NUTRITION",
  ): VisitFact => ({
    startsAt: date,
    status,
    discipline,
  });
  const facts: VisitFact[] = [
    ...Array.from({ length: 8 }, (_, i) => visit(d(10, i + 1), "DONE")),
    visit(d(10, 20), "NO_SHOW"),
    visit(d(10, 21), "NO_SHOW"),
    visit(d(10, 22), "CANCELLED"),
    visit(d(11, 2), "DONE", "PSYCHOLOGIE"),
    visit(d(11, 3), "NO_SHOW", "PSYCHOLOGIE"),
    visit(d(11, 26), "SCHEDULED"),
    visit(d(11, 3), "DONE", null),
  ];

  it("computes the monthly no-show rate, cancellations excluded, small months withheld", () => {
    expect(noShowByMonth(facts, ["2026-10", "2026-11"], now)).toEqual([
      { month: "2026-10", rate: { value: 20, n: 10 } },
      { month: "2026-11", rate: { value: null, n: 3 } },
    ]);
  });

  it("computes the no-show rate of the period", () => {
    expect(noShowRate(facts, since, now)).toEqual({ value: 0.231, n: 13 }); // 3 / 13
  });

  it("counts attended visits per discipline, coordination included", () => {
    expect(activityByDiscipline(facts, since, now)).toEqual([
      { discipline: "NUTRITION", count: 8 },
      { discipline: null, count: 1 },
      { discipline: "PSYCHOLOGIE", count: 1 },
    ]);
  });
});

describe("recalls", () => {
  it("counts open recalls and the median resolution delay of the period", () => {
    const facts = [
      { createdAt: d(9, 1), resolvedAt: null },
      { createdAt: d(9, 1), resolvedAt: d(9, 3) },
      { createdAt: d(9, 1), resolvedAt: d(9, 6) },
      { createdAt: d(9, 1), resolvedAt: d(9, 2) },
      { createdAt: d(9, 1), resolvedAt: d(9, 9) },
      { createdAt: d(9, 1), resolvedAt: d(9, 4) },
      { createdAt: d(3, 1), resolvedAt: d(3, 30) },
    ];
    expect(recallIndicators(facts, since)).toEqual({
      open: 1,
      resolved: 5,
      resolutionDays: { value: 3, n: 5 }, // 1, 2, 3, 5, 8
    });
  });
});
