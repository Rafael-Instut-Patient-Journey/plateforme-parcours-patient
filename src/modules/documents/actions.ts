"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { uploadDocument } from "./service";

const id = z.string().min(1).max(64);

/** Receives the upload form (kind, title, file) as multipart form data. */
export async function uploadDocumentAction(
  patientId: string,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireRole("SOIGNANT", "COORDINATION", "SECRETARIAT");
  try {
    const file = formData.get("file");
    if (!(file instanceof File)) return { ok: false, error: "Choisissez un fichier." };
    await uploadDocument(user, id.parse(patientId), {
      kind: formData.get("kind"),
      title: formData.get("title"),
      fileName: file.name,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    refresh();
    return { ok: true, message: "Document déposé dans le dossier." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}
