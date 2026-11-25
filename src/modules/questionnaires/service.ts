import "server-only";
import { Prisma } from "@/generated/prisma/client";
import type { QuestionnaireCategory } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { appointmentBelongsTo } from "@/modules/appointments/queries";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import { can } from "@/modules/auth/permissions";
import type { CurrentUser } from "@/modules/auth/types";
import { careTeamPatientIds } from "@/modules/care-team/queries";
import { patientSummarySelect } from "@/modules/patients/selects";
import { patientScope } from "@/modules/patients/scope";
import { assertPatientInScope } from "@/modules/patients/service";
import {
  assignInputSchema,
  questionInputSchema,
  questionnaireMetaSchema,
  sanitizeDraft,
  toAnswerColumns,
  validateAnswers,
  type AnswerMap,
  type QuestionForAnswer,
} from "./schemas";
import { QUESTIONNAIRE_CATEGORIES } from "./labels";

// ─── Templates ────────────────────────────────────────────────────────────────

const questionSelect = {
  id: true,
  order: true,
  label: true,
  type: true,
  options: true,
  required: true,
  dimension: true,
} as const;

type QuestionRow = Prisma.QuestionGetPayload<{ select: typeof questionSelect }>;

export type QuestionView = Omit<QuestionRow, "options"> & { options: string[] };

const toQuestionView = (q: QuestionRow): QuestionView => ({
  ...q,
  options: Array.isArray(q.options) ? (q.options as string[]) : [],
});

/** Templates: managers see drafts too, others the published ones. */
const visibleTemplates = (user: CurrentUser): Prisma.QuestionnaireWhereInput =>
  can(user.role, "questionnaires:manage") ? {} : { status: "PUBLISHED" };

/**
 * Categories whose responses a user may read: the secretariat only reads
 * satisfaction surveys; quality-of-life and psychological evaluations are
 * health data, kept for the care team and the coordination (PLAN.md §14.2).
 */
export function readableCategories(user: CurrentUser): QuestionnaireCategory[] {
  return user.role === "SECRETARIAT" ? ["SATISFACTION"] : [...QUESTIONNAIRE_CATEGORIES];
}

export async function listQuestionnaires(user: CurrentUser) {
  assertCan(user, "questionnaires:read");
  const rows = await db.questionnaire.findMany({
    where: visibleTemplates(user),
    orderBy: [{ status: "desc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      category: true,
      publishedAt: true,
      _count: { select: { questions: true, assignments: true } },
    },
  });
  const completed = await db.questionnaireAssignment.groupBy({
    by: ["questionnaireId"],
    where: { status: "COMPLETED" },
    _count: true,
  });
  const completedById = new Map(completed.map((c) => [c.questionnaireId, c._count]));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    category: row.category,
    publishedAt: row.publishedAt,
    questionCount: row._count.questions,
    assignmentCount: row._count.assignments,
    responseCount: completedById.get(row.id) ?? 0,
  }));
}

export async function getQuestionnaire(user: CurrentUser, id: string) {
  assertCan(user, "questionnaires:read");
  const questionnaire = await db.questionnaire.findFirst({
    where: { AND: [visibleTemplates(user), { id }] },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      category: true,
      publishedAt: true,
      createdAt: true,
      questions: { orderBy: { order: "asc" }, select: questionSelect },
    },
  });
  if (!questionnaire) return null;
  return { ...questionnaire, questions: questionnaire.questions.map(toQuestionView) };
}

export type QuestionnaireDetail = NonNullable<Awaited<ReturnType<typeof getQuestionnaire>>>;

/** Questions can only change while the questionnaire is a draft (answers stay consistent). */
async function assertDraft(questionnaireId: string) {
  const q = await db.questionnaire.findUnique({
    where: { id: questionnaireId },
    select: { status: true },
  });
  if (!q) throw new NotFoundError("Questionnaire introuvable");
  if (q.status !== "DRAFT") {
    throw new BusinessError("Un questionnaire publié ne peut plus être modifié : dupliquez-le.");
  }
}

export async function createQuestionnaire(user: CurrentUser, raw: unknown) {
  assertCan(user, "questionnaires:manage");
  const input = questionnaireMetaSchema.parse(raw);
  return db.questionnaire.create({
    data: { ...input, createdById: user.id },
    select: { id: true },
  });
}

export async function updateQuestionnaireMeta(user: CurrentUser, id: string, raw: unknown) {
  assertCan(user, "questionnaires:manage");
  await assertDraft(id);
  const input = questionnaireMetaSchema.parse(raw);
  await db.questionnaire.update({ where: { id }, data: input });
}

export async function addQuestion(user: CurrentUser, questionnaireId: string, raw: unknown) {
  assertCan(user, "questionnaires:manage");
  await assertDraft(questionnaireId);
  const input = questionInputSchema.parse(raw);
  const last = await db.question.aggregate({ where: { questionnaireId }, _max: { order: true } });
  return db.question.create({
    data: { ...input, questionnaireId, order: (last._max.order ?? 0) + 1 },
    select: { id: true },
  });
}

async function draftQuestion(questionId: string) {
  const question = await db.question.findUnique({
    where: { id: questionId },
    select: { id: true, order: true, questionnaireId: true },
  });
  if (!question) throw new NotFoundError("Question introuvable");
  await assertDraft(question.questionnaireId);
  return question;
}

export async function updateQuestion(user: CurrentUser, questionId: string, raw: unknown) {
  assertCan(user, "questionnaires:manage");
  await draftQuestion(questionId);
  const input = questionInputSchema.parse(raw);
  await db.question.update({ where: { id: questionId }, data: input });
}

export async function deleteQuestion(user: CurrentUser, questionId: string) {
  assertCan(user, "questionnaires:manage");
  const question = await draftQuestion(questionId);
  await db.$transaction(async (tx) => {
    await tx.question.delete({ where: { id: questionId } });
    // Keep orders contiguous (1..n).
    const rest = await tx.question.findMany({
      where: { questionnaireId: question.questionnaireId },
      orderBy: { order: "asc" },
      select: { id: true },
    });
    for (const [index, q] of rest.entries()) {
      await tx.question.update({ where: { id: q.id }, data: { order: -(index + 1) } });
    }
    for (const [index, q] of rest.entries()) {
      await tx.question.update({ where: { id: q.id }, data: { order: index + 1 } });
    }
  });
}

export async function moveQuestion(
  user: CurrentUser,
  questionId: string,
  direction: "up" | "down",
) {
  assertCan(user, "questionnaires:manage");
  const question = await draftQuestion(questionId);
  const neighbour = await db.question.findFirst({
    where: {
      questionnaireId: question.questionnaireId,
      order: direction === "up" ? { lt: question.order } : { gt: question.order },
    },
    orderBy: { order: direction === "up" ? "desc" : "asc" },
    select: { id: true, order: true },
  });
  if (!neighbour) return;
  // Swap through a temporary order to respect the (questionnaireId, order) unique index.
  await db.$transaction([
    db.question.update({ where: { id: question.id }, data: { order: -1 } }),
    db.question.update({ where: { id: neighbour.id }, data: { order: question.order } }),
    db.question.update({ where: { id: question.id }, data: { order: neighbour.order } }),
  ]);
}

export async function publishQuestionnaire(user: CurrentUser, id: string) {
  assertCan(user, "questionnaires:manage");
  await assertDraft(id);
  const count = await db.question.count({ where: { questionnaireId: id } });
  if (count === 0) throw new BusinessError("Ajoutez au moins une question avant de publier.");
  await db.questionnaire.update({
    where: { id },
    data: { status: "PUBLISHED", publishedAt: new Date() },
  });
  await recordAudit(user, "QUESTIONNAIRE_PUBLISH", "Questionnaire", id);
}

export async function duplicateQuestionnaire(user: CurrentUser, id: string) {
  assertCan(user, "questionnaires:manage");
  const source = await getQuestionnaire(user, id);
  if (!source) throw new NotFoundError("Questionnaire introuvable");
  return db.questionnaire.create({
    data: {
      title: `${source.title} (copie)`,
      description: source.description,
      createdById: user.id,
      questions: {
        create: source.questions.map((q) => ({
          order: q.order,
          label: q.label,
          type: q.type,
          options: q.options,
          required: q.required,
          dimension: q.dimension,
        })),
      },
    },
    select: { id: true },
  });
}

// ─── Assignments ──────────────────────────────────────────────────────────────

/**
 * Sends a published questionnaire to patients (simulated: one row per patient).
 * Doctors may only send to their own patients. A patient who already has the
 * same questionnaire pending is skipped.
 */
export async function assignQuestionnaire(user: CurrentUser, raw: unknown) {
  assertCan(user, "questionnaires:assign");
  const input = assignInputSchema.parse(raw);
  const questionnaire = await db.questionnaire.findUnique({
    where: { id: input.questionnaireId },
    select: { status: true },
  });
  if (!questionnaire) throw new NotFoundError("Questionnaire introuvable");
  if (questionnaire.status !== "PUBLISHED") {
    throw new BusinessError("Seul un questionnaire publié peut être envoyé.");
  }

  const patientIds = [...new Set(input.patientIds)];
  for (const patientId of patientIds) {
    await assertPatientInScope(user, patientId, { active: true });
  }
  if (input.appointmentId) {
    if (
      patientIds.length !== 1 ||
      !(await appointmentBelongsTo(input.appointmentId, patientIds[0]))
    ) {
      throw new BusinessError("Rendez-vous introuvable pour ce patient");
    }
  }

  const pending = await db.questionnaireAssignment.findMany({
    where: {
      questionnaireId: input.questionnaireId,
      patientId: { in: patientIds },
      status: "PENDING",
    },
    select: { patientId: true },
  });
  const skip = new Set(pending.map((p) => p.patientId));
  const targets = patientIds.filter((id) => !skip.has(id));
  const sentAt = new Date();
  await db.questionnaireAssignment.createMany({
    data: targets.map((patientId) => ({
      questionnaireId: input.questionnaireId,
      patientId,
      appointmentId: input.appointmentId ?? null,
      sentById: user.id,
      sentAt,
      dueAt: new Date(sentAt.getTime() + 14 * 86_400_000),
    })),
  });
  for (const patientId of targets) {
    await recordAudit(user, "QUESTIONNAIRE_SEND", "Patient", patientId);
  }
  return { created: targets.length, skipped: skip.size };
}

export async function listPatientAssignments(user: CurrentUser, patientId: string) {
  if (user.role === "PATIENT") {
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
  } else {
    assertCan(user, "responses:read");
    await assertPatientInScope(user, patientId);
  }
  const rows = await db.questionnaireAssignment.findMany({
    where: { patientId, questionnaire: { category: { in: readableCategories(user) } } },
    orderBy: { sentAt: "desc" },
    select: {
      id: true,
      status: true,
      sentAt: true,
      dueAt: true,
      draftUpdatedAt: true,
      questionnaire: { select: { id: true, title: true, description: true } },
      response: { select: { submittedAt: true } },
      sentBy: { select: { name: true } },
      draftAnswers: true,
    },
  });
  return rows.map(({ draftAnswers, ...row }) => ({ ...row, hasDraft: draftAnswers !== null }));
}

export type AssignmentListItem = Awaited<ReturnType<typeof listPatientAssignments>>[number];

/** The patient's own assignments (patient space). */
export async function listOwnAssignments(user: CurrentUser) {
  assertCan(user, "questionnaires:answer");
  return listPatientAssignments(user, ownPatientId(user));
}

// ─── Answering (patient) ──────────────────────────────────────────────────────

async function ownPendingAssignment(user: CurrentUser, assignmentId: string) {
  assertCan(user, "questionnaires:answer");
  const assignment = await db.questionnaireAssignment.findFirst({
    // Scoped by the session's patient: another patient's id behaves like an unknown id.
    where: { id: assignmentId, patientId: ownPatientId(user) },
    select: {
      id: true,
      status: true,
      draftAnswers: true,
      questionnaire: {
        select: {
          id: true,
          title: true,
          description: true,
          questions: { orderBy: { order: "asc" }, select: questionSelect },
        },
      },
    },
  });
  if (!assignment) throw new NotFoundError("Questionnaire introuvable");
  const questions = assignment.questionnaire.questions.map(toQuestionView);
  return { ...assignment, questions };
}

export async function getAssignmentForAnswering(user: CurrentUser, assignmentId: string) {
  const assignment = await ownPendingAssignment(user, assignmentId);
  return {
    id: assignment.id,
    status: assignment.status,
    title: assignment.questionnaire.title,
    description: assignment.questionnaire.description,
    questions: assignment.questions,
    draft: sanitizeDraft(assignment.questions, assignment.draftAnswers),
  };
}

export async function saveDraft(user: CurrentUser, assignmentId: string, draft: unknown) {
  const assignment = await ownPendingAssignment(user, assignmentId);
  if (assignment.status !== "PENDING")
    throw new ConflictError("Ce questionnaire est déjà complété.");
  const clean = sanitizeDraft(assignment.questions, draft);
  await db.questionnaireAssignment.update({
    where: { id: assignmentId },
    data: { draftAnswers: clean, draftUpdatedAt: new Date() },
  });
}

export async function submitResponse(user: CurrentUser, assignmentId: string, answers: unknown) {
  const assignment = await ownPendingAssignment(user, assignmentId);
  if (assignment.status !== "PENDING")
    throw new ConflictError("Ce questionnaire est déjà complété.");
  const result = validateAnswers(assignment.questions as QuestionForAnswer[], answers);
  if (!result.ok) throw new BusinessError(result.message);

  const types = new Map(assignment.questions.map((q) => [q.id, q.type]));
  await db.$transaction(async (tx) => {
    const updated = await tx.questionnaireAssignment.updateMany({
      where: { id: assignmentId, status: "PENDING" },
      data: { status: "COMPLETED", draftAnswers: Prisma.DbNull, draftUpdatedAt: null },
    });
    if (updated.count !== 1) throw new ConflictError("Ce questionnaire est déjà complété.");
    await tx.response.create({
      data: {
        assignmentId,
        answers: {
          create: Object.entries(result.answers satisfies AnswerMap).map(([questionId, value]) => ({
            questionId,
            ...toAnswerColumns(types.get(questionId)!, value),
          })),
        },
      },
    });
  });
  await recordAudit(user, "RESPONSE_SUBMIT", "Patient", ownPatientId(user));
}

// ─── Responses (staff) ────────────────────────────────────────────────────────

const responseSelect = {
  id: true,
  patientId: true,
  sentAt: true,
  patient: { select: patientSummarySelect },
  questionnaire: {
    select: {
      id: true,
      title: true,
      category: true,
      questions: { orderBy: { order: "asc" }, select: questionSelect },
    },
  },
  response: {
    select: {
      submittedAt: true,
      answers: {
        select: { questionId: true, valueNumber: true, valueText: true, valueJson: true },
      },
    },
  },
} as const;

type ResponseRow = Prisma.QuestionnaireAssignmentGetPayload<{ select: typeof responseSelect }>;

function toResponseDetail(
  assignment: ResponseRow & { response: NonNullable<ResponseRow["response"]> },
) {
  const byQuestion = new Map(assignment.response.answers.map((a) => [a.questionId, a]));
  return {
    id: assignment.id,
    patient: assignment.patient,
    questionnaire: {
      id: assignment.questionnaire.id,
      title: assignment.questionnaire.title,
      category: assignment.questionnaire.category,
    },
    sentAt: assignment.sentAt,
    submittedAt: assignment.response.submittedAt,
    items: assignment.questionnaire.questions.map((q) => {
      const answer = byQuestion.get(q.id);
      return {
        question: toQuestionView(q),
        valueNumber: answer?.valueNumber ?? null,
        valueText: answer?.valueText ?? null,
        valueJson: Array.isArray(answer?.valueJson) ? (answer.valueJson as string[]) : null,
      };
    }),
  };
}

/** One completed response with its answers (secretariat: all; doctor: own patients). */
export async function getResponse(user: CurrentUser, assignmentId: string) {
  assertCan(user, "responses:read");
  const assignment = await db.questionnaireAssignment.findUnique({
    where: { id: assignmentId },
    select: responseSelect,
  });
  if (!assignment) return null;
  await assertPatientInScope(user, assignment.patientId);
  const { response } = assignment;
  if (!response) return null;
  // Health questionnaires are not readable by the secretariat: same answer as unknown.
  if (!readableCategories(user).includes(assignment.questionnaire.category)) return null;
  await recordAudit(user, "RESPONSE_VIEW", "Patient", assignment.patientId);
  return toResponseDetail({ ...assignment, response });
}

/**
 * Every completed response of one patient, newest first, with answers.
 * Not audited here: the only caller (the patient report) audits the whole report.
 */
export async function listPatientResponses(user: CurrentUser, patientId: string) {
  assertCan(user, "responses:read");
  await assertPatientInScope(user, patientId);
  const rows = await db.questionnaireAssignment.findMany({
    where: {
      patientId,
      status: "COMPLETED",
      response: { isNot: null },
      questionnaire: { category: { in: readableCategories(user) } },
    },
    orderBy: { response: { submittedAt: "desc" } },
    select: responseSelect,
  });
  return rows.flatMap(({ response, ...row }) =>
    response ? [toResponseDetail({ ...row, response })] : [],
  );
}

export type ResponseDetail = NonNullable<Awaited<ReturnType<typeof getResponse>>>;

/** Latest responses to a questionnaire (secretariat, coordination: everyone; soignant: care team). */
export async function listResponses(user: CurrentUser, questionnaireId: string, take = 50) {
  assertCan(user, "responses:read");
  const where: Prisma.QuestionnaireAssignmentWhereInput = {
    questionnaireId,
    status: "COMPLETED",
    questionnaire: { category: { in: readableCategories(user) } },
    ...(user.role === "SOIGNANT"
      ? { patient: patientScope(user, await careTeamPatientIds(user.id)) }
      : {}),
  };
  const [total, rows] = await Promise.all([
    db.questionnaireAssignment.count({ where }),
    db.questionnaireAssignment.findMany({
      where,
      orderBy: { response: { submittedAt: "desc" } },
      take,
      select: {
        id: true,
        patient: { select: patientSummarySelect },
        response: { select: { submittedAt: true } },
      },
    }),
  ]);
  return {
    total,
    items: rows.map((row) => ({
      assignmentId: row.id,
      patient: row.patient,
      submittedAt: row.response!.submittedAt,
    })),
  };
}

/** Published questionnaires that can be sent (pickers). */
export async function listSendableQuestionnaires(user: CurrentUser) {
  assertCan(user, "questionnaires:assign");
  return db.questionnaire.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { title: "asc" },
    select: { id: true, title: true },
  });
}
