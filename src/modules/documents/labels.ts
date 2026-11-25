import type { DocumentKind } from "@/generated/prisma/enums";

export const DOCUMENT_KIND_LABELS: Record<DocumentKind, string> = {
  DOSSIER_INITIAL: "Dossier initial",
  COMPTE_RENDU_EXTERNE: "Compte rendu extérieur",
  BILAN_BIOLOGIQUE: "Bilan biologique",
  IMAGERIE: "Imagerie",
  ORDONNANCE: "Ordonnance",
  AUTRE: "Autre document",
};

export const DOCUMENT_KINDS = Object.keys(DOCUMENT_KIND_LABELS) as DocumentKind[];
