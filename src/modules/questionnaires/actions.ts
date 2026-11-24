"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";
import type { Role } from "@/modules/auth/roles";
import {
  addQuestion,
  assignQuestionnaire,
  createQuestionnaire,
  deleteQuestion,
  duplicateQuestionnaire,
  moveQuestion,
  publishQuestionnaire,
  saveDraft,
  submitResponse,
  updateQuestion,
  updateQuestionnaireMeta,
} from "./service";

const id = z.string().min(1).max(64);

async function run<T>(
  roles: Role[],
  work: (user: CurrentUser) => Promise<T>,
  message?: string | ((result: T) => string),
  options: { refresh?: boolean } = { refresh: true },
): Promise<ActionResult<T>> {
  const user = await requireRole(...roles);
  try {
    const data = await work(user);
    if (options.refresh) refresh();
    return {
      ok: true,
      data,
      message: typeof message === "function" ? message(data) : message,
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}

// ─── Builder (secretariat) ──────────────────────────────────────────────────

export async function createQuestionnaireAction(input: unknown) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => createQuestionnaire(user, input),
    "Questionnaire créé.",
  );
}

export async function updateQuestionnaireMetaAction(questionnaireId: string, input: unknown) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => updateQuestionnaireMeta(user, id.parse(questionnaireId), input),
    "Informations enregistrées.",
  );
}

export async function addQuestionAction(questionnaireId: string, input: unknown) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => addQuestion(user, id.parse(questionnaireId), input),
    "Question ajoutée.",
  );
}

export async function updateQuestionAction(questionId: string, input: unknown) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => updateQuestion(user, id.parse(questionId), input),
    "Question modifiée.",
  );
}

export async function deleteQuestionAction(questionId: string) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => deleteQuestion(user, id.parse(questionId)),
    "Question supprimée.",
  );
}

export async function moveQuestionAction(questionId: string, direction: "up" | "down") {
  return run(["SECRETARIAT", "COORDINATION"], (user) =>
    moveQuestion(user, id.parse(questionId), z.enum(["up", "down"]).parse(direction)),
  );
}

export async function publishQuestionnaireAction(questionnaireId: string) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => publishQuestionnaire(user, id.parse(questionnaireId)),
    "Questionnaire publié : il peut maintenant être envoyé aux patients.",
  );
}

export async function duplicateQuestionnaireAction(questionnaireId: string) {
  return run(
    ["SECRETARIAT", "COORDINATION"],
    (user) => duplicateQuestionnaire(user, id.parse(questionnaireId)),
    "Copie créée en brouillon.",
  );
}

// ─── Sending (secretariat, doctor) ──────────────────────────────────────────

export async function assignQuestionnaireAction(input: unknown) {
  return run(
    ["SECRETARIAT", "COORDINATION", "SOIGNANT"],
    (user) => assignQuestionnaire(user, input),
    ({ created, skipped }) =>
      created === 0
        ? "Aucun envoi : le questionnaire est déjà en attente de réponse."
        : `Questionnaire envoyé à ${created} patient${created > 1 ? "s" : ""} (envoi simulé)` +
          (skipped ? `, ${skipped} déjà en attente.` : "."),
  );
}

// ─── Answering (patient) ────────────────────────────────────────────────────

export async function saveDraftAction(assignmentId: string, draft: unknown) {
  return run(["PATIENT"], (user) => saveDraft(user, id.parse(assignmentId), draft), undefined, {
    refresh: false,
  });
}

export async function submitResponseAction(assignmentId: string, answers: unknown) {
  return run(
    ["PATIENT"],
    (user) => submitResponse(user, id.parse(assignmentId), answers),
    "Merci, vos réponses ont bien été enregistrées.",
    { refresh: false },
  );
}
