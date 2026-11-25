"use client";

import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Discipline } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import { DISCIPLINES, DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import { addNoteAction } from "@/modules/clinical/actions";
import {
  DISCIPLINE_SCORES,
  MEASURE_META,
  interpretScore,
  reportInputSchema,
  type ReportFormValues,
  type ReportInput,
} from "@/modules/clinical/measures";
import { cn } from "@/lib/utils";
import { TONE_STYLES } from "./score-chip";

const selectClass =
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] sm:w-72";

/** Live reading of a score being typed, against its validated thresholds. */
function ScoreReading({ type, raw }: { type: keyof typeof MEASURE_META; raw?: string }) {
  const value = raw && raw.trim() !== "" ? Number(raw.replace(",", ".")) : NaN;
  const meta = MEASURE_META[type];
  if (Number.isNaN(value) || value < meta.min || value > meta.max) return null;
  const band = interpretScore(type, value);
  if (!band) return null;
  return (
    <span className={cn("rounded-md px-2 py-0.5 text-xs", TONE_STYLES[band.tone])}>
      {band.label}
    </span>
  );
}

/**
 * A discipline report and its normed scores, entered together (PLAN.md
 * §14.3, phase 11). The scores offered follow the chosen discipline.
 */
export function ReportForm({
  patientId,
  appointmentId,
  defaultDiscipline,
}: {
  patientId: string;
  /** Links the report to the consultation in progress, when there is one. */
  appointmentId?: string | null;
  defaultDiscipline: Discipline | null;
}) {
  const { pending, run } = useServerAction();
  const defaults: ReportFormValues = {
    content: "",
    appointmentId: appointmentId ?? null,
    discipline: defaultDiscipline,
    scores: {},
  };
  const form = useForm<ReportFormValues, unknown, ReportInput>({
    resolver: zodResolver(reportInputSchema),
    defaultValues: defaults,
  });
  const { errors } = form.formState;
  const discipline = useWatch({ control: form.control, name: "discipline" });
  const scores = useWatch({ control: form.control, name: "scores" }) ?? {};
  const scoreTypes = discipline ? DISCIPLINE_SCORES[discipline] : [];
  const scoreErrors = errors.scores as Record<string, { message?: string }> | undefined;

  const onSubmit = form.handleSubmit(() => {
    // Send the raw form strings: the server validates them with the same schema.
    const raw = form.getValues();
    run(
      () => addNoteAction(patientId, raw),
      () => form.reset(defaults),
    );
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate aria-label="Nouveau compte rendu">
      <FormField id="report-discipline" label="Discipline">
        <select
          id="report-discipline"
          className={selectClass}
          value={discipline ?? ""}
          onChange={(event) => {
            form.setValue("discipline", (event.target.value || null) as Discipline | null);
            form.setValue("scores", {});
          }}
        >
          <option value="">Coordination / transversal</option>
          {DISCIPLINES.map((d) => (
            <option key={d} value={d}>
              {DISCIPLINE_LABELS[d]}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        id="report-content"
        label="Compte rendu"
        error={errors.content?.message}
        hint={
          appointmentId ? "Le compte rendu sera rattaché à la consultation en cours." : undefined
        }
      >
        <Textarea
          rows={4}
          placeholder="Observations, conseils, suite du parcours…"
          {...fieldAria("report-content", errors.content?.message)}
          {...form.register("content")}
        />
      </FormField>

      {scoreTypes.length > 0 ? (
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium">Scores (facultatifs)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {scoreTypes.map((type) => {
              const meta = MEASURE_META[type];
              const id = `report-score-${type}`;
              const error = scoreErrors?.[type]?.message;
              return (
                <FormField
                  key={type}
                  id={id}
                  label={`${meta.label} (${meta.unit.replace(/^\//, "sur ")})`}
                  error={error}
                  hint={meta.reference}
                >
                  <div className="flex items-center gap-2">
                    <Input
                      inputMode="decimal"
                      className="w-28"
                      {...fieldAria(id, error)}
                      {...form.register(`scores.${type}`)}
                    />
                    <ScoreReading type={type} raw={scores[type]} />
                  </div>
                </FormField>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <Button type="submit" disabled={pending}>
        <Save aria-hidden />
        Enregistrer le compte rendu
      </Button>
    </form>
  );
}
