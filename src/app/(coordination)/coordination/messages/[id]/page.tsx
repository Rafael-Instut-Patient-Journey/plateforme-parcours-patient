import type { Metadata } from "next";
import { StaffThread } from "@/components/messages/staff-messages";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Conversation" };

export default async function ThreadPage({ params }: PageProps<"/coordination/messages/[id]">) {
  const user = await requireRole("COORDINATION");
  const { id } = await params;
  return <StaffThread user={user} patientId={id} basePath="/coordination" />;
}
