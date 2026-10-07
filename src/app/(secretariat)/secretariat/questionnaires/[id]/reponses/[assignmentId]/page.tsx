import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ResponseView } from "@/components/questionnaires/response-view";
import { requireRole } from "@/modules/auth/session";
import { getResponse } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Réponse" };

export default async function SecretariatResponsePage({
  params,
}: PageProps<"/secretariat/questionnaires/[id]/reponses/[assignmentId]">) {
  const user = await requireRole("SECRETARIAT");
  const { id, assignmentId } = await params;
  const response = await getResponse(user, assignmentId);
  if (!response || response.questionnaire.id !== id) notFound();

  return (
    <>
      <Link
        href={`/secretariat/questionnaires/${id}`}
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {response.questionnaire.title}
      </Link>
      <PageHeader title="Réponse au questionnaire" description={response.questionnaire.title} />
      <div className="max-w-4xl">
        <ResponseView response={response} />
      </div>
    </>
  );
}
