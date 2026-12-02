import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import type { Questionnaire } from "../../../api/questionnaires";
import { useSubmitQuestionnaire } from "../../../api/questionnaires";
import { Button } from "../../../components/forms/Button";

type Props = { questionnaire: Questionnaire; onSubmitted: (score: number) => void };

export function QuestionnaireForm({ questionnaire, onSubmitted }: Props) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const submit = useSubmitQuestionnaire();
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
    <form className="rf-form rf-questionnaire" onSubmit={send}>
      <p className="rf-lead">{questionnaire.introduction}</p>

      <div className="rf-questionnaire__progress">
        <div>
          <strong>{t("questionnaire.progress")}</strong>
          <span aria-live="polite">{t("questionnaire.answered", { count: answered, total })}</span>
        </div>
        <progress value={progressPercent} max={100} aria-label={t("questionnaire.progress")} />
      </div>
      {questionnaire.questions.map((question) => (
        <fieldset key={question.id} className="rf-question">
          <legend>{question.text}</legend>
          <div className="rf-choices">
            {questionnaire.choices.map((choice) => (
              <label key={choice.value} className="rf-choice">
                <input
                  type="radio"
                  name={question.id}
                  value={choice.value}
                  checked={answers[question.id] === choice.value}
                  onChange={() => setAnswers((previous) => ({ ...previous, [question.id]: choice.value }))}
                />
                <span>{choice.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}

      {submit.isError && (
        <p className="rf-field__error" role="alert">
          {t("questionnaire.failed")}
        </p>
      )}

      <div className="rf-questionnaire__footer">
        <Button type="submit" pending={submit.isPending} disabled={answered < total}>
          {t("questionnaire.submit")}
        </Button>
      </div>
    </form>
  );
}
