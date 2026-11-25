import type { Metadata } from "next";
import { TriangleAlert } from "lucide-react";
import { MessageThread } from "@/components/messages/message-thread";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";
import { getThread } from "@/modules/messages/service";

export const metadata: Metadata = { title: "Messages" };

export default async function PatientMessagesPage() {
  const user = await requireRole("PATIENT");
  const messages = await getThread(user);
  return (
    <>
      <PageHeader
        title="Messages"
        description="Écrivez à votre équipe de soin : les soignants qui vous suivent et votre coordinatrice."
      />
      <p className="bg-warning-soft text-warning mb-4 flex gap-2 rounded-lg p-3 text-sm">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        Cette messagerie n&apos;est pas adaptée aux urgences. En cas d&apos;urgence, appelez le 15.
      </p>
      <MessageThread
        initial={messages}
        viewer="patient"
        emptyText="Aucun message pour le moment. Votre équipe vous répond les jours ouvrés."
      />
    </>
  );
}
