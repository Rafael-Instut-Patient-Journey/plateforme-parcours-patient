"use server";

import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { sendMessage } from "./service";

const id = z.string().min(1).max(64);

/** The patient writes in their own thread; a member of the team in the patient's. */
export async function sendMessageAction(input: unknown, patientId?: string): Promise<ActionResult> {
  const user = await requireRole("PATIENT", "SOIGNANT", "COORDINATION");
  try {
    await sendMessage(user, input, patientId === undefined ? undefined : id.parse(patientId));
    return { ok: true, message: "Message envoyé." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}
