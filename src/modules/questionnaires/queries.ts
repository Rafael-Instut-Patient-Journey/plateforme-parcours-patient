import "server-only";
import type { Dimension, Institute, QuestionType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { patientAttributionSelect } from "@/modules/patients/selects";

/**
 * Read-only facts for the dashboard module (no patient identity), from
 * satisfaction surveys only (clinical evaluations never feed the dashboard).
 * A response is attributed to the practitioner of the linked appointment, if any.
 */
export type ResponseFact = {
  responseId: string;
  submittedAt: Date;
  institute: Institute;
  doctorId: string | null;
  questionnaireTitle: string;
  answers: {
    type: QuestionType;
    dimension: Dimension | null;
    valueNumber: number | null;
    valueText: string | null;
  }[];
};

export type AssignmentFact = {
  sentAt: Date;
  completed: boolean;
  institute: Institute;
  doctorId: string | null;
};

export async function responseFacts(range: { from: Date; to: Date }): Promise<ResponseFact[]> {
  const rows = await db.response.findMany({
    where: {
      submittedAt: { gte: range.from, lt: range.to },
      assignment: { questionnaire: { category: "SATISFACTION" } },
    },
    orderBy: { submittedAt: "asc" },
    select: {
      id: true,
      submittedAt: true,
      assignment: {
        select: {
          questionnaire: { select: { title: true } },
          appointment: { select: { doctorId: true } },
          patient: { select: patientAttributionSelect },
        },
      },
      answers: {
        select: {
          valueNumber: true,
          valueText: true,
          question: { select: { type: true, dimension: true } },
        },
      },
    },
  });
  return rows.map((row) => ({
    responseId: row.id,
    submittedAt: row.submittedAt,
    institute: row.assignment.patient.institute,
    doctorId: row.assignment.appointment?.doctorId ?? null,
    questionnaireTitle: row.assignment.questionnaire.title,
    answers: row.answers.map((a) => ({
      type: a.question.type,
      dimension: a.question.dimension,
      valueNumber: a.valueNumber,
      valueText: a.valueText,
    })),
  }));
}

export async function assignmentFacts(range: { from: Date; to: Date }): Promise<AssignmentFact[]> {
  const rows = await db.questionnaireAssignment.findMany({
    where: {
      sentAt: { gte: range.from, lt: range.to },
      questionnaire: { category: "SATISFACTION" },
    },
    select: {
      sentAt: true,
      status: true,
      appointment: { select: { doctorId: true } },
      patient: { select: patientAttributionSelect },
    },
  });
  return rows.map((row) => ({
    sentAt: row.sentAt,
    completed: row.status === "COMPLETED",
    institute: row.patient.institute,
    doctorId: row.appointment?.doctorId ?? null,
  }));
}

// ─── Pathway reviews (internal, used by the pathways module) ─────────────────

/**
 * Sends the published quality-of-life and psychological questionnaires for a
 * coordination review. Not permission-checked: the pathways service did.
 */
export async function assignReviewQuestionnaires(
  patientId: string,
  reviewId: string,
  sentById: string,
  sentAt: Date = new Date(),
): Promise<number> {
  const questionnaires = await db.questionnaire.findMany({
    where: { status: "PUBLISHED", category: { in: ["QUALITE_DE_VIE", "PSYCHOLOGIQUE"] } },
    select: { id: true },
  });
  await db.questionnaireAssignment.createMany({
    data: questionnaires.map((q) => ({
      questionnaireId: q.id,
      patientId,
      reviewId,
      sentById,
      sentAt,
      dueAt: new Date(sentAt.getTime() + 14 * 86_400_000),
    })),
  });
  return questionnaires.length;
}

export type ReviewScoreFact = {
  reviewId: string;
  category: "QUALITE_DE_VIE" | "PSYCHOLOGIQUE";
  submittedAt: Date;
  answers: (number | null)[];
};

/** Completed clinical questionnaires of the given reviews, with their 1-5 answers. */
export async function reviewScoreFacts(reviewIds: readonly string[]): Promise<ReviewScoreFact[]> {
  if (reviewIds.length === 0) return [];
  const rows = await db.questionnaireAssignment.findMany({
    where: {
      reviewId: { in: [...reviewIds] },
      status: "COMPLETED",
      questionnaire: { category: { in: ["QUALITE_DE_VIE", "PSYCHOLOGIQUE"] } },
    },
    select: {
      reviewId: true,
      questionnaire: { select: { category: true } },
      response: {
        select: {
          submittedAt: true,
          answers: { where: { question: { type: "LIKERT_5" } }, select: { valueNumber: true } },
        },
      },
    },
  });
  return rows.flatMap((row) =>
    row.response && row.reviewId
      ? [
          {
            reviewId: row.reviewId,
            category: row.questionnaire.category as ReviewScoreFact["category"],
            submittedAt: row.response.submittedAt,
            answers: row.response.answers.map((a) => a.valueNumber),
          },
        ]
      : [],
  );
}
