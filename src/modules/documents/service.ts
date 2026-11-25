import "server-only";
import type { DocumentKind } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan } from "@/modules/auth/guards";
import { can } from "@/modules/auth/permissions";
import type { CurrentUser } from "@/modules/auth/types";
import { assertPatientInScope } from "@/modules/patients/service";
import { MAX_DOCUMENT_SIZE, detectFileType, safeFileName } from "./files";
import { documentMetaSchema } from "./schemas";

const documentSelect = {
  id: true,
  kind: true,
  title: true,
  fileName: true,
  mimeType: true,
  size: true,
  createdAt: true,
  uploadedBy: { select: { name: true } },
} as const;

export type DocumentView = {
  id: string;
  kind: DocumentKind;
  title: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: Date;
  uploadedBy: { name: string };
};

/**
 * Documents of a patient (never their content). The care team and the
 * coordination see them all and can open them; the secretariat, which files
 * the documents received, only sees the ones filed by the desk.
 */
export async function listDocuments(
  user: CurrentUser,
  patientId: string,
): Promise<{ documents: DocumentView[]; canOpen: boolean }> {
  const canOpen = can(user.role, "documents:read");
  if (!canOpen) assertCan(user, "documents:upload");
  await assertPatientInScope(user, patientId);
  const documents = await db.patientDocument.findMany({
    where: { patientId, ...(canOpen ? {} : { uploadedBy: { role: "SECRETARIAT" } }) },
    orderBy: { createdAt: "desc" },
    select: documentSelect,
  });
  return { documents, canOpen };
}

export type DocumentUpload = {
  kind: unknown;
  title: unknown;
  fileName: string;
  bytes: Uint8Array;
};

/** Files a PDF or an image in the patient record (type read from the content). */
export async function uploadDocument(user: CurrentUser, patientId: string, upload: DocumentUpload) {
  assertCan(user, "documents:upload");
  await assertPatientInScope(user, patientId, { active: true });
  const meta = documentMetaSchema.parse({ kind: upload.kind, title: upload.title });
  if (upload.bytes.byteLength === 0) throw new BusinessError("Le fichier est vide.");
  if (upload.bytes.byteLength > MAX_DOCUMENT_SIZE) {
    throw new BusinessError("Le fichier dépasse 5 Mo.");
  }
  const type = detectFileType(upload.bytes);
  if (!type) throw new BusinessError("Seuls les fichiers PDF, PNG et JPEG sont acceptés.");
  const created = await db.patientDocument.create({
    data: {
      patientId,
      kind: meta.kind,
      title: meta.title,
      fileName: safeFileName(upload.fileName, type),
      mimeType: type,
      size: upload.bytes.byteLength,
      data: upload.bytes as Uint8Array<ArrayBuffer>,
      uploadedById: user.id,
    },
    select: { id: true },
  });
  await recordAudit(user, "DOCUMENT_UPLOAD", "Patient", patientId);
  return created;
}

/**
 * The content of a document, for the care team and the coordination only.
 * Every opening is written to the patient's access history.
 */
export async function openDocument(user: CurrentUser, documentId: string) {
  assertCan(user, "documents:read");
  const document = await db.patientDocument.findUnique({
    where: { id: documentId },
    select: { patientId: true, fileName: true, mimeType: true, data: true },
  });
  if (!document) throw new NotFoundError("Document introuvable");
  try {
    await assertPatientInScope(user, document.patientId);
  } catch (error) {
    // Out-of-scope documents get the same answer as unknown ones.
    if (error instanceof NotFoundError || error instanceof AccessDeniedError) {
      throw new NotFoundError("Document introuvable");
    }
    throw error;
  }
  await recordAudit(user, "DOCUMENT_VIEW", "Patient", document.patientId);
  return document;
}

/** Internal, for the pathway: patients whose initial file has been received. */
export async function patientsWithInitialFile(patientIds: readonly string[]) {
  const rows = await db.patientDocument.findMany({
    where: { patientId: { in: [...patientIds] }, kind: "DOSSIER_INITIAL" },
    select: { patientId: true },
    distinct: ["patientId"],
  });
  return new Set(rows.map((r) => r.patientId));
}
