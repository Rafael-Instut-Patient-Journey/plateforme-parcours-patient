import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { NotFoundError } from "@/lib/errors";
import { ResponseView } from "@/components/questionnaires/response-view";
import { requireRole } from "@/modules/auth/session";
import { getResponse } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Réponse" };

export default async function CoordinationResponsePage({
  params,
}: PageProps<"/coordination/patients/[id]/questionnaires/[assignmentId]">) {
  const user = await requireRole("COORDINATION");
  const { id, assignmentId } = await params;
  // getResponse checks that the patient belongs to the doctor (otherwise: not found).
  const response = await getResponse(user, assignmentId).catch((error: unknown) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });
  if (!response || response.patient.id !== id) notFound();

  return (
    <>
      <Link
        href={`/coordination/patients/${id}`}
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {response.patient.firstName} {response.patient.lastName}
      </Link>
      <PageHeader title={response.questionnaire.title} />
      <div className="max-w-4xl">
        <ResponseView response={response} />
      </div>
    </>
  );
}
