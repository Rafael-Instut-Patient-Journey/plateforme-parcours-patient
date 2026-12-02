import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";

import type { Questionnaire } from "../../../api/questionnaires";
import { useSubmitQuestionnaire } from "../../../api/questionnaires";
import { Button } from "../../../components/forms/Button";

type Props = { questionnaire: Questionnaire; onSubmitted: (score: number) => void };

export function QuestionnaireForm({ questionnaire, onSubmitted }: Props) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const submit = useSubmitQuestionnaire();
  const formId = useId();
  const answered = Object.keys(answers).length;
  const total = questionnaire.questions.length;
  const progressPercent = total > 0 ? (answered / total) * 100 : 0;

  function send(event: FormEvent) {
    event.preventDefault();
    submit.mutate(
      { instrument: questionnaire.instrument, answers },
      { onSuccess: (result) => onSubmitted(result.score) },
    );
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={send}>
      <p className="text-lg leading-relaxed">{questionnaire.introduction}</p>

      <div className="flex flex-col gap-2">
        <div className="flex justify-between gap-3 text-sm text-muted-foreground">
          <strong className="font-semibold">{t("questionnaire.progress")}</strong>
          <span aria-live="polite">{t("questionnaire.answered", { count: answered, total })}</span>
        </div>
        <Progress value={progressPercent} className="h-1.5" aria-label={t("questionnaire.progress")} />
      </div>

      {questionnaire.questions.map((question) => {
        const legendId = `${formId}-${question.id}`;
        return (
          <fieldset key={question.id} className="min-w-0 border-b border-border pb-6">
            <legend id={legendId} className="mb-3 text-lg font-semibold">
              {question.text}
            </legend>
            <ChoiceChips
              aria-labelledby={legendId}
              name={question.id}
              value={answers[question.id] === undefined ? "" : String(answers[question.id])}
              onValueChange={(next) => setAnswers((previous) => ({ ...previous, [question.id]: Number(next) }))}
            >
              {questionnaire.choices.map((choice) => (
                <ChoiceChip key={choice.value} value={String(choice.value)} className="min-h-12 px-5">
                  {choice.label}
                </ChoiceChip>
              ))}
            </ChoiceChips>
          </fieldset>
        );
      })}

      {submit.isError && <FieldError>{t("questionnaire.failed")}</FieldError>}

      <div>
        <Button type="submit" size="lg" pending={submit.isPending} disabled={answered < total}>
          {t("questionnaire.submit")}
        </Button>
      </div>
    </form>
  );
}
