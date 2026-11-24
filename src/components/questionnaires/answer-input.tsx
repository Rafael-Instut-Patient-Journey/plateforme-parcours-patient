"use client";

import { Check } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { likertLabel } from "@/modules/questionnaires/labels";
import type { AnswerValue } from "@/modules/questionnaires/schemas";
import type { QuestionView } from "@/modules/questionnaires/service";

const optionClass = (selected: boolean) =>
  cn(
    "flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border bg-card px-4 py-3 text-left text-base transition-colors",
    "has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-3",
    selected ? "border-primary bg-secondary font-medium" : "hover:bg-muted/60",
  );

function Marker({ selected, square }: { selected: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-5 shrink-0 items-center justify-center border-2",
        square ? "rounded-md" : "rounded-full",
        selected ? "border-primary bg-primary text-primary-foreground" : "border-input",
      )}
    >
      {selected ? <Check className="size-3.5" strokeWidth={3} /> : null}
    </span>
  );
}

/** Large, touch-friendly inputs for one question (native radios/checkboxes underneath). */
export function AnswerInput({
  question,
  value,
  onChange,
  describedBy,
}: {
  question: QuestionView;
  value: AnswerValue | undefined;
  onChange: (value: AnswerValue | undefined) => void;
  describedBy?: string;
}) {
  const name = `q-${question.id}`;

  switch (question.type) {
    case "LIKERT_5":
      return (
        <div role="radiogroup" aria-describedby={describedBy} className="grid gap-2">
          {[5, 4, 3, 2, 1].map((score) => (
            <label key={score} className={optionClass(value === score)}>
              <input
                type="radio"
                name={name}
                value={score}
                checked={value === score}
                onChange={() => onChange(score)}
                className="sr-only"
              />
              <Marker selected={value === score} />
              <span className="flex-1">{likertLabel(question, score)}</span>
              <span className="text-muted-foreground text-sm tabular-nums">{score}/5</span>
            </label>
          ))}
        </div>
      );

    case "NPS_0_10":
      return (
        <div aria-describedby={describedBy} className="space-y-2">
          <div role="radiogroup" className="grid grid-cols-6 gap-2 sm:grid-cols-11">
            {Array.from({ length: 11 }, (_, score) => (
              <label
                key={score}
                className={cn(
                  "flex h-12 cursor-pointer items-center justify-center rounded-xl border bg-card text-base font-medium tabular-nums transition-colors",
                  "has-[:focus-visible]:ring-ring/50 has-[:focus-visible]:ring-3",
                  value === score
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:bg-muted/60",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={score}
                  checked={value === score}
                  onChange={() => onChange(score)}
                  className="sr-only"
                  aria-label={`${score} sur 10`}
                />
                {score}
              </label>
            ))}
          </div>
          <div className="text-muted-foreground flex justify-between text-xs">
            <span>0 · Pas du tout probable</span>
            <span>10 · Très probable</span>
          </div>
        </div>
      );

    case "SINGLE_CHOICE":
      return (
        <div role="radiogroup" aria-describedby={describedBy} className="grid gap-2">
          {question.options.map((option) => (
            <label key={option} className={optionClass(value === option)}>
              <input
                type="radio"
                name={name}
                value={option}
                checked={value === option}
                onChange={() => onChange(option)}
                className="sr-only"
              />
              <Marker selected={value === option} />
              <span>{option}</span>
            </label>
          ))}
        </div>
      );

    case "MULTI_CHOICE": {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div role="group" aria-describedby={describedBy} className="grid gap-2">
          {question.options.map((option) => {
            const checked = selected.includes(option);
            return (
              <label key={option} className={optionClass(checked)}>
                <input
                  type="checkbox"
                  name={name}
                  value={option}
                  checked={checked}
                  onChange={() =>
                    onChange(
                      checked
                        ? selected.filter((o) => o !== option)
                        : question.options.filter((o) => o === option || selected.includes(o)),
                    )
                  }
                  className="sr-only"
                />
                <Marker selected={checked} square />
                <span>{option}</span>
              </label>
            );
          })}
          <p className="text-muted-foreground text-xs">Plusieurs réponses possibles.</p>
        </div>
      );
    }

    case "FREE_TEXT": {
      const text = typeof value === "string" ? value : "";
      return (
        <div className="space-y-1">
          <Textarea
            rows={5}
            value={text}
            maxLength={2000}
            onChange={(e) => onChange(e.target.value)}
            aria-describedby={describedBy}
            aria-label={question.label}
            placeholder="Votre réponse…"
            className="text-base"
          />
          <p className="text-muted-foreground text-right text-xs">{text.length} / 2 000</p>
        </div>
      );
    }
  }
}
