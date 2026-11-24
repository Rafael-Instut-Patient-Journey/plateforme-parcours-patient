"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { createPatient, setPatientArchived, updatePatient } from "./service";

function invalid(error: unknown): ActionResult<never> | null {
  return error instanceof z.ZodError
    ? { ok: false, error: error.issues[0]?.message ?? "Données invalides." }
    : null;
}

export async function createPatientAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireRole("SECRETARIAT", "COORDINATION");
  try {
    const { id } = await createPatient(user, input);
    return { ok: true, data: { id }, message: "Patient créé." };
  } catch (error) {
    return invalid(error) ?? toActionError(error);
  }
}

export async function updatePatientAction(id: string, input: unknown): Promise<ActionResult> {
  const user = await requireRole("SECRETARIAT", "COORDINATION", "SOIGNANT");
  try {
    await updatePatient(user, z.string().min(1).parse(id), input);
    refresh();
    return { ok: true, message: "Fiche mise à jour." };
  } catch (error) {
    return invalid(error) ?? toActionError(error);
  }
}

export async function setPatientArchivedAction(
  id: string,
  archived: boolean,
): Promise<ActionResult> {
  const user = await requireRole("SECRETARIAT");
  try {
    await setPatientArchived(user, z.string().min(1).parse(id), archived);
    refresh();
    return { ok: true, message: archived ? "Patient archivé." : "Patient restauré." };
  } catch (error) {
    return invalid(error) ?? toActionError(error);
  }
}
