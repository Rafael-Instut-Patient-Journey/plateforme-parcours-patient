"use client";

import { useState } from "react";
import { ClipboardPen, DoorClosed } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Discipline, ReviewKind } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import { toDateParam } from "@/lib/dates";
import { DISCIPLINES, DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import {
  endPathwayAction,
  recordReviewAction,
  setCareStatusAction,
  setObjectiveStatusAction,
} from "@/modules/pathways/actions";
import {
  CARE_STATUS_LABELS,
  OBJECTIVE_STATUS_LABELS,
  REVIEW_KIND_LABELS,
} from "@/modules/pathways/labels";

/** Records a coordination review (initial, follow-up or final). */
export function ReviewDialog({
  pathwayId,
  suggestedKind,
  existingCares,
}: {
  pathwayId: string;
  suggestedKind: ReviewKind;
  existingCares: Discipline[];
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReviewKind>(suggestedKind);
  const [date, setDate] = useState(toDateParam(new Date()));
  const [summary, setSummary] = useState("");
  const [feedback, setFeedback] = useState("");
  const [objectives, setObjectives] = useState("");
  const [cares, setCares] = useState<Discipline[]>([]);
  const [sendQuestionnaires, setSendQuestionnaires] = useState(true);
  const { pending, run } = useServerAction();
  const proposable = DISCIPLINES.filter((d) => !existingCares.includes(d));

  function reset() {
    setKind(suggestedKind);
    setDate(toDateParam(new Date()));
    setSummary("");
    setFeedback("");
    setObjectives("");
    setCares([]);
    setSendQuestionnaires(true);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <ClipboardPen aria-hidden />
          Nouveau bilan
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Bilan d&apos;évaluation</DialogTitle>
          <DialogDescription>
            Situation détaillée, avis du patient sur chaque soin : on maintient, on ajuste ou on
            recommence. Le parcours est co-construit avec le patient.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () =>
                recordReviewAction(pathwayId, {
                  kind,
                  date,
                  summary,
                  patientFeedback: feedback,
                  newObjectives: objectives
                    .split("\n")
                    .map((line) => line.trim())
                    .filter((line) => line.length >= 3),
                  proposedCares: cares,
                  sendQuestionnaires,
                }),
              () => setOpen(false),
            );
          }}
        >
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Type de bilan</legend>
            <RadioGroup
              value={kind}
              onValueChange={(v) => setKind(v as ReviewKind)}
              className="flex flex-wrap gap-2"
            >
              {(Object.keys(REVIEW_KIND_LABELS) as ReviewKind[]).map((value) => (
                <Label
                  key={value}
                  htmlFor={`review-kind-${value}`}
                  className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
                >
                  <RadioGroupItem id={`review-kind-${value}`} value={value} />
                  {REVIEW_KIND_LABELS[value]}
                </Label>
              ))}
            </RadioGroup>
            {kind === "FINAL" ? (
              <p className="text-muted-foreground text-xs">
                Le bilan final clôt le parcours. Les données restent dans le dossier.
              </p>
            ) : null}
          </fieldset>
          <FormField id="review-date" label="Date du bilan" required>
            <Input
              id="review-date"
              type="date"
              value={date}
              max={toDateParam(new Date())}
              onChange={(e) => setDate(e.target.value)}
              className="w-48"
            />
          </FormField>
          <FormField id="review-summary" label="Synthèse du bilan" required>
            <Textarea
              id="review-summary"
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </FormField>
          <FormField
            id="review-feedback"
            label="Avis du patient sur ses soins"
            hint="Ce que le patient dit de chaque soin suivi."
          >
            <Textarea
              id="review-feedback"
              rows={2}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
            />
          </FormField>
          <FormField
            id="review-objectives"
            label="Nouveaux objectifs fixés avec le patient"
            hint="Un objectif par ligne."
          >
            <Textarea
              id="review-objectives"
              rows={2}
              value={objectives}
              onChange={(e) => setObjectives(e.target.value)}
            />
          </FormField>
          {proposable.length > 0 ? (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Soins proposés au patient</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {proposable.map((discipline) => (
                  <div key={discipline} className="flex items-center gap-2">
                    <Checkbox
                      id={`review-care-${discipline}`}
                      checked={cares.includes(discipline)}
                      onCheckedChange={(checked) =>
                        setCares((current) =>
                          checked === true
                            ? [...current, discipline]
                            : current.filter((d) => d !== discipline),
                        )
                      }
                    />
                    <Label htmlFor={`review-care-${discipline}`} className="font-normal">
                      {DISCIPLINE_LABELS[discipline]}
                    </Label>
                  </div>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div className="flex items-start gap-2">
            <Checkbox
              id="review-questionnaires"
              checked={sendQuestionnaires}
              onCheckedChange={(checked) => setSendQuestionnaires(checked === true)}
            />
            <Label htmlFor="review-questionnaires" className="leading-snug font-normal">
              Envoyer au patient les questionnaires de qualité de vie et de bien-être psychologique
            </Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer le bilan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Inline status of an objective (coordination). */
export function ObjectiveStatusSelect({
  objectiveId,
  status,
  label,
}: {
  objectiveId: string;
  status: keyof typeof OBJECTIVE_STATUS_LABELS;
  label: string;
}) {
  const { pending, run } = useServerAction();
  return (
    <Select
      value={status}
      disabled={pending}
      onValueChange={(value) => run(() => setObjectiveStatusAction(objectiveId, value))}
    >
      <SelectTrigger size="sm" className="w-32" aria-label={`Statut de l'objectif : ${label}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(OBJECTIVE_STATUS_LABELS).map(([value, text]) => (
          <SelectItem key={value} value={value}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Inline status of a care (coordination). */
export function CareStatusSelect({
  careId,
  status,
  label,
}: {
  careId: string;
  status: keyof typeof CARE_STATUS_LABELS;
  label: string;
}) {
  const { pending, run } = useServerAction();
  return (
    <Select
      value={status}
      disabled={pending}
      onValueChange={(value) => run(() => setCareStatusAction(careId, value))}
    >
      <SelectTrigger size="sm" className="w-32" aria-label={`Statut du soin : ${label}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(CARE_STATUS_LABELS).map(([value, text]) => (
          <SelectItem key={value} value={value}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Closes the pathway without a final review (interruption) or ends it manually. */
export function EndPathwayDialog({ pathwayId }: { pathwayId: string }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"TERMINE" | "INTERROMPU">("INTERROMPU");
  const [reason, setReason] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <DoorClosed aria-hidden />
          Clore le parcours
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clore le parcours</DialogTitle>
          <DialogDescription>
            Pour une fin normale, préférez le bilan final. Les données restent dans le dossier.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => endPathwayAction(pathwayId, { status, reason }),
              () => setOpen(false),
            );
          }}
        >
          <RadioGroup
            value={status}
            onValueChange={(v) => setStatus(v as typeof status)}
            className="flex flex-wrap gap-2"
          >
            {(
              [
                ["INTERROMPU", "Interrompu"],
                ["TERMINE", "Terminé"],
              ] as const
            ).map(([value, text]) => (
              <Label
                key={value}
                htmlFor={`end-${value}`}
                className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
              >
                <RadioGroupItem id={`end-${value}`} value={value} />
                {text}
              </Label>
            ))}
          </RadioGroup>
          <FormField id="end-reason" label="Motif" required>
            <Textarea
              id="end-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Clore le parcours
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
