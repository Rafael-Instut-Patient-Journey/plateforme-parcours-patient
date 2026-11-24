import type {
  AssignmentStatus,
  Dimension,
  QuestionType,
  QuestionnaireCategory,
  QuestionnaireStatus,
} from "@/generated/prisma/enums";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  LIKERT_5: "Échelle de satisfaction (1 à 5)",
  NPS_0_10: "Recommandation (0 à 10)",
  SINGLE_CHOICE: "Choix unique",
  MULTI_CHOICE: "Choix multiples",
  FREE_TEXT: "Texte libre",
};

export const QUESTION_TYPES = Object.keys(QUESTION_TYPE_LABELS) as QuestionType[];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  WELCOME: "Accueil",
  WAITING: "Attente",
  LISTENING: "Écoute",
  INFORMATION: "Information",
  COORDINATION: "Coordination",
  ACCESSIBILITY: "Accessibilité",
  SUPPORT: "Soutien",
};

export const DIMENSIONS = Object.keys(DIMENSION_LABELS) as Dimension[];

export const LIKERT_LABELS: Record<number, string> = {
  1: "Très insatisfait",
  2: "Plutôt insatisfait",
  3: "Mitigé",
  4: "Plutôt satisfait",
  5: "Très satisfait",
};

/**
 * Label of a 1-5 answer: the question's own five anchors when it has them
 * (quality-of-life scales), otherwise the satisfaction scale.
 */
export function likertLabel(question: { options: readonly string[] }, score: number): string {
  return question.options.length === 5 ? question.options[score - 1] : LIKERT_LABELS[score];
}

export const QUESTIONNAIRE_CATEGORY_LABELS: Record<QuestionnaireCategory, string> = {
  SATISFACTION: "Satisfaction",
  QUALITE_DE_VIE: "Qualité de vie",
  PSYCHOLOGIQUE: "Bien-être psychologique",
};

export const QUESTIONNAIRE_CATEGORIES = Object.keys(
  QUESTIONNAIRE_CATEGORY_LABELS,
) as QuestionnaireCategory[];

export const QUESTIONNAIRE_STATUS_LABELS: Record<QuestionnaireStatus, string> = {
  DRAFT: "Brouillon",
  PUBLISHED: "Publié",
};

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  PENDING: "À remplir",
  COMPLETED: "Complété",
};

export const isChoiceType = (type: QuestionType) =>
  type === "SINGLE_CHOICE" || type === "MULTI_CHOICE";
