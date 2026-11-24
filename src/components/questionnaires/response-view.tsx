import { InstituteBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { DIMENSION_LABELS, likertLabel } from "@/modules/questionnaires/labels";
import type { ResponseDetail } from "@/modules/questionnaires/service";

export function AnswerValue({ item }: { item: ResponseDetail["items"][number] }) {
  const { question } = item;
  const empty = <span className="text-muted-foreground italic">Sans réponse</span>;
  switch (question.type) {
    case "LIKERT_5":
      return item.valueNumber === null ? (
        empty
      ) : (
        <span>
          <strong className="font-semibold">{item.valueNumber}/5</strong> ·{" "}
          {likertLabel(item.question, item.valueNumber)}
        </span>
      );
    case "NPS_0_10":
      return item.valueNumber === null ? (
        empty
      ) : (
        <strong className="font-semibold">{item.valueNumber}/10</strong>
      );
    case "SINGLE_CHOICE":
      return item.valueText ? <span>{item.valueText}</span> : empty;
    case "MULTI_CHOICE":
      return item.valueJson?.length ? <span>{item.valueJson.join(", ")}</span> : empty;
    case "FREE_TEXT":
      return item.valueText ? (
        <blockquote className="border-primary/40 border-l-2 pl-3 whitespace-pre-line italic">
          {item.valueText}
        </blockquote>
      ) : (
        empty
      );
  }
}

export function ResponseView({ response }: { response: ResponseDetail }) {
  return (
    <Card>
      <CardHeader className="space-y-1">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          {response.patient.firstName} {response.patient.lastName}
          <InstituteBadge institute={response.patient.institute} />
        </CardTitle>
        <p className="text-muted-foreground text-sm">
          Envoyé le {formatDateTime(response.sentAt)} · répondu le{" "}
          {formatDateTime(response.submittedAt)}
        </p>
      </CardHeader>
      <CardContent>
        <ol className="divide-y">
          {response.items.map((item, index) => (
            <li
              key={item.question.id}
              className="grid gap-1 py-3 sm:grid-cols-[1fr_16rem] sm:gap-6"
            >
              <p className="text-sm">
                <span className="text-muted-foreground mr-2">{index + 1}.</span>
                {item.question.label}
                {item.question.dimension ? (
                  <span className="text-muted-foreground ml-2 text-xs">
                    ({DIMENSION_LABELS[item.question.dimension]})
                  </span>
                ) : null}
              </p>
              <div className="text-sm">
                <AnswerValue item={item} />
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
