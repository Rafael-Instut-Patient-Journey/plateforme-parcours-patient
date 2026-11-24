"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { addMeasure, addNote } from "./service";

const id = z.string().min(1).max(64);

function invalid(error: unknown): ActionResult | null {
  return error instanceof z.ZodError
    ? { ok: false, error: error.issues[0]?.message ?? "Données invalides." }
    : null;
}

export async function addMeasureAction(patientId: string, input: unknown): Promise<ActionResult> {
  const user = await requireRole("SOIGNANT", "COORDINATION");
  try {
    await addMeasure(user, id.parse(patientId), input);
    refresh();
    return { ok: true, message: "Mesure enregistrée." };
  } catch (error) {
    return invalid(error) ?? toActionError(error);
  }
}

export async function addNoteAction(patientId: string, input: unknown): Promise<ActionResult> {
  const user = await requireRole("SOIGNANT", "COORDINATION");
  try {
    await addNote(user, id.parse(patientId), input);
    refresh();
    return { ok: true, message: "Note de consultation enregistrée." };
  } catch (error) {
    return invalid(error) ?? toActionError(error);
  }
}
