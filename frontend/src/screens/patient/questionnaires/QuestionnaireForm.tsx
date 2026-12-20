import { Check } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { cn } from "cn";

import type { Questionnaire } from "../../../api/questionnaires";
import { useSubmitQuestionnaire } from "../../../api/questionnaires";
import { Button } from "../../../components/forms/Button";

type Props = { questionnaire: Questionnaire; onSubmitted: (score: number) => void; headingId?: string };

/**
 * A questionnaire to answer: quality of life at a pathway milestone, or satisfaction at the end. On a wide screen the title, progress and list of questions stay
 * beside the questions, so the patient always sees how far they are; on a phone it reads as one
 * column with full-width answers.
 */
export function QuestionnaireForm({ questionnaire, onSubmitted, headingId }: Props) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const submit = useSubmitQuestionnaire();
  const formId = useId();
  const answered = Object.keys(answers).length;
  const total = questionnaire.questions.length;
  const progressPercent = total > 0 ? (answered / total) * 100 : 0;
  const questionId = (id: string) => `${formId}-q-${id}`;

  function send(event: FormEvent) {
    event.preventDefault();
    submit.mutate(
      { instrument: questionnaire.instrument, answers },
      { onSuccess: (result) => onSubmitted(result.score) },
    );
  }

  return (
    <form className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8" onSubmit={send}>
      <div className="flex flex-col gap-5 rounded-card bg-primary-soft p-6 md:p-8 lg:sticky lg:top-6 lg:col-span-4">
        <div className="flex flex-col gap-1">
          {questionnaire.milestone && (
            <p className="text-sm font-semibold text-primary">
              {t(`questionnaireMilestones.${questionnaire.milestone}`)}
            </p>
          )}
          <h2 id={headingId} className="text-2xl leading-tight font-semibold tracking-tight">
            {questionnaire.title}
          </h2>
        </div>
        <p className="text-lg leading-relaxed">{questionnaire.introduction}</p>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <strong className="text-sm font-semibold">{t("questionnaire.progress")}</strong>
            <span className="text-sm text-muted-foreground" aria-live="polite">
              {t("questionnaire.answered", { count: answered, total })}
            </span>
          </div>
          <Progress value={progressPercent} className="h-2 bg-card" aria-label={t("questionnaire.progress")} />
        </div>

        {/* The questions at a glance, each a shortcut to its answers. */}
        <ol className="flex flex-col gap-0.5 max-lg:hidden">
          {questionnaire.questions.map((question, index) => {
            const done = answers[question.id] !== undefined;
            return (
              <li key={question.id}>
                <a
                  href={`#${questionId(question.id)}`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-card"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums",
                      done ? "bg-primary text-primary-foreground" : "border border-border-strong bg-card",
                    )}
                  >
                    {done ? <Check size={14} strokeWidth={3} /> : index + 1}
                  </span>
                  <span className={cn("min-w-0", done && "text-muted-foreground")}>
                    {question.text}
                    {done && <span className="sr-only"> · {t("questionnaire.done")}</span>}
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
        {questionnaire.questions.map((question, index) => {
          const legendId = `${formId}-${question.id}`;
          return (
            <div
              key={question.id}
              id={questionId(question.id)}
              className="scroll-mt-24 rounded-card border border-border bg-card p-5 shadow-card md:p-7"
            >
              <fieldset className="min-w-0">
                <legend id={legendId} className="mb-4 flex flex-col gap-1">
                  <span className="text-sm text-muted-foreground">
                    {t("questionnaire.questionOf", { index: index + 1, total })}
                  </span>
                  <span className="text-xl leading-snug font-semibold tracking-tight">{question.text}</span>
                </legend>
                <ChoiceChips
                  aria-labelledby={legendId}
                  name={question.id}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-5"
                  value={answers[question.id] === undefined ? "" : String(answers[question.id])}
                  onValueChange={(next) => setAnswers((previous) => ({ ...previous, [question.id]: Number(next) }))}
                >
                  {questionnaire.choices.map((choice) => (
                    <ChoiceChip key={choice.value} value={String(choice.value)} className="min-h-14 px-3 text-base">
                      {choice.label}
                    </ChoiceChip>
                  ))}
                </ChoiceChips>
              </fieldset>
            </div>
          );
        })}

        <div className="flex flex-col gap-3 rounded-card border border-border bg-card p-5 md:flex-row md:items-center md:justify-between md:p-7">
          <p className="text-muted-foreground">
            {answered < total ? t("questionnaire.remaining", { count: total - answered }) : t("questionnaire.ready")}
          </p>
          <Button
            type="submit"
            size="lg"
            className="max-md:w-full"
            pending={submit.isPending}
            disabled={answered < total}
          >
            {t("questionnaire.submit")}
          </Button>
        </div>
        {submit.isError && <FieldError>{t("questionnaire.failed")}</FieldError>}
      </div>
    </form>
  );
}
