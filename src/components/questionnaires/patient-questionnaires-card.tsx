import type { ReactNode } from "react";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { AssignmentStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatShortDate } from "@/lib/format";
import type { AssignmentListItem } from "@/modules/questionnaires/service";

/** Questionnaires sent to a patient, with links to the completed responses (staff view). */
export function PatientQuestionnairesCard({
  assignments,
  responseHref,
  action,
}: {
  assignments: AssignmentListItem[];
  /** Builds the link to a completed response. */
  responseHref: (assignmentId: string, questionnaireId: string) => string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="text-primary size-5" aria-hidden />
          Questionnaires
        </CardTitle>
        {action}
      </CardHeader>
      <CardContent>
        {assignments.length === 0 ? (
          <EmptyState compact icon={ClipboardList} title="Aucun questionnaire envoyé" />
        ) : (
          <ul className="divide-y">
            {assignments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <div className="min-w-48 flex-1">
                  {a.status === "COMPLETED" ? (
                    <Link
                      href={responseHref(a.id, a.questionnaire.id)}
                      className="font-medium hover:underline"
                    >
                      {a.questionnaire.title}
                    </Link>
                  ) : (
                    <span className="font-medium">{a.questionnaire.title}</span>
                  )}
                  <p className="text-muted-foreground text-xs">
                    Envoyé le {formatShortDate(a.sentAt)}
                    {a.sentBy ? ` par ${a.sentBy.name}` : ""}
                    {a.response ? ` · répondu le ${formatShortDate(a.response.submittedAt)}` : ""}
                    {a.status === "PENDING" && a.hasDraft ? " · réponse en cours" : ""}
                  </p>
                </div>
                <AssignmentStatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
