"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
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
import { createAppointmentAction } from "@/modules/appointments/actions";
import { APPOINTMENT_MODE_LABELS } from "@/modules/follow-up/labels";
import { appointmentInputSchema, type AppointmentInput } from "@/modules/appointments/schemas";

const MOTIVES = [
  "Consultation de suivi",
  "Bilan trimestriel",
  "Consultation soins de support",
  "Consultation nutrition",
  "Consultation douleur",
];

type Props = {
  patients: { id: string; firstName: string; lastName: string }[];
  doctors: { id: string; name: string }[];
  defaultDate: string;
  defaultPatientId?: string;
  triggerLabel?: string;
};

export function NewAppointmentDialog({
  patients,
  doctors,
  defaultDate,
  defaultPatientId,
  triggerLabel = "Nouveau rendez-vous",
}: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { pending, run } = useServerAction();
  const form = useForm<AppointmentInput>({
    resolver: zodResolver(appointmentInputSchema),
    defaultValues: {
      patientId: defaultPatientId ?? "",
      doctorId: doctors.length === 1 ? doctors[0].id : "",
      date: defaultDate,
      time: "",
      motive: MOTIVES[0],
      mode: "SUR_PLACE",
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(
      () => createAppointmentAction(values),
      () => {
        setOpen(false);
        form.reset();
        router.refresh();
      },
    ),
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <CalendarPlus aria-hidden />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nouveau rendez-vous</DialogTitle>
          <DialogDescription>Planifier une consultation pour un patient.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="apt-patient" label="Patient" error={errors.patientId?.message} required>
            <Controller
              control={form.control}
              name="patientId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    {...fieldAria("apt-patient", errors.patientId?.message)}
                    className="w-full"
                  >
                    <SelectValue placeholder="Choisir un patient" />
                  </SelectTrigger>
                  <SelectContent>
                    {patients.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.lastName} {p.firstName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField id="apt-doctor" label="Soignant" error={errors.doctorId?.message} required>
            <Controller
              control={form.control}
              name="doctorId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger
                    {...fieldAria("apt-doctor", errors.doctorId?.message)}
                    className="w-full"
                  >
                    <SelectValue placeholder="Choisir un soignant" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField id="apt-date" label="Date" error={errors.date?.message} required>
              <Input
                type="date"
                {...fieldAria("apt-date", errors.date?.message)}
                {...form.register("date")}
              />
            </FormField>
            <FormField id="apt-time" label="Heure" error={errors.time?.message} required>
              <Input
                type="time"
                step={300}
                {...fieldAria("apt-time", errors.time?.message)}
                {...form.register("time")}
              />
            </FormField>
          </div>
          <FormField id="apt-motive" label="Motif" error={errors.motive?.message} required>
            <Input
              list="apt-motives"
              {...fieldAria("apt-motive", errors.motive?.message)}
              {...form.register("motive")}
            />
            <datalist id="apt-motives">
              {MOTIVES.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </FormField>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Modalité</legend>
            <Controller
              control={form.control}
              name="mode"
              render={({ field }) => (
                <RadioGroup
                  value={field.value ?? "SUR_PLACE"}
                  onValueChange={field.onChange}
                  className="flex flex-wrap gap-2"
                >
                  {(["SUR_PLACE", "TELEPHONE"] as const).map((value) => (
                    <Label
                      key={value}
                      htmlFor={`apt-mode-${value}`}
                      className="has-data-[state=checked]:border-primary flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-normal"
                    >
                      <RadioGroupItem id={`apt-mode-${value}`} value={value} />
                      {APPOINTMENT_MODE_LABELS[value]}
                    </Label>
                  ))}
                </RadioGroup>
              )}
            />
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              Créer le rendez-vous
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
