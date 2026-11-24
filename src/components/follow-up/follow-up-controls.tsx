"use client";

import { useState } from "react";
import { PhoneCall, UserCheck } from "lucide-react";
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
import { decideLostToFollowUpAction, resolveAbsenceCheckAction } from "@/modules/follow-up/actions";

/** One-click answer after an absence (meeting idea of 19/11). */
export function AbsenceCheckButtons({
  checkId,
  patientName,
}: {
  checkId: string;
  patientName: string;
}) {
  const { pending, run } = useServerAction();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        disabled={pending}
        aria-label={`${patientName} est toujours dans le parcours`}
        onClick={() => run(() => resolveAbsenceCheckAction(checkId, "TOUJOURS_SUIVI"))}
      >
        <UserCheck aria-hidden />
        Toujours suivi
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={`Faire rappeler ${patientName}`}
        onClick={() => run(() => resolveAbsenceCheckAction(checkId, "A_RAPPELER"))}
      >
        <PhoneCall aria-hidden />À rappeler
      </Button>
    </div>
  );
}

/** The coordinator's decision on a « perdu de vue » alert. */
export function LostDecision({
  pathwayId,
  patientName,
}: {
  pathwayId: string;
  patientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, run } = useServerAction();
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        aria-label={`Maintenir ${patientName} dans le parcours`}
        onClick={() => run(() => decideLostToFollowUpAction(pathwayId, { decision: "MAINTENIR" }))}
      >
        Maintenir dans le parcours
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) setReason("");
        }}
      >
        <DialogTrigger asChild>
          <Button size="sm" variant="ghost" aria-label={`Déclarer ${patientName} perdu de vue`}>
            Perdu de vue
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Déclarer {patientName} perdu de vue</DialogTitle>
            <DialogDescription>
              Le parcours sera clos. Le dossier et son historique restent consultables.
            </DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              run(
                () => decideLostToFollowUpAction(pathwayId, { decision: "PERDU_DE_VUE", reason }),
                () => setOpen(false),
              );
            }}
          >
            <FormField id="lost-reason" label="Motif" required>
              <Textarea
                id="lost-reason"
                rows={2}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" variant="destructive" disabled={pending}>
                Clore le parcours
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
