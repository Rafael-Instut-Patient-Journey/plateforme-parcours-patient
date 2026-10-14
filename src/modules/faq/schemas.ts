import { z } from "zod";

export const faqCategorySchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(80, "80 caractères maximum"),
});

export type FaqCategoryInput = z.infer<typeof faqCategorySchema>;

export const faqItemSchema = z.object({
  categoryId: z.string().min(1, "Choisissez une catégorie"),
  question: z.string().trim().min(5, "Question trop courte").max(200, "200 caractères maximum"),
  answer: z.string().trim().min(5, "Réponse trop courte").max(2000, "2 000 caractères maximum"),
  published: z.boolean(),
});

export type FaqItemInput = z.infer<typeof faqItemSchema>;

/** Accent- and case-insensitive text matching for the patient search. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function matchesSearch(item: { question: string; answer: string }, query: string): boolean {
  const terms = normalizeForSearch(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeForSearch(`${item.question} ${item.answer}`);
  return terms.every((term) => haystack.includes(term));
}
