"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Inbox } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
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
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import { INSTITUTES, INSTITUTE_LABELS } from "@/lib/labels";
import { createReferralAction } from "@/modules/pathways/actions";
import {
  REFERRAL_CHANNELS,
  REFERRAL_CHANNEL_LABELS,
  REFERRAL_NEEDS,
  REFERRAL_NEED_LABELS,
} from "@/modules/pathways/labels";
import { referralInputSchema, type ReferralInput } from "@/modules/pathways/schemas";

const EMPTY: ReferralInput = {
  channel: undefined as unknown as ReferralInput["channel"],
  referrerName: "",
  referrerOrganisation: "",
  firstName: "",
  lastName: "",
  birthDate: "",
  phone: "",
  email: "",
  institute: undefined as unknown as ReferralInput["institute"],
  needs: [],
  urgent: false,
  comment: "",
};

/** Registers a request to enter the pathway (phone, e-mail or website form). */
export function ReferralFormDialog() {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const form = useForm<ReferralInput>({
    resolver: zodResolver(referralInputSchema),
    defaultValues: EMPTY,
  });
  const { errors } = form.formState;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) form.reset(EMPTY);
  }

  const onSubmit = form.handleSubmit((values) =>
    run(
      () => createReferralAction(values),
      () => onOpenChange(false),
    ),
  );

  const text = (
    name: "referrerName" | "referrerOrganisation" | "firstName" | "lastName" | "email" | "phone",
    label: string,
    options: { required?: boolean; type?: string; hint?: string } = {},
  ) => (
    <FormField
      id={`ref-${name}`}
      label={label}
      error={errors[name]?.message}
      hint={options.hint}
      required={options.required}
    >
      <Input
        type={options.type ?? "text"}
        autoComplete="off"
        {...fieldAria(`ref-${name}`, errors[name]?.message)}
        {...form.register(name)}
      />
    </FormField>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Inbox aria-hidden />
          Nouvelle demande
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nouvelle demande d&apos;entrée</DialogTitle>
          <DialogDescription>
            Les demandes reçues par le site web sont transmises à la commission d&apos;éligibilité.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-5" noValidate>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Origine de la demande{" "}
              <span className="text-destructive" aria-hidden>
                *
              </span>
            </legend>
            <Controller
              control={form.control}
              name="channel"
              render={({ field }) => (
                <RadioGroup
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  className="grid gap-2 sm:grid-cols-3"
                >
                  {REFERRAL_CHANNELS.map((value) => (
                    <Label
                      key={value}
                      htmlFor={`ref-channel-${value}`}
                      className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
                    >
                      <RadioGroupItem id={`ref-channel-${value}`} value={value} />
                      {REFERRAL_CHANNEL_LABELS[value]}
                    </Label>
                  ))}
                </RadioGroup>
              )}
            />
            {errors.channel ? (
              <p role="alert" className="text-destructive text-xs">
                {errors.channel.message}
              </p>
            ) : null}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            {text("referrerName", "Adressé par", { required: true, hint: "Ex. Dr Martin" })}
            {text("referrerOrganisation", "Structure", { hint: "Ex. Hôpital franco-britannique" })}
            {text("firstName", "Prénom du patient", { required: true })}
            {text("lastName", "Nom du patient", { required: true })}
            <FormField
              id="ref-birthDate"
              label="Date de naissance"
              error={errors.birthDate?.message}
              required
            >
              <Input
                type="date"
                {...fieldAria("ref-birthDate", errors.birthDate?.message)}
                {...form.register("birthDate")}
              />
            </FormField>
            {text("phone", "Téléphone du patient", { required: true, type: "tel" })}
            <div className="sm:col-span-2">
              {text("email", "E-mail du patient", { required: true, type: "email" })}
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Institut{" "}
              <span className="text-destructive" aria-hidden>
                *
              </span>
            </legend>
            <Controller
              control={form.control}
              name="institute"
              render={({ field }) => (
                <RadioGroup
                  value={field.value ?? ""}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-2"
                >
                  {INSTITUTES.map((value) => (
                    <Label
                      key={value}
                      htmlFor={`ref-institute-${value}`}
                      className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
                    >
                      <RadioGroupItem id={`ref-institute-${value}`} value={value} />
                      {INSTITUTE_LABELS[value]}
                    </Label>
                  ))}
                </RadioGroup>
              )}
            />
            {errors.institute ? (
              <p role="alert" className="text-destructive text-xs">
                {errors.institute.message}
              </p>
            ) : null}
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">
              Besoins identifiés{" "}
              <span className="text-destructive" aria-hidden>
                *
              </span>
            </legend>
            <Controller
              control={form.control}
              name="needs"
              render={({ field }) => (
                <div className="grid gap-2 sm:grid-cols-3">
                  {REFERRAL_NEEDS.map((need) => (
                    <div key={need} className="flex items-center gap-2">
                      <Checkbox
                        id={`ref-need-${need}`}
                        checked={field.value.includes(need)}
                        onCheckedChange={(checked) =>
                          field.onChange(
                            checked === true
                              ? [...field.value, need]
                              : field.value.filter((n) => n !== need),
                          )
                        }
                      />
                      <Label htmlFor={`ref-need-${need}`} className="font-normal">
                        {REFERRAL_NEED_LABELS[need]}
                      </Label>
                    </div>
                  ))}
                </div>
              )}
            />
            {errors.needs ? (
              <p role="alert" className="text-destructive text-xs">
                {errors.needs.message}
              </p>
            ) : null}
          </fieldset>
          <Controller
            control={form.control}
            name="urgent"
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="ref-urgent"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
                <Label htmlFor="ref-urgent" className="font-normal">
                  Demande urgente (ex. chirurgie programmée)
                </Label>
              </div>
            )}
          />
          <FormField id="ref-comment" label="Commentaire" error={errors.comment?.message}>
            <Textarea
              rows={3}
              {...fieldAria("ref-comment", errors.comment?.message)}
              {...form.register("comment")}
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Enregistrer la demande
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
