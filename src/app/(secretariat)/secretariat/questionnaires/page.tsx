import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { QuestionnaireMetaDialog } from "@/components/questionnaires/new-questionnaire-dialog";
import { QuestionnaireStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { QUESTIONNAIRE_CATEGORY_LABELS } from "@/modules/questionnaires/labels";
import { formatPercent } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import { listQuestionnaires } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Questionnaires" };

export default async function QuestionnairesPage() {
  const user = await requireRole("SECRETARIAT");
  const questionnaires = await listQuestionnaires(user);

  return (
    <>
      <PageHeader
        title="Questionnaires"
        description="Satisfaction et expérience patient : création, publication, envoi et réponses."
        actions={<QuestionnaireMetaDialog />}
      />
      {questionnaires.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Aucun questionnaire pour le moment"
          description="Créez un premier questionnaire de satisfaction : il restera en brouillon jusqu'à sa publication."
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {questionnaires.map((q) => (
            <li key={q.id}>
              <Link
                href={`/secretariat/questionnaires/${q.id}`}
                className="bg-card hover:border-primary/40 focus-visible:ring-ring/50 flex h-full flex-col gap-3 rounded-xl border p-5 transition-colors outline-none focus-visible:ring-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <ClipboardList className="text-primary size-5 shrink-0" aria-hidden />
                  <span className="flex flex-wrap justify-end gap-1.5">
                    <Badge variant="outline" className="rounded-md">
                      {QUESTIONNAIRE_CATEGORY_LABELS[q.category]}
                    </Badge>
                    <QuestionnaireStatusBadge status={q.status} />
                  </span>
                </div>
                <div className="flex-1 space-y-1">
                  <h2 className="font-semibold">{q.title}</h2>
                  {q.description ? (
                    <p className="text-muted-foreground line-clamp-2 text-sm">{q.description}</p>
                  ) : null}
                </div>
                <dl className="text-muted-foreground grid grid-cols-3 gap-2 border-t pt-3 text-xs">
                  <div>
                    <dt>Questions</dt>
                    <dd className="text-foreground text-base font-semibold">{q.questionCount}</dd>
                  </div>
                  <div>
                    <dt>Envois</dt>
                    <dd className="text-foreground text-base font-semibold">{q.assignmentCount}</dd>
                  </div>
                  <div>
                    <dt>Taux de réponse</dt>
                    <dd className="text-foreground text-base font-semibold">
                      {q.assignmentCount ? formatPercent(q.responseCount / q.assignmentCount) : "—"}
                    </dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
