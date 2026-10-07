"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Save } from "lucide-react";
import { FormField, fieldAria } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-action";
import { addNoteAction } from "@/modules/clinical/actions";
import { noteInputSchema, type NoteInput } from "@/modules/clinical/measures";

export function NoteForm({
  patientId,
  appointmentId,
}: {
  patientId: string;
  /** Links the note to the consultation in progress, when there is one. */
  appointmentId?: string | null;
}) {
  const { pending, run } = useServerAction();
  const form = useForm<NoteInput>({
    resolver: zodResolver(noteInputSchema),
    defaultValues: { content: "", appointmentId: appointmentId ?? null },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    run(
      () => addNoteAction(patientId, values),
      () => form.reset({ content: "", appointmentId: appointmentId ?? null }),
    ),
  );

  return (
    <form onSubmit={onSubmit} className="space-y-3" noValidate aria-label="Nouvelle note">
      <FormField
        id="note-content"
        label="Nouvelle note de consultation"
        error={errors.content?.message}
        hint={appointmentId ? "La note sera rattachée à la consultation en cours." : undefined}
      >
        <Textarea
          rows={4}
          placeholder="Observations, conseils, suite du parcours…"
          {...fieldAria("note-content", errors.content?.message)}
          {...form.register("content")}
        />
      </FormField>
      <Button type="submit" disabled={pending}>
        <Save aria-hidden />
        Enregistrer la note
      </Button>
    </form>
  );
}
