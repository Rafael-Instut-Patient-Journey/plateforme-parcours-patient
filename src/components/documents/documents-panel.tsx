import { ExternalLink, FileText, FileWarning, Image as ImageIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { formatFileSize } from "@/modules/documents/files";
import { DOCUMENT_KIND_LABELS } from "@/modules/documents/labels";
import type { DocumentView } from "@/modules/documents/service";

/**
 * The documents of a patient record. The open link is shown only to the
 * profiles allowed to read them (care team, coordination).
 */
export function DocumentsPanel({
  documents,
  canOpen,
  action,
  showInitialFileStatus = true,
}: {
  documents: DocumentView[];
  canOpen: boolean;
  action?: React.ReactNode;
  showInitialFileStatus?: boolean;
}) {
  const initialFile = documents.find((d) => d.kind === "DOSSIER_INITIAL");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {showInitialFileStatus ? (
          initialFile ? (
            <p className="text-sm">
              <span className="font-medium">Dossier initial reçu</span>{" "}
              <span className="text-muted-foreground">
                le {formatDateTime(initialFile.createdAt)}
              </span>
            </p>
          ) : (
            <p className="text-warning flex items-center gap-1.5 text-sm font-medium">
              <FileWarning className="size-4" aria-hidden />
              Dossier initial non reçu
            </p>
          )
        ) : (
          <span />
        )}
        {action}
      </div>
      {documents.length === 0 ? (
        <EmptyState compact icon={FileText} title="Aucun document dans le dossier" />
      ) : (
        <ul className="divide-y rounded-xl border">
          {documents.map((document) => {
            const Icon = document.mimeType === "application/pdf" ? FileText : ImageIcon;
            return (
              <li key={document.id} className="flex flex-wrap items-center gap-3 p-3">
                <Icon className="text-muted-foreground size-5 shrink-0" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {document.title}
                    <Badge variant="secondary" className="rounded-md font-normal">
                      {DOCUMENT_KIND_LABELS[document.kind]}
                    </Badge>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Déposé le {formatDateTime(document.createdAt)} par {document.uploadedBy.name} ·{" "}
                    {formatFileSize(document.size)}
                  </p>
                </div>
                {canOpen ? (
                  <Button asChild size="sm" variant="ghost">
                    <a
                      href={`/api/documents/${document.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Ouvrir ${document.title}`}
                    >
                      <ExternalLink aria-hidden />
                      Ouvrir
                    </a>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
