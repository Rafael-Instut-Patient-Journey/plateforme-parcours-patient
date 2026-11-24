"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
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
import { INSTITUTE_SHORT } from "@/lib/labels";
import { createUserAction } from "@/modules/auth/actions";
import { DISCIPLINES, DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import { ROLE_LABELS } from "@/modules/auth/roles";
import { userInputSchema, type UserInput } from "@/modules/auth/schemas";
import type { Institute } from "@/generated/prisma/enums";

type PatientOption = {
  id: string;
  firstName: string;
  lastName: string;
  institute: Institute;
};

const ROLES = ["SOIGNANT", "COORDINATION", "SECRETARIAT", "PATIENT"] as const;

const EMPTY: UserInput = {
  role: "SOIGNANT",
  discipline: null,
  name: "",
  email: "",
  specialty: "",
  patientId: null,
  password: "",
};

export function NewUserDialog({ patients }: { patients: PatientOption[] }) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const form = useForm<UserInput>({
    resolver: zodResolver(userInputSchema),
    defaultValues: EMPTY,
  });
  const { errors } = form.formState;
  const role = useWatch({ control: form.control, name: "role" });

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) form.reset(EMPTY);
  }

  const onSubmit = form.handleSubmit((values) =>
    run(
      () => createUserAction(values),
      () => onOpenChange(false),
    ),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden />
          Nouveau compte
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nouveau compte</DialogTitle>
          <DialogDescription>
            Communiquez le mot de passe provisoire à la personne concernée. Aucun e-mail n&apos;est
            envoyé dans cette démonstration.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Profil</legend>
            <Controller
              control={form.control}
              name="role"
              render={({ field }) => (
                <RadioGroup
                  value={field.value}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-2"
                >
                  {ROLES.map((value) => (
                    <Label
                      key={value}
                      htmlFor={`role-${value}`}
                      className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
                    >
                      <RadioGroupItem id={`role-${value}`} value={value} />
                      {ROLE_LABELS[value]}
                    </Label>
                  ))}
                </RadioGroup>
              )}
            />
          </fieldset>

          {role === "PATIENT" ? (
            <FormField
              id="user-patient"
              label="Dossier patient"
              error={errors.patientId?.message}
              hint="Seuls les patients actifs sans compte sont proposés."
              required
            >
              <Controller
                control={form.control}
                name="patientId"
                render={({ field }) => (
                  <Select value={field.value ?? ""} onValueChange={field.onChange}>
                    <SelectTrigger
                      className="w-full"
                      {...fieldAria("user-patient", errors.patientId?.message)}
                    >
                      <SelectValue placeholder="Choisir un patient" />
                    </SelectTrigger>
                    <SelectContent>
                      {patients.map((patient) => (
                        <SelectItem key={patient.id} value={patient.id}>
                          {patient.lastName.toUpperCase()} {patient.firstName} ·{" "}
                          {INSTITUTE_SHORT[patient.institute]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          ) : (
            <FormField id="user-name" label="Nom complet" error={errors.name?.message} required>
              <Input
                autoComplete="off"
                placeholder="Prénom Nom"
                {...fieldAria("user-name", errors.name?.message)}
                {...form.register("name")}
              />
            </FormField>
          )}

          {role === "SOIGNANT" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="user-discipline"
                label="Discipline"
                error={errors.discipline?.message}
                required
              >
                <Controller
                  control={form.control}
                  name="discipline"
                  render={({ field }) => (
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger
                        className="w-full"
                        {...fieldAria("user-discipline", errors.discipline?.message)}
                      >
                        <SelectValue placeholder="Choisir" />
                      </SelectTrigger>
                      <SelectContent>
                        {DISCIPLINES.map((discipline) => (
                          <SelectItem key={discipline} value={discipline}>
                            {DISCIPLINE_LABELS[discipline]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </FormField>
              <FormField
                id="user-specialty"
                label="Précision"
                hint="Ex. Psychologue clinicienne"
                error={errors.specialty?.message}
              >
                <Input
                  autoComplete="off"
                  {...fieldAria("user-specialty", errors.specialty?.message)}
                  {...form.register("specialty")}
                />
              </FormField>
            </div>
          ) : null}

          <FormField
            id="user-email"
            label="Adresse e-mail de connexion"
            error={errors.email?.message}
            required
          >
            <Input
              type="email"
              autoComplete="off"
              {...fieldAria("user-email", errors.email?.message)}
              {...form.register("email")}
            />
          </FormField>

          <FormField
            id="user-password"
            label="Mot de passe provisoire"
            error={errors.password?.message}
            hint="8 caractères minimum."
            required
          >
            <Input
              type="password"
              autoComplete="new-password"
              {...fieldAria("user-password", errors.password?.message)}
              {...form.register("password")}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Créer le compte
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
