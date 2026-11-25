"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { DocumentKind } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import { uploadDocumentAction } from "@/modules/documents/actions";
import { ACCEPT_ATTRIBUTE, MAX_DOCUMENT_SIZE } from "@/modules/documents/files";
import { DOCUMENT_KINDS, DOCUMENT_KIND_LABELS } from "@/modules/documents/labels";

const selectClass =
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** Files a PDF or an image (scan, photo) in the patient record. */
export function UploadDocumentDialog({
  patientId,
  patientName,
  defaultKind = "COMPTE_RENDU_EXTERNE",
}: {
  patientId: string;
  patientName: string;
  defaultKind?: DocumentKind;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const { pending, run } = useServerAction();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <Upload aria-hidden />
          Déposer un document
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Déposer un document — {patientName}</DialogTitle>
          <DialogDescription>
            PDF, PNG ou JPEG, 5 Mo maximum. Chaque consultation du document est tracée.
          </DialogDescription>
        </DialogHeader>
        <form
          ref={formRef}
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const file = data.get("file");
            if (!(file instanceof File) || file.size === 0) {
              setError("Choisissez un fichier.");
              return;
            }
            if (file.size > MAX_DOCUMENT_SIZE) {
              setError("Le fichier dépasse 5 Mo.");
              return;
            }
            setError(null);
            run(
              () => uploadDocumentAction(patientId, data),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="document-kind" label="Type de document" required>
            <select
              id="document-kind"
              name="kind"
              defaultValue={defaultKind}
              className={selectClass}
            >
              {DOCUMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {DOCUMENT_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="document-title" label="Titre" required>
            <Input
              id="document-title"
              name="title"
              required
              maxLength={120}
              placeholder="Ex. Bilan sanguin du 12 novembre"
            />
          </FormField>
          <FormField id="document-file" label="Fichier" required error={error ?? undefined}>
            <Input
              id="document-file"
              name="file"
              type="file"
              required
              accept={ACCEPT_ATTRIBUTE}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "document-file-error" : undefined}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Envoi…" : "Déposer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
