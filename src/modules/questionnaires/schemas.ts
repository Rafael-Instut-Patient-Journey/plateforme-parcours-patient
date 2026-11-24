import { z } from "zod";
import type { Dimension, QuestionType } from "@/generated/prisma/enums";
import { DIMENSIONS, QUESTIONNAIRE_CATEGORIES, QUESTION_TYPES, isChoiceType } from "./labels";

// ─── Builder ──────────────────────────────────────────────────────────────────

export const questionnaireMetaSchema = z.object({
  title: z.string().trim().min(3, "Titre trop court").max(120, "120 caractères maximum"),
  description: z.string().trim().max(500, "500 caractères maximum").default(""),
  category: z.enum(QUESTIONNAIRE_CATEGORIES).default("SATISFACTION"),
});

export type QuestionnaireMetaInput = z.input<typeof questionnaireMetaSchema>;

/** Server-side shape of a question. */
export const questionInputSchema = z
  .object({
    label: z.string().trim().min(3, "Intitulé trop court").max(300, "300 caractères maximum"),
    type: z.enum(QUESTION_TYPES as [QuestionType, ...QuestionType[]]),
    required: z.boolean(),
    dimension: z.enum(DIMENSIONS as [Dimension, ...Dimension[]]).nullable(),
    options: z.array(z.string().trim().min(1).max(120)).max(10, "10 choix maximum"),
  })
  .superRefine((q, ctx) => {
    if (isChoiceType(q.type)) {
      if (q.options.length < 2) {
        ctx.addIssue({ code: "custom", path: ["options"], message: "Indiquez au moins 2 choix" });
      }
      if (new Set(q.options.map((o) => o.toLowerCase())).size !== q.options.length) {
        ctx.addIssue({
          code: "custom",
          path: ["options"],
          message: "Les choix doivent être distincts",
        });
      }
    }
  })
  .transform((q) => ({
    ...q,
    options: isChoiceType(q.type) ? q.options : [],
    // Dimensions only make sense for scored questions (dashboard aggregates).
    dimension: q.type === "LIKERT_5" ? q.dimension : null,
  }));

export type QuestionInput = z.output<typeof questionInputSchema>;

/** Form shape: choices typed one per line, then piped into the server schema. */
export const questionFormSchema = z
  .object({
    label: z.string(),
    type: z.enum(QUESTION_TYPES as [QuestionType, ...QuestionType[]]),
    required: z.boolean(),
    dimension: z.string().nullable(),
    optionsText: z.string(),
  })
  .transform((form) => ({
    label: form.label,
    type: form.type,
    required: form.required,
    dimension: (form.dimension || null) as Dimension | null,
    options: form.optionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  }))
  .pipe(questionInputSchema);

export type QuestionFormValues = z.input<typeof questionFormSchema>;

export const assignInputSchema = z.object({
  questionnaireId: z.string().min(1),
  patientIds: z.array(z.string().min(1)).min(1, "Choisissez au moins un patient").max(500),
  appointmentId: z.string().min(1).nullable().optional(),
});

export type AssignInput = z.infer<typeof assignInputSchema>;

// ─── Answers ──────────────────────────────────────────────────────────────────

export type AnswerValue = number | string | string[];
export type AnswerMap = Record<string, AnswerValue>;

export type QuestionForAnswer = {
  id: string;
  type: QuestionType;
  required: boolean;
  options: string[];
};

const REQUIRED = "Merci de répondre à cette question.";

/** Validation of one answer; `undefined` means "not answered". */
export function answerSchema(question: QuestionForAnswer): z.ZodType<AnswerValue | undefined> {
  const optional = <T extends z.ZodType>(schema: T) =>
    question.required ? schema : schema.optional();
  switch (question.type) {
    case "LIKERT_5":
      return optional(z.number({ message: REQUIRED }).int().min(1).max(5));
    case "NPS_0_10":
      return optional(z.number({ message: REQUIRED }).int().min(0).max(10));
    case "SINGLE_CHOICE":
      return optional(
        z.string({ message: REQUIRED }).refine((v) => question.options.includes(v), REQUIRED),
      );
    case "MULTI_CHOICE": {
      const base = z
        .array(z.string())
        .refine((values) => values.every((v) => question.options.includes(v)), "Choix invalide")
        .refine((values) => new Set(values).size === values.length, "Choix en double");
      return question.required
        ? base.refine((values) => values.length > 0, "Choisissez au moins une réponse.")
        : base.optional();
    }
    case "FREE_TEXT": {
      const text = z.string().trim().max(2000, "2 000 caractères maximum");
      return question.required ? text.min(1, REQUIRED) : text.optional();
    }
  }
}

/** Full submission: every required question answered, nothing unknown. */
export function validateAnswers(
  questions: QuestionForAnswer[],
  answers: unknown,
): { ok: true; answers: AnswerMap } | { ok: false; questionId: string; message: string } {
  const input = (answers && typeof answers === "object" ? answers : {}) as Record<string, unknown>;
  const result: AnswerMap = {};
  for (const question of questions) {
    let raw = input[question.id];
    // An empty optional text is the same as no answer.
    if (typeof raw === "string" && raw.trim() === "" && !question.required) raw = undefined;
    const parsed = answerSchema(question).safeParse(raw);
    if (!parsed.success) {
      return {
        ok: false,
        questionId: question.id,
        message: parsed.error.issues[0]?.message ?? REQUIRED,
      };
    }
    if (parsed.data !== undefined && !(Array.isArray(parsed.data) && parsed.data.length === 0)) {
      result[question.id] = parsed.data;
    }
  }
  return { ok: true, answers: result };
}

/** Keeps only the valid answers of a draft (a draft may be incomplete). */
export function sanitizeDraft(questions: QuestionForAnswer[], draft: unknown) {
  const raw = (draft && typeof draft === "object" ? draft : {}) as {
    step?: unknown;
    answers?: Record<string, unknown>;
  };
  const answers: AnswerMap = {};
  for (const question of questions) {
    const value = raw.answers?.[question.id];
    if (value === undefined) continue;
    const parsed = answerSchema({ ...question, required: false }).safeParse(value);
    if (parsed.success && parsed.data !== undefined) answers[question.id] = parsed.data;
  }
  const step =
    typeof raw.step === "number" && Number.isInteger(raw.step)
      ? Math.min(Math.max(raw.step, 0), Math.max(questions.length - 1, 0))
      : 0;
  return { step, answers };
}

/** Column mapping of an answer (PLAN.md §4: valueNumber / valueText / valueJson). */
export function toAnswerColumns(type: QuestionType, value: AnswerValue) {
  switch (type) {
    case "LIKERT_5":
    case "NPS_0_10":
      return { valueNumber: value as number };
    case "SINGLE_CHOICE":
    case "FREE_TEXT":
      return { valueText: value as string };
    case "MULTI_CHOICE":
      return { valueJson: value as string[] };
  }
}
