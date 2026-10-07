"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ListPlus, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServerAction } from "@/hooks/use-action";
import { deleteQuestionAction, moveQuestionAction } from "@/modules/questionnaires/actions";
import type { QuestionView } from "@/modules/questionnaires/service";
import { QuestionFormDialog } from "./question-form-dialog";
import { QuestionPreview } from "./question-preview";

export function QuestionListEditor({
  questionnaireId,
  questions,
}: {
  questionnaireId: string;
  questions: QuestionView[];
}) {
  const { pending, run } = useServerAction();
  const [toDelete, setToDelete] = useState<QuestionView | null>(null);

  return (
    <div className="space-y-3">
      {questions.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-8 text-center text-sm">
          Aucune question pour le moment. Ajoutez la première question ci-dessous.
        </p>
      ) : (
        <ol className="space-y-2">
          {questions.map((question, index) => (
            <QuestionPreview
              key={question.id}
              question={question}
              index={index}
              actions={
                <>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || index === 0}
                    onClick={() => run(() => moveQuestionAction(question.id, "up"))}
                    aria-label={`Monter la question ${index + 1}`}
                  >
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || index === questions.length - 1}
                    onClick={() => run(() => moveQuestionAction(question.id, "down"))}
                    aria-label={`Descendre la question ${index + 1}`}
                  >
                    <ArrowDown aria-hidden />
                  </Button>
                  <QuestionFormDialog
                    questionnaireId={questionnaireId}
                    question={question}
                    trigger={
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Modifier la question ${index + 1}`}
                      >
                        <Pencil aria-hidden />
                      </Button>
                    }
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setToDelete(question)}
                    aria-label={`Supprimer la question ${index + 1}`}
                  >
                    <Trash2 className="text-destructive" aria-hidden />
                  </Button>
                </>
              }
            />
          ))}
        </ol>
      )}

      <QuestionFormDialog
        questionnaireId={questionnaireId}
        trigger={
          <Button variant="outline" className="w-full border-dashed" size="lg">
            <ListPlus aria-hidden />
            Ajouter une question
          </Button>
        }
      />

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer cette question ?</DialogTitle>
            <DialogDescription>{toDelete?.label}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Annuler
            </Button>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                toDelete &&
                run(
                  () => deleteQuestionAction(toDelete.id),
                  () => setToDelete(null),
                )
              }
            >
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
