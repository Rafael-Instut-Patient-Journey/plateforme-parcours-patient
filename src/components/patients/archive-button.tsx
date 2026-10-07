"use client";

import { useState } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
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
import { useServerAction } from "@/hooks/use-action";
import { setPatientArchivedAction } from "@/modules/patients/actions";

export function ArchiveButton({
  patientId,
  patientName,
  archived,
}: {
  patientId: string;
  patientName: string;
  archived: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();

  if (archived) {
    return (
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => run(() => setPatientArchivedAction(patientId, false))}
      >
        <ArchiveRestore aria-hidden />
        Restaurer
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Archive aria-hidden />
          Archiver
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archiver {patientName} ?</DialogTitle>
          <DialogDescription>
            Le dossier n&apos;apparaîtra plus dans la liste des patients actifs. Son historique est
            conservé et il pourra être restauré à tout moment.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              run(
                () => setPatientArchivedAction(patientId, true),
                () => setOpen(false),
              )
            }
          >
            Archiver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
