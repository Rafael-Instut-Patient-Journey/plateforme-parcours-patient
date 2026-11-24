"use client";

import { useState } from "react";
import { FileSignature } from "lucide-react";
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
import { useServerAction } from "@/hooks/use-action";
import { toDateParam } from "@/lib/dates";
import { recordCharterAction } from "@/modules/charter/actions";
import { CONSENT_LABELS, type CharterInput } from "@/modules/charter/schemas";

type ConsentKey = keyof typeof CONSENT_LABELS;

export function CharterDialog({
  patientId,
  defaultValues,
}: {
  patientId: string;
  defaultValues?: CharterInput;
}) {
  const initial: CharterInput = defaultValues ?? {
    signedAt: toDateParam(new Date()),
    researchConsent: false,
    sharingConsent: false,
    softwareConsent: false,
  };
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<CharterInput>(initial);
  const { pending, run } = useServerAction();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setValues(initial);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <FileSignature aria-hidden />
          {defaultValues ? "Modifier la charte" : "Enregistrer la charte"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Charte patient</DialogTitle>
          <DialogDescription>
            Reportez la date de signature et les consentements donnés par le patient. Les soins
            restent gratuits et sans obligation, quels que soient ses choix.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            run(
              () => recordCharterAction(patientId, values),
              () => setOpen(false),
            );
          }}
        >
          <FormField id="charter-date" label="Date de signature" required>
            <Input
              id="charter-date"
              type="date"
              value={values.signedAt}
              max={toDateParam(new Date())}
              onChange={(event) => setValues({ ...values, signedAt: event.target.value })}
            />
          </FormField>
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Consentements</legend>
            {(Object.keys(CONSENT_LABELS) as ConsentKey[]).map((key) => (
              <div key={key} className="flex items-start gap-3">
                <Checkbox
                  id={`charter-${key}`}
                  checked={values[key]}
                  onCheckedChange={(checked) => setValues({ ...values, [key]: checked === true })}
                />
                <Label htmlFor={`charter-${key}`} className="leading-snug font-normal">
                  {CONSENT_LABELS[key]}
                </Label>
              </div>
            ))}
          </fieldset>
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
