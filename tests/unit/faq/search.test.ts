import { describe, expect, it } from "vitest";
import { faqItemSchema, matchesSearch, normalizeForSearch } from "@/modules/faq/schemas";

const item = {
  question: "Puis-je venir accompagné ?",
  answer: "Oui, un proche peut vous accompagner en consultation.",
};

describe("FAQ search", () => {
  it("ignores accents and case", () => {
    expect(normalizeForSearch("  Éléphant ÀÇ ")).toBe("elephant ac");
    expect(matchesSearch(item, "ACCOMPAGNE")).toBe(true);
  });

  it("requires every term (in the question or the answer)", () => {
    expect(matchesSearch(item, "proche consultation")).toBe(true);
    expect(matchesSearch(item, "proche horaires")).toBe(false);
  });

  it("matches everything for an empty query", () => {
    expect(matchesSearch(item, "   ")).toBe(true);
  });
});

describe("FAQ entry validation", () => {
  it("requires a category, a question and an answer", () => {
    const result = faqItemSchema.safeParse({
      categoryId: "",
      question: "Q",
      answer: "",
      published: true,
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual([
      "categoryId",
      "question",
      "answer",
    ]);
  });
});
