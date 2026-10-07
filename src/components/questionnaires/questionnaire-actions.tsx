"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Send } from "lucide-react";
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
import { useServerAction } from "@/hooks/use-action";
import {
  duplicateQuestionnaireAction,
  publishQuestionnaireAction,
} from "@/modules/questionnaires/actions";

export function PublishButton({
  questionnaireId,
  disabled,
}: {
  questionnaireId: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useServerAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={disabled}>
          <Send aria-hidden />
          Publier
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publier le questionnaire ?</DialogTitle>
          <DialogDescription>
            Une fois publié, il pourra être envoyé aux patients et ses questions ne seront plus
            modifiables, afin que toutes les réponses restent comparables. Pour le faire évoluer,
            vous pourrez le dupliquer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button
            disabled={pending}
            onClick={() =>
              run(
                () => publishQuestionnaireAction(questionnaireId),
                () => setOpen(false),
              )
            }
          >
            Publier
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DuplicateButton({ questionnaireId }: { questionnaireId: string }) {
  const router = useRouter();
  const { pending, run } = useServerAction();
  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        run(
          () => duplicateQuestionnaireAction(questionnaireId),
          (copy) => copy && router.push(`/secretariat/questionnaires/${copy.id}`),
        )
      }
    >
      <Copy aria-hidden />
      Dupliquer
    </Button>
  );
}
