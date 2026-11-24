"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import type { Role } from "@/modules/auth/roles";
import { requireRole } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";
import {
  addRecallAttempt,
  createRecall,
  decideLostToFollowUp,
  resolveAbsenceCheck,
  resolveRecall,
} from "./service";

const id = z.string().min(1).max(64);
const DESK: Role[] = ["COORDINATION", "SECRETARIAT"];

async function run(
  roles: Role[],
  action: (user: CurrentUser) => Promise<unknown>,
  message: string,
): Promise<ActionResult> {
  const user = await requireRole(...roles);
  try {
    await action(user);
    refresh();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}

export async function resolveAbsenceCheckAction(checkId: string, resolution: string) {
  return run(
    ["SOIGNANT", "COORDINATION"],
    (user) => resolveAbsenceCheck(user, id.parse(checkId), resolution),
    resolution === "A_RAPPELER"
      ? "Patient ajouté à la liste à rappeler."
      : "C'est noté : le patient reste dans le parcours.",
  );
}

export async function createRecallAction(input: unknown) {
  return run(DESK, (user) => createRecall(user, input), "Patient ajouté à la liste à rappeler.");
}

export async function addRecallAttemptAction(entryId: string, input: unknown) {
  return run(DESK, (user) => addRecallAttempt(user, id.parse(entryId), input), "Tentative notée.");
}

export async function resolveRecallAction(entryId: string, input: unknown) {
  return run(DESK, (user) => resolveRecall(user, id.parse(entryId), input), "Rappel clos.");
}

export async function decideLostToFollowUpAction(pathwayId: string, input: unknown) {
  return run(
    ["COORDINATION"],
    (user) => decideLostToFollowUp(user, id.parse(pathwayId), input),
    (input as { decision?: string })?.decision === "PERDU_DE_VUE"
      ? "Parcours clos : patient perdu de vue."
      : "Le patient reste dans le parcours.",
  );
}
