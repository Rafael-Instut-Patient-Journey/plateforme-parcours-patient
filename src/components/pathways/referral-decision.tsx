"use client";

import { useState } from "react";
import { Check, Scale, X } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import { decideReferralAction } from "@/modules/pathways/actions";

type Decision = "ACCEPT" | "COMMISSION" | "REFUSE";

const COPY: Record<Decision, { title: string; description: string; submit: string }> = {
  ACCEPT: {
    title: "Accepter la demande",
    description:
      "Le dossier patient est créé (ou retrouvé) et le parcours s'ouvre : l'hôpital de jour sera à planifier.",
    submit: "Accepter",
  },
  COMMISSION: {
    title: "Transmettre à la commission",
    description: "La commission évalue l'éligibilité et l'urgence des demandes extérieures.",
    submit: "Transmettre",
  },
  REFUSE: {
    title: "Refuser la demande",
    description: "Indiquez le motif : il sera visible dans l'historique des demandes.",
    submit: "Refuser",
  },
};

function DecisionDialog({
  referralId,
  patientName,
  decision,
  coordinators,
  trigger,
}: {
  referralId: string;
  patientName: string;
  decision: Decision;
  coordinators: { id: string; name: string }[];
  trigger: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [coordinatorId, setCoordinatorId] = useState("");
  const [comment, setComment] = useState("");
  const { pending, run } = useServerAction();
  const copy = COPY[decision];

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setCoordinatorId("");
          setComment("");
        }
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {copy.title} — {patientName}
          </DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () =>
                decideReferralAction(
                  referralId,
                  decision === "ACCEPT"
                    ? { decision, coordinatorId, comment }
                    : { decision, comment },
                ),
              () => setOpen(false),
            );
          }}
        >
          {decision === "ACCEPT" ? (
            <FormField id="decision-coordinator" label="Coordinatrice référente" required>
              <Select value={coordinatorId} onValueChange={setCoordinatorId}>
                <SelectTrigger id="decision-coordinator" className="w-full">
                  <SelectValue placeholder="Choisir" />
                </SelectTrigger>
                <SelectContent>
                  {coordinators.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
          ) : null}
          <FormField
            id="decision-comment"
            label={decision === "REFUSE" ? "Motif du refus" : "Commentaire"}
            required={decision === "REFUSE"}
          >
            <Textarea
              id="decision-comment"
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant={decision === "REFUSE" ? "destructive" : "default"}
              disabled={pending || (decision === "ACCEPT" && !coordinatorId)}
            >
              {copy.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Decision buttons on an open referral. */
export function ReferralDecision({
  referralId,
  patientName,
  status,
  coordinators,
}: {
  referralId: string;
  patientName: string;
  status: "A_TRAITER" | "EN_COMMISSION";
  coordinators: { id: string; name: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <DecisionDialog
        referralId={referralId}
        patientName={patientName}
        decision="ACCEPT"
        coordinators={coordinators}
        trigger={
          <Button size="sm">
            <Check aria-hidden />
            Accepter
          </Button>
        }
      />
      {status === "A_TRAITER" ? (
        <DecisionDialog
          referralId={referralId}
          patientName={patientName}
          decision="COMMISSION"
          coordinators={coordinators}
          trigger={
            <Button size="sm" variant="outline">
              <Scale aria-hidden />
              En commission
            </Button>
          }
        />
      ) : null}
      <DecisionDialog
        referralId={referralId}
        patientName={patientName}
        decision="REFUSE"
        coordinators={coordinators}
        trigger={
          <Button size="sm" variant="ghost">
            <X aria-hidden />
            Refuser
          </Button>
        }
      />
    </div>
  );
}
