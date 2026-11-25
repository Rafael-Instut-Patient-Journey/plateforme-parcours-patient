import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileUser } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { NotFoundError } from "@/lib/errors";
import type { CurrentUser } from "@/modules/auth/types";
import { listThreads, viewThread } from "@/modules/messages/service";
import { getPatient } from "@/modules/patients/service";
import { MessageThread } from "./message-thread";
import { ThreadList } from "./thread-list";

/** The staff inbox (soignant: care team; coordination: every patient). */
export async function StaffInbox({ user, basePath }: { user: CurrentUser; basePath: string }) {
  const threads = await listThreads(user);
  return (
    <>
      <PageHeader
        title="Messages"
        description="Les échanges avec vos patients. La liste se met à jour automatiquement."
      />
      <ThreadList initial={threads} basePath={basePath} />
    </>
  );
}

/** One patient's thread, opened from the inbox (audited). */
export async function StaffThread({
  user,
  patientId,
  basePath,
}: {
  user: CurrentUser;
  patientId: string;
  basePath: string;
}) {
  // The opening is audited as a messaging access (not as a file view).
  const patient = await getPatient(user, patientId);
  if (!patient) notFound();
  let messages;
  try {
    messages = await viewThread(user, patientId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  const name = `${patient.firstName} ${patient.lastName}`;
  return (
    <>
      <Link
        href={`${basePath}/messages`}
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Messages
      </Link>
      <PageHeader
        title={name}
        description="Conversation avec le patient, visible par son équipe de soin et la coordination."
        actions={
          <Button asChild variant="outline">
            <Link href={`${basePath}/patients/${patient.id}`}>
              <FileUser aria-hidden />
              Fiche patient
            </Link>
          </Button>
        }
      />
      <div className="max-w-3xl">
        <MessageThread
          initial={messages}
          patientId={patient.id}
          viewer="staff"
          emptyText="Aucun message : vous pouvez écrire le premier."
        />
      </div>
    </>
  );
}
