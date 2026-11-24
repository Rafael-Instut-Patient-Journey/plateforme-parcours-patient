"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FilePlus2, Pencil } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import {
  createQuestionnaireAction,
  updateQuestionnaireMetaAction,
} from "@/modules/questionnaires/actions";
import {
  QUESTIONNAIRE_CATEGORIES,
  QUESTIONNAIRE_CATEGORY_LABELS,
} from "@/modules/questionnaires/labels";
import {
  questionnaireMetaSchema,
  type QuestionnaireMetaInput,
} from "@/modules/questionnaires/schemas";

/** Create a questionnaire, or edit its title/description when `questionnaireId` is set. */
export function QuestionnaireMetaDialog({
  questionnaireId,
  defaultValues,
}: {
  questionnaireId?: string;
  defaultValues?: QuestionnaireMetaInput;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { pending, run } = useServerAction();
  const form = useForm<QuestionnaireMetaInput>({
    resolver: zodResolver(questionnaireMetaSchema),
    defaultValues: defaultValues ?? { title: "", description: "", category: "SATISFACTION" },
  });
  const { errors } = form.formState;
  const editing = Boolean(questionnaireId);

  const onSubmit = form.handleSubmit((values) => {
    if (questionnaireId) {
      run(
        () => updateQuestionnaireMetaAction(questionnaireId, values),
        () => setOpen(false),
      );
    } else {
      run(
        () => createQuestionnaireAction(values),
        (created) => {
          setOpen(false);
          if (created) router.push(`/secretariat/questionnaires/${created.id}`);
        },
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {editing ? (
          <Button variant="outline">
            <Pencil aria-hidden />
            Titre et description
          </Button>
        ) : (
          <Button>
            <FilePlus2 aria-hidden />
            Nouveau questionnaire
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editing ? "Modifier le questionnaire" : "Nouveau questionnaire"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Le titre et la description sont visibles par les patients."
              : "Le questionnaire est créé en brouillon : vous ajouterez ensuite les questions."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="q-title" label="Titre" error={errors.title?.message} required>
            <Input {...fieldAria("q-title", errors.title?.message)} {...form.register("title")} />
          </FormField>
          <FormField
            id="q-description"
            label="Description"
            error={errors.description?.message}
            hint="Une ou deux phrases pour expliquer l'objectif aux patients."
          >
            <Textarea
              rows={3}
              {...fieldAria("q-description", errors.description?.message)}
              {...form.register("description")}
            />
          </FormField>
          {editing ? null : (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Usage</legend>
              <Controller
                control={form.control}
                name="category"
                render={({ field }) => (
                  <RadioGroup
                    value={field.value ?? "SATISFACTION"}
                    onValueChange={field.onChange}
                    className="grid gap-2"
                  >
                    {QUESTIONNAIRE_CATEGORIES.map((value) => (
                      <Label
                        key={value}
                        htmlFor={`q-category-${value}`}
                        className="has-data-[state=checked]:border-primary flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 font-normal"
                      >
                        <RadioGroupItem
                          id={`q-category-${value}`}
                          value={value}
                          className="mt-0.5"
                        />
                        <span>
                          <span className="block font-medium">
                            {QUESTIONNAIRE_CATEGORY_LABELS[value]}
                          </span>
                          <span className="text-muted-foreground block text-xs">
                            {value === "SATISFACTION"
                              ? "Alimente le tableau de bord d'expérience patient."
                              : "Évaluation clinique envoyée à chaque bilan ; réponses réservées à l'équipe soignante."}
                          </span>
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                )}
              />
            </fieldset>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="submit" disabled={pending}>
              {editing ? "Enregistrer" : "Créer le brouillon"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
