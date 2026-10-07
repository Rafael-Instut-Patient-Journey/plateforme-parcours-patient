import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  DIMENSION_LABELS,
  QUESTION_TYPE_LABELS,
  isChoiceType,
} from "@/modules/questionnaires/labels";
import type { QuestionView } from "@/modules/questionnaires/service";

export function QuestionPreview({
  question,
  index,
  actions,
}: {
  question: QuestionView;
  index: number;
  actions?: ReactNode;
}) {
  return (
    <li className="bg-card flex gap-3 rounded-xl border p-4">
      <span className="bg-secondary text-secondary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
        {index + 1}
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-medium">{question.label}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline" className="rounded-md">
            {QUESTION_TYPE_LABELS[question.type]}
          </Badge>
          {question.dimension ? (
            <Badge variant="secondary" className="rounded-md">
              {DIMENSION_LABELS[question.dimension]}
            </Badge>
          ) : null}
          <Badge variant="outline" className="text-muted-foreground rounded-md">
            {question.required ? "Obligatoire" : "Facultative"}
          </Badge>
        </div>
        {isChoiceType(question.type) ? (
          <ul className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {question.options.map((option) => (
              <li key={option}>• {option}</li>
            ))}
          </ul>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-start gap-1">{actions}</div> : null}
    </li>
  );
}
