"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import type { Role } from "@/modules/auth/roles";
import { requireRole } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";
import {
  convokeHdj,
  createReferral,
  decideReferral,
  endPathway,
  recordReview,
  scheduleHdj,
  setCareStatus,
  setObjectiveStatus,
} from "./service";

const id = z.string().min(1).max(64);
const STAFF: Role[] = ["COORDINATION", "SECRETARIAT"];

async function run<T>(
  roles: Role[],
  action: (user: CurrentUser) => Promise<T>,
  message: string | ((result: T) => string),
): Promise<ActionResult<T>> {
  const user = await requireRole(...roles);
  try {
    const result = await action(user);
    refresh();
    return {
      ok: true,
      data: result,
      message: typeof message === "string" ? message : message(result),
    };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}

export async function createReferralAction(input: unknown) {
  return run(STAFF, (user) => createReferral(user, input), "Demande enregistrée.");
}

export async function decideReferralAction(referralId: string, input: unknown) {
  return run(
    STAFF,
    (user) => decideReferral(user, id.parse(referralId), input),
    (result) =>
      result.patientId
        ? "Demande acceptée : le parcours est ouvert, l'hôpital de jour est à planifier."
        : "Décision enregistrée.",
  );
}

export async function scheduleHdjAction(pathwayId: string, hdjAt: string) {
  return run(
    STAFF,
    (user) => scheduleHdj(user, id.parse(pathwayId), { hdjAt }),
    "Séance réservée.",
  );
}

export async function convokeHdjAction(pathwayId: string) {
  return run(
    STAFF,
    (user) => convokeHdj(user, id.parse(pathwayId)),
    "Convocation envoyée par e-mail et SMS (envoi simulé).",
  );
}

export async function recordReviewAction(pathwayId: string, input: unknown) {
  return run(
    ["COORDINATION"],
    (user) => recordReview(user, id.parse(pathwayId), input),
    (result) =>
      result.questionnairesSent > 0
        ? `Bilan enregistré. ${result.questionnairesSent} questionnaires envoyés au patient.`
        : "Bilan enregistré.",
  );
}

export async function setObjectiveStatusAction(objectiveId: string, status: string) {
  return run(
    ["COORDINATION"],
    (user) => setObjectiveStatus(user, id.parse(objectiveId), status),
    "Objectif mis à jour.",
  );
}

export async function setCareStatusAction(careId: string, status: string) {
  return run(
    ["COORDINATION"],
    (user) => setCareStatus(user, id.parse(careId), status),
    "Soin mis à jour.",
  );
}

export async function endPathwayAction(pathwayId: string, input: unknown) {
  return run(
    ["COORDINATION"],
    (user) => endPathway(user, id.parse(pathwayId), input),
    "Parcours clos.",
  );
}
