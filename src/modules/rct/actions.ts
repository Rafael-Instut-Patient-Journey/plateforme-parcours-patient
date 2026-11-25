"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";
import { addRctItem, recordRctDecision, removeRctItem } from "./service";

const id = z.string().min(1).max(64);

async function run(
  work: (user: CurrentUser) => Promise<unknown>,
  message: string,
): Promise<ActionResult> {
  const user = await requireRole("SOIGNANT", "COORDINATION");
  try {
    await work(user);
    refresh();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}

export async function addRctItemAction(input: unknown) {
  return run((user) => addRctItem(user, input), "Patient inscrit à l'ordre du jour.");
}

export async function removeRctItemAction(itemId: string) {
  return run((user) => removeRctItem(user, id.parse(itemId)), "Inscription retirée.");
}

export async function recordRctDecisionAction(itemId: string, input: unknown) {
  return run((user) => recordRctDecision(user, id.parse(itemId), input), "Décision enregistrée.");
}
