"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { saveDraftAction, submitResponseAction } from "@/modules/questionnaires/actions";
import { answerSchema, type AnswerMap, type AnswerValue } from "@/modules/questionnaires/schemas";
import type { QuestionView } from "@/modules/questionnaires/service";
import { AnswerInput } from "./answer-input";

type Props = {
  assignmentId: string;
  title: string;
  description: string;
  questions: QuestionView[];
  draft: { step: number; answers: AnswerMap };
};

/**
 * One question per screen (PLAN.md §7). Each step is validated with the same
 * Zod schema as the server, and the draft is saved when moving forward.
 */
export function QuestionnaireRunner({ assignmentId, title, description, questions, draft }: Props) {
  const [step, setStep] = useState(draft.step);
  const [answers, setAnswers] = useState<AnswerMap>(draft.answers);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  const question = questions[step];
  const isLast = step === questions.length - 1;
  const progress = Math.round(((done ? questions.length : step) / questions.length) * 100);
  const errorId = `answer-error-${question?.id}`;

  function setAnswer(value: AnswerValue | undefined) {
    setError(null);
    setAnswers((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[question.id];
      else next[question.id] = value;
      return next;
    });
  }

  function validateCurrent(): boolean {
    let value: AnswerValue | undefined = answers[question.id];
    if (typeof value === "string" && !value.trim() && !question.required) value = undefined;
    const parsed = answerSchema(question).safeParse(value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Merci de répondre à cette question.");
      return false;
    }
    return true;
  }

  function next() {
    if (!validateCurrent()) return;
    if (isLast) return submit();
    const nextStep = step + 1;
    setStep(nextStep);
    startTransition(async () => {
      const result = await saveDraftAction(assignmentId, { step: nextStep, answers });
      if (result.ok) setSavedAt(new Date());
    });
  }

  function submit() {
    startTransition(async () => {
      const result = await submitResponseAction(assignmentId, answers);
      if (result.ok) setDone(true);
      else setError(result.error);
    });
  }

  if (done) {
    return (
      <div className="bg-card space-y-5 rounded-2xl border p-8 text-center">
        <CircleCheck className="text-success mx-auto size-12" aria-hidden />
        <div className="space-y-2" role="status">
          <h1 className="text-2xl font-semibold">Merci pour vos réponses</h1>
          <p className="text-muted-foreground">
            Elles ont bien été transmises à l&apos;équipe et nous aideront à améliorer votre
            accompagnement.
          </p>
        </div>
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href="/patient">Retour à l&apos;accueil</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="space-y-1">
          <p className="text-muted-foreground text-sm">{title}</p>
          {step === 0 && description ? (
            <p className="text-muted-foreground text-sm">{description}</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="font-medium">
              Question {step + 1} sur {questions.length}
            </span>
            <span className="text-muted-foreground" aria-live="polite">
              {savedAt ? "Brouillon enregistré" : ""}
            </span>
          </div>
          <Progress value={progress} aria-label={`Progression : ${progress} %`} />
        </div>
      </header>

      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          next();
        }}
      >
        <fieldset className="space-y-4" aria-describedby={error ? errorId : undefined}>
          <legend className="text-xl leading-snug font-semibold">
            {question.label}
            {question.required ? null : (
              <span className="text-muted-foreground ml-2 text-sm font-normal">(facultatif)</span>
            )}
          </legend>
          <AnswerInput
            key={question.id}
            question={question}
            value={answers[question.id]}
            onChange={setAnswer}
            describedBy={error ? errorId : undefined}
          />
        </fieldset>

        {error ? (
          <p id={errorId} role="alert" className="text-destructive text-sm font-medium">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            size="lg"
            disabled={step === 0 || pending}
            onClick={() => {
              setError(null);
              setStep(step - 1);
            }}
          >
            <ArrowLeft aria-hidden />
            Précédent
          </Button>
          <Button type="submit" size="lg" disabled={pending} className="sm:min-w-48">
            {isLast ? (
              <>
                <Send aria-hidden />
                Envoyer mes réponses
              </>
            ) : (
              <>
                Suivant
                <ArrowRight aria-hidden />
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
