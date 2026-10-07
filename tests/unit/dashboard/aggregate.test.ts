import { describe, expect, it } from "vitest";
import type { WaitFact } from "@/modules/appointments/queries";
import {
  averageWait,
  compareInstitutes,
  dimensionBreakdown,
  filterFacts,
  monthKey,
  monthRange,
  monthlySeries,
  nps,
  recentComments,
  responseRate,
  satisfaction,
} from "@/modules/dashboard/aggregate";
import type { AssignmentFact, ResponseFact } from "@/modules/questionnaires/queries";

let seq = 0;
function response(
  overrides: Partial<ResponseFact> & {
    likert?: [number, ResponseFact["answers"][number]["dimension"]][];
    npsScore?: number;
    comment?: string;
  },
): ResponseFact {
  const { likert = [], npsScore, comment, ...rest } = overrides;
  return {
    responseId: `r${++seq}`,
    submittedAt: new Date("2026-05-10T10:00:00Z"),
    institute: "RAFAEL",
    doctorId: "doc_a",
    questionnaireTitle: "Satisfaction",
    answers: [
      ...likert.map(([value, dimension]) => ({
        type: "LIKERT_5" as const,
        dimension,
        valueNumber: value,
        valueText: null,
      })),
      ...(npsScore === undefined
        ? []
        : [{ type: "NPS_0_10" as const, dimension: null, valueNumber: npsScore, valueText: null }]),
      ...(comment === undefined
        ? []
        : [{ type: "FREE_TEXT" as const, dimension: null, valueNumber: null, valueText: comment }]),
    ],
    ...rest,
  };
}

describe("satisfaction", () => {
  const responses = [
    response({
      likert: [
        [5, "WELCOME"],
        [4, "WAITING"],
      ],
    }),
    response({ likert: [[3, "WELCOME"]] }),
    response({ npsScore: 10 }), // no 1–5 answer: not a respondent
  ];

  it("averages every 1–5 answer: (5 + 4 + 3) / 3 = 4, over 2 respondents", () => {
    expect(satisfaction(responses, 2)).toEqual({ value: 4, n: 2 });
  });

  it("withholds the value below the minimum sample", () => {
    expect(satisfaction(responses, 3)).toEqual({ value: null, n: 2 });
  });
});

describe("NPS", () => {
  it("computes % promoters − % detractors: [10, 9, 8, 6, 0] → (2 − 2) / 5 = 0", () => {
    const responses = [10, 9, 8, 6, 0].map((s) => response({ npsScore: s }));
    expect(nps(responses, 5)).toEqual({ value: 0, n: 5, promoters: 2, passives: 1, detractors: 2 });
  });

  it("rounds to an integer: [10, 10, 9, 7, 5, 9] → (4 − 1) / 6 = 50", () => {
    const responses = [10, 10, 9, 7, 5, 9].map((s) => response({ npsScore: s }));
    expect(nps(responses, 5).value).toBe(50);
  });

  it("withholds the score below the minimum sample", () => {
    expect(nps([response({ npsScore: 10 })], 5).value).toBeNull();
  });
});

describe("response rate and waiting time", () => {
  const sent = (completed: boolean): AssignmentFact => ({
    sentAt: new Date(),
    completed,
    institute: "RAFAEL",
    doctorId: null,
  });

  it("divides completed by sent: 3 / 4 = 75 %", () => {
    expect(responseRate([sent(true), sent(true), sent(false), sent(true)], 4)).toEqual({
      value: 0.75,
      n: 4,
      completed: 3,
    });
  });

  it("averages the waits: (10 + 20 + 30) / 3 = 20 min", () => {
    const waits = [10, 20, 30].map((w): WaitFact => ({
      institute: "HARTMANN",
      doctorId: "d",
      startsAt: new Date(),
      waitMinutes: w,
    }));
    expect(averageWait(waits, 3)).toEqual({ value: 20, n: 3 });
    expect(averageWait(waits, 4)).toEqual({ value: null, n: 3 });
  });
});

describe("filters and breakdowns", () => {
  it("filters by institute and attributed doctor", () => {
    const facts = [
      response({ institute: "RAFAEL", doctorId: "a" }),
      response({ institute: "HARTMANN", doctorId: "a" }),
      response({ institute: "HARTMANN", doctorId: "b" }),
    ];
    expect(filterFacts(facts, { institute: "HARTMANN" })).toHaveLength(2);
    expect(filterFacts(facts, { doctorId: "a" })).toHaveLength(2);
    expect(filterFacts(facts, { institute: "HARTMANN", doctorId: "b" })).toHaveLength(1);
  });

  it("averages each dimension separately and skips empty ones", () => {
    const responses = [
      response({
        likert: [
          [5, "WELCOME"],
          [2, "WAITING"],
        ],
      }),
      response({
        likert: [
          [3, "WELCOME"],
          [4, "WAITING"],
        ],
      }),
    ];
    expect(dimensionBreakdown(responses, 2)).toEqual([
      { dimension: "WELCOME", label: "Accueil", mean: { value: 4, n: 2 } },
      { dimension: "WAITING", label: "Attente", mean: { value: 3, n: 2 } },
    ]);
  });

  it("compares the two institutes on the same definitions", () => {
    const responses = [
      response({ institute: "RAFAEL", likert: [[5, null]] }),
      response({ institute: "HARTMANN", likert: [[2, null]] }),
    ];
    const [rafael, hartmann] = compareInstitutes(responses, [], [], 1);
    expect(rafael.satisfaction.value).toBe(5);
    expect(hartmann.satisfaction.value).toBe(2);
    expect(rafael.wait.value).toBeNull();
  });
});

describe("months (Europe/Paris)", () => {
  it("buckets by local month: 31 May 23:30 UTC is already June in Paris", () => {
    expect(monthKey(new Date("2026-05-31T23:30:00Z"))).toBe("2026-06");
    expect(monthKey(new Date("2026-05-31T21:30:00Z"))).toBe("2026-05");
  });

  it("lists every month of a range, across a year change", () => {
    expect(monthRange(new Date("2025-11-20T12:00:00Z"), new Date("2026-02-02T12:00:00Z"))).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });

  it("builds the monthly series with empty months withheld", () => {
    const responses = [
      response({ submittedAt: new Date("2026-04-05T10:00:00Z"), likert: [[4, null]] }),
      response({ submittedAt: new Date("2026-04-06T10:00:00Z"), likert: [[2, null]] }),
    ];
    const series = monthlySeries(responses, ["2026-04", "2026-05"], 2);
    expect(series[0]).toMatchObject({ month: "2026-04", responses: 2, satisfaction: { value: 3 } });
    expect(series[1]).toMatchObject({
      month: "2026-05",
      responses: 0,
      satisfaction: { value: null },
    });
  });
});

describe("recent comments", () => {
  const responses = [
    response({ submittedAt: new Date("2026-05-01"), comment: "Ancien" }),
    response({ submittedAt: new Date("2026-05-03"), comment: "Récent" }),
    response({ submittedAt: new Date("2026-05-02"), comment: "   " }),
  ];

  it("returns the latest non-empty comments first, without identity", () => {
    const comments = recentComments(responses, 5, 3);
    expect(comments.map((c) => c.text)).toEqual(["Récent", "Ancien"]);
    expect(Object.keys(comments[0])).not.toContain("patientId");
  });

  it("shows nothing when the scope is below the minimum sample", () => {
    expect(recentComments(responses, 5, 4)).toEqual([]);
  });
});
