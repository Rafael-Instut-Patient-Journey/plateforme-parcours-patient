"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-action";
import { assignQuestionnaireAction } from "@/modules/questionnaires/actions";

/** Sends a questionnaire to one patient, from their file (secretariat or doctor). */
export function SendQuestionnaireDialog({
  patientId,
  patientName,
  questionnaires,
  appointmentId,
}: {
  patientId: string;
  patientName: string;
  questionnaires: { id: string; title: string }[];
  /** Today's visit, to link the questionnaire to it. */
  appointmentId?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [questionnaireId, setQuestionnaireId] = useState(questionnaires[0]?.id ?? "");
  const [linkVisit, setLinkVisit] = useState(true);
  const { pending, run } = useServerAction();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={questionnaires.length === 0}>
          <Send aria-hidden />
          Envoyer un questionnaire
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Envoyer un questionnaire</DialogTitle>
          <DialogDescription>
            À {patientName}. Envoi simulé : le questionnaire apparaît dans son espace patient.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <FormField id="send-questionnaire" label="Questionnaire">
            <Select value={questionnaireId} onValueChange={setQuestionnaireId}>
              <SelectTrigger id="send-questionnaire" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {questionnaires.map((q) => (
                  <SelectItem key={q.id} value={q.id}>
                    {q.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          {appointmentId ? (
            <div className="flex items-center gap-2">
              <Checkbox
                id="send-link-visit"
                checked={linkVisit}
                onCheckedChange={(checked) => setLinkVisit(checked === true)}
              />
              <Label htmlFor="send-link-visit" className="font-normal">
                Rattacher à la consultation du jour
              </Label>
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button
            disabled={pending || !questionnaireId}
            onClick={() =>
              run(
                () =>
                  assignQuestionnaireAction({
                    questionnaireId,
                    patientIds: [patientId],
                    appointmentId: appointmentId && linkVisit ? appointmentId : null,
                  }),
                () => setOpen(false),
              )
            }
          >
            <Send aria-hidden />
            Envoyer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
