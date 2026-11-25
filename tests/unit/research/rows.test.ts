import { describe, expect, it } from "vitest";
import {
  RESEARCH_HEADER,
  ageBand,
  monthOf,
  pseudonym,
  researchRow,
  type ResearchInput,
} from "@/modules/research/rows";

const now = new Date(2026, 10, 25);

describe("anonymisation helpers", () => {
  it("gives ages in five-year bands, birthday included", () => {
    expect(ageBand(new Date(1970, 10, 25), now)).toBe("55-59"); // 56 today
    expect(ageBand(new Date(1971, 10, 26), now)).toBe("50-54"); // 54, birthday tomorrow
    expect(ageBand(new Date(1971, 10, 25), now)).toBe("55-59"); // 55 today
    expect(ageBand(new Date(1930, 0, 1), now)).toBe("90+");
    expect(ageBand(new Date(2010, 0, 1), now)).toBe("<18");
  });

  it("keeps the month only", () => {
    expect(monthOf(new Date(2026, 5, 17))).toBe("2026-06");
    expect(monthOf(null)).toBeNull();
  });

  it("derives a stable pseudonym that depends on the key and hides the id", () => {
    const a = pseudonym("pat_001", "key-1");
    expect(a).toMatch(/^R-[0-9A-F]{10}$/);
    expect(pseudonym("pat_001", "key-1")).toBe(a);
    expect(pseudonym("pat_002", "key-1")).not.toBe(a);
    expect(pseudonym("pat_001", "key-2")).not.toBe(a);
    expect(a).not.toContain("001");
  });
});

describe("research row", () => {
  const input: ResearchInput = {
    patient: { id: "pat_001", birthDate: new Date(1968, 3, 2), institute: "RAFAEL" },
    pathway: {
      status: "EN_COURS",
      startedAt: new Date(2026, 5, 17),
      endedAt: null,
      objectivesTotal: 2,
      objectivesAchieved: 1,
      disciplines: ["NUTRITION", "PSYCHOLOGIE"],
      reviews: 2,
      qualityOfLife: { first: 40, last: 65 },
      wellBeing: { first: 45, last: null },
    },
    attendance: { done: 12, noShow: 1 },
    measures: new Map([["HADS_ANXIETY", { first: 12, last: 7 }]]),
  };

  it("has one cell per header column", () => {
    expect(researchRow(input, "k", now)).toHaveLength(RESEARCH_HEADER.length);
  });

  it("exports the pathway, attendance and scores without identity", () => {
    const row = researchRow(input, "k", now);
    const cell = (name: string) => row[RESEARCH_HEADER.indexOf(name)];
    expect(cell("pseudonyme")).toBe(pseudonym("pat_001", "k"));
    expect(cell("tranche_age")).toBe("55-59");
    expect(cell("mois_debut_parcours")).toBe("2026-06");
    expect(cell("duree_parcours_jours")).toBe(161);
    expect(cell("soins_proposes")).toBe("NUTRITION|PSYCHOLOGIE");
    expect(cell("objectifs_atteints")).toBe(1);
    expect(cell("rdv_honores")).toBe(12);
    expect(cell("qualite_vie_derniere")).toBe(65);
    expect(cell("hads_anxiety_initial")).toBe(12);
    expect(cell("hads_anxiety_dernier")).toBe(7);
    expect(cell("ecog_initial")).toBeNull();
    expect(row.join(" ")).not.toMatch(/pat_001|1968/);
  });

  it("handles a patient without a pathway", () => {
    const row = researchRow({ ...input, pathway: undefined }, "k", now);
    expect(row[RESEARCH_HEADER.indexOf("statut_parcours")]).toBeNull();
    expect(row[RESEARCH_HEADER.indexOf("duree_parcours_jours")]).toBeNull();
  });
});
