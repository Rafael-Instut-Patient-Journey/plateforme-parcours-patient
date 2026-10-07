import "server-only";
import type { Dimension, Institute, QuestionType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { patientAttributionSelect } from "@/modules/patients/selects";

/**
 * Read-only facts for the dashboard module (no patient identity). A response
 * is attributed to the doctor of the linked appointment, otherwise to the
 * patient's referring doctor.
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
    where: { submittedAt: { gte: range.from, lt: range.to } },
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
    doctorId: row.assignment.appointment?.doctorId ?? row.assignment.patient.primaryDoctorId,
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
    where: { sentAt: { gte: range.from, lt: range.to } },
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
    doctorId: row.appointment?.doctorId ?? row.patient.primaryDoctorId,
  }));
}
