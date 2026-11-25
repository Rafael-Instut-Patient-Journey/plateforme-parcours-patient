"use client";

import { useState } from "react";
import { Gavel, Plus, Trash2 } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import {
  addRctItemAction,
  recordRctDecisionAction,
  removeRctItemAction,
} from "@/modules/rct/actions";

const selectClass =
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/** Puts a patient (sharing consent given) on the agenda of the next meeting. */
export function AddRctItemDialog({
  candidates,
  meetingLabel,
}: {
  candidates: { id: string; firstName: string; lastName: string }[];
  meetingLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [reason, setReason] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setPatientId("");
          setReason("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden />
          Inscrire un patient
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Inscrire un patient — {meetingLabel}</DialogTitle>
          <DialogDescription>
            Seuls les patients ayant consenti au partage de leurs comptes rendus peuvent être
            présentés en concertation.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => addRctItemAction({ patientId, reason }),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="rct-patient" label="Patient" required>
            <select
              id="rct-patient"
              className={selectClass}
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
            >
              <option value="">Choisir un patient</option>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName.toUpperCase()} {p.firstName}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="rct-reason" label="Question posée à l'équipe" required>
            <Textarea
              id="rct-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex. Adapter le programme d'activité physique à la reprise de la chimiothérapie ?"
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending || !patientId}>
              Inscrire
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Records the decision taken for one patient of the agenda. */
export function RctDecisionDialog({
  itemId,
  patientName,
}: {
  itemId: string;
  patientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDecision("");
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`Saisir la décision pour ${patientName}`}>
          <Gavel aria-hidden />
          Saisir la décision
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Décision de concertation — {patientName}</DialogTitle>
          <DialogDescription>
            Elle apparaît dans le dossier du patient, pour toute son équipe de soin.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => recordRctDecisionAction(itemId, { decision }),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="rct-decision" label="Décision" required>
            <Textarea
              id="rct-decision"
              rows={4}
              value={decision}
              onChange={(e) => setDecision(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer la décision
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RemoveRctItemButton({
  itemId,
  patientName,
}: {
  itemId: string;
  patientName: string;
}) {
  const { pending, run } = useServerAction();
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={pending}
      aria-label={`Retirer ${patientName} de l'ordre du jour`}
      onClick={() => run(() => removeRctItemAction(itemId))}
    >
      <Trash2 aria-hidden />
      Retirer
    </Button>
  );
}
