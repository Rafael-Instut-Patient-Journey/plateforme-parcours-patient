"use client";

import { useState } from "react";
import { CheckCheck, PhoneCall, UserPlus } from "lucide-react";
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
import type { RecallChannel, RecallOutcome, RecallReason } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import {
  addRecallAttemptAction,
  createRecallAction,
  resolveRecallAction,
} from "@/modules/follow-up/actions";
import {
  RECALL_CHANNELS,
  RECALL_CHANNEL_LABELS,
  RECALL_OUTCOMES,
  RECALL_OUTCOME_LABELS,
  RECALL_REASONS,
  RECALL_REASON_LABELS,
} from "@/modules/follow-up/labels";

function Choice<T extends string>({
  id,
  legend,
  values,
  labels,
  value,
  onChange,
}: {
  id: string;
  legend: string;
  values: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <RadioGroup
        value={value}
        onValueChange={(v) => onChange(v as T)}
        className="flex flex-wrap gap-2"
      >
        {values.map((v) => (
          <Label
            key={v}
            htmlFor={`${id}-${v}`}
            className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
          >
            <RadioGroupItem id={`${id}-${v}`} value={v} />
            {labels[v]}
          </Label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}

export function AddRecallDialog({
  patients,
}: {
  patients: { id: string; firstName: string; lastName: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [patientId, setPatientId] = useState("");
  const [reason, setReason] = useState<RecallReason>("INJOIGNABLE");
  const [note, setNote] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setPatientId("");
          setReason("INJOIGNABLE");
          setNote("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden />
          Ajouter un patient
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajouter un patient à rappeler</DialogTitle>
          <DialogDescription>Il apparaîtra dans la liste, classé par priorité.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => createRecallAction({ patientId, reason, note }),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="recall-patient" label="Patient" required>
            <Select value={patientId} onValueChange={setPatientId}>
              <SelectTrigger id="recall-patient" className="w-full">
                <SelectValue placeholder="Choisir un patient" />
              </SelectTrigger>
              <SelectContent>
                {patients.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.lastName.toUpperCase()} {p.firstName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <Choice
            id="recall-reason"
            legend="Motif"
            values={RECALL_REASONS}
            labels={RECALL_REASON_LABELS}
            value={reason}
            onChange={setReason}
          />
          <FormField id="recall-note" label="Note">
            <Textarea
              id="recall-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending || !patientId}>
              Ajouter
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AttemptDialog({ entryId, patientName }: { entryId: string; patientName: string }) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<RecallChannel>("APPEL");
  const [outcome, setOutcome] = useState<RecallOutcome>("INJOIGNABLE");
  const [note, setNote] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setChannel("APPEL");
          setOutcome("INJOIGNABLE");
          setNote("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" aria-label={`Noter une tentative pour ${patientName}`}>
          <PhoneCall aria-hidden />
          Noter une tentative
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tentative de contact — {patientName}</DialogTitle>
          <DialogDescription>Appel, message ou e-mail : notez le résultat.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => addRecallAttemptAction(entryId, { channel, outcome, note }),
              () => setOpen(false),
            );
          }}
        >
          <Choice
            id="attempt-channel"
            legend="Moyen"
            values={RECALL_CHANNELS}
            labels={RECALL_CHANNEL_LABELS}
            value={channel}
            onChange={setChannel}
          />
          <Choice
            id="attempt-outcome"
            legend="Résultat"
            values={RECALL_OUTCOMES}
            labels={RECALL_OUTCOME_LABELS}
            value={outcome}
            onChange={setOutcome}
          />
          <FormField id="attempt-note" label="Note">
            <Textarea
              id="attempt-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResolveRecallDialog({
  entryId,
  patientName,
}: {
  entryId: string;
  patientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const { pending, run } = useServerAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setResolution("");
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" aria-label={`Clore le rappel de ${patientName}`}>
          <CheckCheck aria-hidden />
          Clore
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clore le rappel — {patientName}</DialogTitle>
          <DialogDescription>Ex. rendez-vous reprogrammé, patient hospitalisé…</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => resolveRecallAction(entryId, { resolution }),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="recall-resolution" label="Issue" required>
            <Textarea
              id="recall-resolution"
              rows={2}
              value={resolution}
              onChange={(e) => setResolution(e.target.value)}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Clore
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
