"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { recordCharter } from "./service";

export async function recordCharterAction(
  patientId: string,
  input: unknown,
): Promise<ActionResult> {
  const user = await requireRole("COORDINATION");
  try {
    await recordCharter(user, z.string().min(1).max(64).parse(patientId), input);
    refresh();
    return { ok: true, message: "Charte enregistrée." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}
