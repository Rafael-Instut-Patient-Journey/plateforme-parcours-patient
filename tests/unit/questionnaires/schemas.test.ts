import { describe, expect, it } from "vitest";
import {
  questionFormSchema,
  questionInputSchema,
  sanitizeDraft,
  toAnswerColumns,
  validateAnswers,
  type QuestionForAnswer,
} from "@/modules/questionnaires/schemas";

const questions: QuestionForAnswer[] = [
  { id: "likert", type: "LIKERT_5", required: true, options: [] },
  { id: "nps", type: "NPS_0_10", required: true, options: [] },
  { id: "single", type: "SINGLE_CHOICE", required: true, options: ["Téléphone", "SMS"] },
  { id: "multi", type: "MULTI_CHOICE", required: false, options: ["A", "B", "C"] },
  { id: "text", type: "FREE_TEXT", required: false, options: [] },
];

const valid = { likert: 4, nps: 9, single: "SMS", multi: ["A", "C"], text: "Merci" };

describe("validateAnswers (shared client/server)", () => {
  it("accepts a complete, well-typed submission", () => {
    expect(validateAnswers(questions, valid)).toEqual({ ok: true, answers: valid });
  });

  it("rejects a missing required answer and points to the question", () => {
    const result = validateAnswers(questions, { ...valid, nps: undefined });
    expect(result).toMatchObject({ ok: false, questionId: "nps" });
  });

  it("enforces bounds and allowed choices", () => {
    expect(validateAnswers(questions, { ...valid, likert: 6 }).ok).toBe(false);
    expect(validateAnswers(questions, { ...valid, likert: 3.5 }).ok).toBe(false);
    expect(validateAnswers(questions, { ...valid, nps: 11 }).ok).toBe(false);
    expect(validateAnswers(questions, { ...valid, single: "Courrier" }).ok).toBe(false);
    expect(validateAnswers(questions, { ...valid, multi: ["Z"] }).ok).toBe(false);
  });

  it("drops empty optional answers and unknown keys", () => {
    const result = validateAnswers(questions, {
      likert: 5,
      nps: 10,
      single: "Téléphone",
      multi: [],
      text: "   ",
      injected: "x",
    });
    expect(result).toEqual({ ok: true, answers: { likert: 5, nps: 10, single: "Téléphone" } });
  });

  it("requires at least one choice for a required multiple-choice question", () => {
    const required = [{ ...questions[3], required: true }];
    expect(validateAnswers(required, { multi: [] }).ok).toBe(false);
  });
});

describe("sanitizeDraft", () => {
  it("keeps valid partial answers and clamps the step", () => {
    const draft = sanitizeDraft(questions, {
      step: 99,
      answers: { likert: 2, nps: "dix", single: "Inconnu" },
    });
    expect(draft).toEqual({ step: 4, answers: { likert: 2 } });
  });

  it("starts from the first question for an empty or corrupted draft", () => {
    expect(sanitizeDraft(questions, null)).toEqual({ step: 0, answers: {} });
    expect(sanitizeDraft(questions, { step: "2" })).toEqual({ step: 0, answers: {} });
  });
});

describe("question definitions", () => {
  it("requires two distinct choices for choice questions", () => {
    const base = { label: "Moyen de contact ?", required: true, dimension: null };
    expect(
      questionInputSchema.safeParse({ ...base, type: "SINGLE_CHOICE", options: ["SMS"] }).success,
    ).toBe(false);
    expect(
      questionInputSchema.safeParse({ ...base, type: "MULTI_CHOICE", options: ["A", "a"] }).success,
    ).toBe(false);
  });

  it("clears options and dimensions where they do not apply", () => {
    const parsed = questionInputSchema.parse({
      label: "Un commentaire ?",
      type: "FREE_TEXT",
      required: false,
      dimension: "WAITING",
      options: ["x", "y"],
    });
    expect(parsed).toMatchObject({ options: [], dimension: null });
  });

  it("turns the one-choice-per-line form field into a list", () => {
    const parsed = questionFormSchema.parse({
      label: "Quels ateliers ?",
      type: "MULTI_CHOICE",
      required: true,
      dimension: null,
      optionsText: "Yoga\n\n  Sophrologie  \n",
    });
    expect(parsed.options).toEqual(["Yoga", "Sophrologie"]);
  });
});

describe("toAnswerColumns", () => {
  it("stores each answer type in its column (PLAN.md §4)", () => {
    expect(toAnswerColumns("LIKERT_5", 4)).toEqual({ valueNumber: 4 });
    expect(toAnswerColumns("NPS_0_10", 0)).toEqual({ valueNumber: 0 });
    expect(toAnswerColumns("SINGLE_CHOICE", "SMS")).toEqual({ valueText: "SMS" });
    expect(toAnswerColumns("FREE_TEXT", "Merci")).toEqual({ valueText: "Merci" });
    expect(toAnswerColumns("MULTI_CHOICE", ["A"])).toEqual({ valueJson: ["A"] });
  });
});
