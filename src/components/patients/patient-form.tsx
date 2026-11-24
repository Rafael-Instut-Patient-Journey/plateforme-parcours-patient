"use client";

import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
import { Button } from "@/components/ui/button";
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
import { useServerAction } from "@/hooks/use-action";
import { INSTITUTES, INSTITUTE_LABELS } from "@/lib/labels";
import { createPatientAction, updatePatientAction } from "@/modules/patients/actions";
import { patientInputSchema, type PatientInput } from "@/modules/patients/schemas";

const NONE = "none";

type Props = {
  coordinators: { id: string; name: string }[];
  /** Edit mode when provided. */
  patientId?: string;
  defaultValues?: PatientInput;
  /** Where to go after saving; `{id}` is replaced by the patient id. */
  redirectTo: string;
  canChooseCoordinator?: boolean;
};

export function PatientForm({
  coordinators,
  patientId,
  defaultValues,
  redirectTo,
  canChooseCoordinator = true,
}: Props) {
  const router = useRouter();
  const { pending, run } = useServerAction();
  const form = useForm<PatientInput>({
    resolver: zodResolver(patientInputSchema),
    defaultValues: defaultValues ?? {
      firstName: "",
      lastName: "",
      birthDate: "",
      phone: "",
      email: "",
      institute: undefined,
      coordinatorId: null,
      emergencyContactName: "",
      emergencyContactRelation: "",
      emergencyContactPhone: "",
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(async () => {
      const result = patientId
        ? await updatePatientAction(patientId, values)
        : await createPatientAction(values);
      if (result.ok) {
        const id = patientId ?? (result.data as { id: string } | undefined)?.id ?? "";
        router.push(redirectTo.replace("{id}", id));
      }
      return result;
    }),
  );

  return (
    <form onSubmit={onSubmit} className="grid max-w-2xl gap-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="firstName" label="Prénom" error={errors.firstName?.message} required>
          <Input
            autoComplete="off"
            {...fieldAria("firstName", errors.firstName?.message)}
            {...form.register("firstName")}
          />
        </FormField>
        <FormField id="lastName" label="Nom" error={errors.lastName?.message} required>
          <Input
            autoComplete="off"
            {...fieldAria("lastName", errors.lastName?.message)}
            {...form.register("lastName")}
          />
        </FormField>
        <FormField
          id="birthDate"
          label="Date de naissance"
          error={errors.birthDate?.message}
          required
        >
          <Input
            type="date"
            {...fieldAria("birthDate", errors.birthDate?.message)}
            {...form.register("birthDate")}
          />
        </FormField>
        <FormField
          id="phone"
          label="Téléphone"
          error={errors.phone?.message}
          hint="Format : 06 12 34 56 78"
          required
        >
          <Input
            type="tel"
            autoComplete="off"
            {...fieldAria("phone", errors.phone?.message)}
            {...form.register("phone")}
          />
        </FormField>
        <FormField
          id="email"
          label="Adresse e-mail"
          error={errors.email?.message}
          required
          className="sm:col-span-2"
        >
          <Input
            type="email"
            autoComplete="off"
            {...fieldAria("email", errors.email?.message)}
            {...form.register("email")}
          />
        </FormField>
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
              className="flex flex-wrap gap-4"
              aria-invalid={errors.institute ? true : undefined}
            >
              {INSTITUTES.map((value) => (
                <Label
                  key={value}
                  htmlFor={`institute-${value}`}
                  className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 font-normal"
                >
                  <RadioGroupItem id={`institute-${value}`} value={value} />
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

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Proche à prévenir (facultatif)</legend>
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField
            id="emergencyContactName"
            label="Nom du proche"
            error={errors.emergencyContactName?.message}
          >
            <Input
              autoComplete="off"
              {...fieldAria("emergencyContactName", errors.emergencyContactName?.message)}
              {...form.register("emergencyContactName")}
            />
          </FormField>
          <FormField
            id="emergencyContactRelation"
            label="Lien avec le patient"
            hint="Ex. conjoint, fille, ami"
            error={errors.emergencyContactRelation?.message}
          >
            <Input
              autoComplete="off"
              {...fieldAria("emergencyContactRelation", errors.emergencyContactRelation?.message)}
              {...form.register("emergencyContactRelation")}
            />
          </FormField>
          <FormField
            id="emergencyContactPhone"
            label="Téléphone du proche"
            error={errors.emergencyContactPhone?.message}
          >
            <Input
              type="tel"
              autoComplete="off"
              {...fieldAria("emergencyContactPhone", errors.emergencyContactPhone?.message)}
              {...form.register("emergencyContactPhone")}
            />
          </FormField>
        </div>
      </fieldset>

      {canChooseCoordinator ? (
        <FormField id="coordinatorId" label="Coordinatrice référente">
          <Controller
            control={form.control}
            name="coordinatorId"
            render={({ field }) => (
              <Select
                value={field.value ?? NONE}
                onValueChange={(value) => field.onChange(value === NONE ? null : value)}
              >
                <SelectTrigger id="coordinatorId" className="w-full sm:w-80">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>À désigner</SelectItem>
                  {coordinators.map((coordinator) => (
                    <SelectItem key={coordinator.id} value={coordinator.id}>
                      {coordinator.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </FormField>
      ) : null}

      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={pending}>
          <Save aria-hidden />
          {patientId ? "Enregistrer les modifications" : "Créer le patient"}
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={() => router.back()}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
