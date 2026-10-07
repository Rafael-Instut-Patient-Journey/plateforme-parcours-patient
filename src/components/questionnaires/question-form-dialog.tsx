"use client";

import { useState, type ReactNode } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import { addQuestionAction, updateQuestionAction } from "@/modules/questionnaires/actions";
import {
  DIMENSIONS,
  DIMENSION_LABELS,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  isChoiceType,
} from "@/modules/questionnaires/labels";
import {
  questionFormSchema,
  type QuestionFormValues,
  type QuestionInput,
} from "@/modules/questionnaires/schemas";
import type { QuestionView } from "@/modules/questionnaires/service";

const NONE = "none";

export function QuestionFormDialog({
  questionnaireId,
  question,
  trigger,
}: {
  questionnaireId: string;
  /** Edit mode when provided. */
  question?: QuestionView;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  const initial: QuestionFormValues = question
    ? {
        label: question.label,
        type: question.type,
        required: question.required,
        dimension: question.dimension,
        optionsText: question.options.join("\n"),
      }
    : { label: "", type: "LIKERT_5", required: true, dimension: null, optionsText: "" };
  const form = useForm<QuestionFormValues, unknown, QuestionInput>({
    resolver: zodResolver(questionFormSchema),
    defaultValues: initial,
  });
  const type = useWatch({ control: form.control, name: "type" });
  const { errors } = form.formState;
  // The choices are validated after the text → list transform: their issue path is "options".
  const optionsError =
    (errors as { options?: { message?: string } }).options?.message ?? errors.optionsText?.message;

  const onSubmit = form.handleSubmit((values) => {
    const close = () => {
      setOpen(false);
      if (!question) form.reset(initial);
    };
    if (question) run(() => updateQuestionAction(question.id, values), close);
    else run(() => addQuestionAction(questionnaireId, values), close);
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) form.reset(initial);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{question ? "Modifier la question" : "Ajouter une question"}</DialogTitle>
          <DialogDescription>
            Une question par écran sera présentée au patient, dans l&apos;ordre de la liste.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="question-type" label="Type de question">
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="question-type" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {QUESTION_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {QUESTION_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>

          <FormField id="question-label" label="Intitulé" error={errors.label?.message} required>
            <Textarea
              rows={2}
              {...fieldAria("question-label", errors.label?.message)}
              {...form.register("label")}
            />
          </FormField>

          {isChoiceType(type) ? (
            <FormField
              id="question-options"
              label="Choix proposés"
              error={optionsError}
              hint="Un choix par ligne (2 à 10)."
              required
            >
              <Textarea
                rows={5}
                {...fieldAria("question-options", optionsError)}
                {...form.register("optionsText")}
              />
            </FormField>
          ) : null}

          {type === "LIKERT_5" ? (
            <FormField
              id="question-dimension"
              label="Dimension de l'expérience patient"
              hint="Sert à regrouper les scores dans le tableau de bord."
            >
              <Controller
                control={form.control}
                name="dimension"
                render={({ field }) => (
                  <Select
                    value={field.value ?? NONE}
                    onValueChange={(v) => field.onChange(v === NONE ? null : v)}
                  >
                    <SelectTrigger id="question-dimension" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>Aucune</SelectItem>
                      {DIMENSIONS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {DIMENSION_LABELS[d]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
          ) : null}

          <Controller
            control={form.control}
            name="required"
            render={({ field }) => (
              <div className="flex items-center gap-3">
                <Switch
                  id="question-required"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
                <Label htmlFor="question-required">Réponse obligatoire</Label>
              </div>
            )}
          />

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {question ? "Enregistrer" : "Ajouter"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
