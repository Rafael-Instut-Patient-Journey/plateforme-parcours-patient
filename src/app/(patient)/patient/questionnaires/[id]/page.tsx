import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { QuestionnaireRunner } from "@/components/questionnaires/questionnaire-runner";
import { Button } from "@/components/ui/button";
import { NotFoundError } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { getAssignmentForAnswering } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Questionnaire" };

export default async function AnswerQuestionnairePage({
  params,
}: PageProps<"/patient/questionnaires/[id]">) {
  const user = await requireRole("PATIENT");
  const { id } = await params;
  // Another patient's questionnaire id behaves exactly like an unknown id.
  const assignment = await getAssignmentForAnswering(user, id).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!assignment) notFound();

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link
        href="/patient/questionnaires"
        className="text-muted-foreground inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Questionnaires
      </Link>
      {assignment.status === "COMPLETED" ? (
        <div className="bg-card space-y-4 rounded-2xl border p-8 text-center">
          <CircleCheck className="text-success mx-auto size-10" aria-hidden />
          <h1 className="text-xl font-semibold">Vous avez déjà répondu à ce questionnaire</h1>
          <p className="text-muted-foreground">Merci pour votre participation.</p>
          <Button asChild size="lg">
            <Link href="/patient">Retour à l&apos;accueil</Link>
          </Button>
        </div>
      ) : (
        <QuestionnaireRunner
          assignmentId={assignment.id}
          title={assignment.title}
          description={assignment.description}
          questions={assignment.questions}
          draft={assignment.draft}
        />
      )}
    </div>
  );
}
