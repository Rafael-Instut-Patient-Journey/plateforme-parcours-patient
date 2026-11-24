import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Inbox, Lock } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { AssignDialog } from "@/components/questionnaires/assign-dialog";
import { QuestionnaireMetaDialog } from "@/components/questionnaires/new-questionnaire-dialog";
import { QuestionListEditor } from "@/components/questionnaires/question-list-editor";
import { QuestionPreview } from "@/components/questionnaires/question-preview";
import { DuplicateButton, PublishButton } from "@/components/questionnaires/questionnaire-actions";
import { InstituteBadge, QuestionnaireStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { QUESTIONNAIRE_CATEGORY_LABELS } from "@/modules/questionnaires/labels";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import { listPatientOptions } from "@/modules/patients/service";
import { getQuestionnaire, listResponses } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Questionnaire" };

export default async function QuestionnairePage({
  params,
}: PageProps<"/secretariat/questionnaires/[id]">) {
  const user = await requireRole("SECRETARIAT");
  const { id } = await params;
  const questionnaire = await getQuestionnaire(user, id);
  if (!questionnaire) notFound();
  const draft = questionnaire.status === "DRAFT";

  const [patients, responses] = draft
    ? [[], { total: 0, items: [] }]
    : await Promise.all([listPatientOptions(user), listResponses(user, id)]);

  return (
    <>
      <Link
        href="/secretariat/questionnaires"
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Questionnaires
      </Link>
      <PageHeader
        title={questionnaire.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <QuestionnaireStatusBadge status={questionnaire.status} />
            <Badge variant="outline" className="rounded-md">
              {QUESTIONNAIRE_CATEGORY_LABELS[questionnaire.category]}
            </Badge>
            {questionnaire.description}
          </span>
        }
        actions={
          draft ? (
            <>
              <QuestionnaireMetaDialog
                questionnaireId={questionnaire.id}
                defaultValues={{
                  title: questionnaire.title,
                  description: questionnaire.description,
                  category: questionnaire.category,
                }}
              />
              <PublishButton
                questionnaireId={questionnaire.id}
                disabled={questionnaire.questions.length === 0}
              />
            </>
          ) : (
            <>
              <DuplicateButton questionnaireId={questionnaire.id} />
              <AssignDialog
                questionnaireId={questionnaire.id}
                title={questionnaire.title}
                patients={patients}
              />
            </>
          )
        }
      />

      {draft ? (
        <div className="max-w-3xl">
          <QuestionListEditor
            questionnaireId={questionnaire.id}
            questions={questionnaire.questions}
          />
        </div>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
          <section aria-labelledby="questions-title" className="space-y-3">
            <h2 id="questions-title" className="flex items-center gap-2 font-semibold">
              Questions
              <span className="text-muted-foreground flex items-center gap-1 text-xs font-normal">
                <Lock className="size-3.5" aria-hidden />
                verrouillées depuis la publication
              </span>
            </h2>
            <ol className="space-y-2">
              {questionnaire.questions.map((question, index) => (
                <QuestionPreview key={question.id} question={question} index={index} />
              ))}
            </ol>
          </section>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Réponses reçues ({responses.total})</CardTitle>
            </CardHeader>
            <CardContent>
              {questionnaire.category !== "SATISFACTION" ? (
                <EmptyState
                  compact
                  icon={Lock}
                  title="Réponses réservées à l'équipe soignante"
                  description="Ce questionnaire est une évaluation clinique : ses réponses sont des données de santé, consultables par la coordination et l'équipe de soin."
                />
              ) : responses.items.length === 0 ? (
                <EmptyState
                  compact
                  icon={Inbox}
                  title="Aucune réponse pour le moment"
                  description="Envoyez le questionnaire à des patients : leurs réponses apparaîtront ici."
                />
              ) : (
                <ul className="divide-y">
                  {responses.items.map((r) => (
                    <li key={r.assignmentId}>
                      <Link
                        href={`/secretariat/questionnaires/${questionnaire.id}/reponses/${r.assignmentId}`}
                        className="hover:bg-muted/60 -mx-2 flex items-center gap-3 rounded-md px-2 py-2.5"
                      >
                        <span className="flex-1 text-sm font-medium">
                          {r.patient.firstName} {r.patient.lastName}
                        </span>
                        <InstituteBadge institute={r.patient.institute} />
                        <span className="text-muted-foreground text-xs tabular-nums">
                          {formatDateTime(r.submittedAt)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {responses.total > responses.items.length ? (
                <p className="text-muted-foreground mt-3 text-xs">
                  {responses.items.length} réponses les plus récentes affichées. Les indicateurs
                  agrégés sont dans le tableau de bord d&apos;expérience patient.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </>
  );
}
