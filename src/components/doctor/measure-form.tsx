"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-action";
import { addMeasureAction } from "@/modules/clinical/actions";
import {
  MEASURE_META,
  MEASURE_TYPES,
  measureInputSchema,
  type MeasureFormValues,
  type MeasureInput,
} from "@/modules/clinical/measures";

function localNow(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function MeasureForm({ patientId }: { patientId: string }) {
  const { pending, run } = useServerAction();
  const form = useForm<MeasureFormValues, unknown, MeasureInput>({
    resolver: zodResolver(measureInputSchema),
    defaultValues: { type: "WEIGHT", value: "", value2: "", measuredAt: localNow() },
  });
  const type = useWatch({ control: form.control, name: "type" });
  const meta = MEASURE_META[type];
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit(() => {
    // Send the raw form strings: the server validates them with the same schema.
    const raw = form.getValues();
    run(
      () => addMeasureAction(patientId, raw),
      () => form.reset({ type: raw.type, value: "", value2: "", measuredAt: localNow() }),
    );
  });

  return (
    <form
      onSubmit={onSubmit}
      className="bg-muted/40 flex flex-wrap items-end gap-4 rounded-xl border p-4"
      noValidate
      aria-label="Saisir une mesure"
    >
      <FormField id="measure-type" label="Mesure" className="w-full sm:w-52">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="measure-type" className="w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEASURE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {MEASURE_META[t].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
      </FormField>
      <FormField
        id="measure-value"
        label={`${meta.primaryLabel ?? "Valeur"} (${meta.unit})`}
        error={errors.value?.message}
        className="w-36"
      >
        <Input
          inputMode="decimal"
          className="bg-card"
          placeholder={`${meta.min} – ${meta.max}`}
          {...fieldAria("measure-value", errors.value?.message)}
          {...form.register("value")}
        />
      </FormField>
      {meta.secondary ? (
        <FormField
          id="measure-value2"
          label={`${meta.secondary.label} (${meta.unit})`}
          error={errors.value2?.message}
          className="w-36"
        >
          <Input
            inputMode="numeric"
            className="bg-card"
            placeholder={`${meta.secondary.min} – ${meta.secondary.max}`}
            {...fieldAria("measure-value2", errors.value2?.message)}
            {...form.register("value2")}
          />
        </FormField>
      ) : null}
      <FormField
        id="measure-date"
        label="Date et heure"
        error={errors.measuredAt?.message}
        className="w-full sm:w-56"
      >
        <Input
          type="datetime-local"
          className="bg-card"
          {...fieldAria("measure-date", errors.measuredAt?.message)}
          {...form.register("measuredAt")}
        />
      </FormField>
      <Button type="submit" disabled={pending}>
        <Plus aria-hidden />
        Enregistrer la mesure
      </Button>
    </form>
  );
}
