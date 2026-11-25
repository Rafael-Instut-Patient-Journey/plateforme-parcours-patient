import type { Metadata } from "next";
import { StaffThread } from "@/components/messages/staff-messages";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Conversation" };

export default async function ThreadPage({ params }: PageProps<"/soignant/messages/[id]">) {
  const user = await requireRole("SOIGNANT");
  const { id } = await params;
  return <StaffThread user={user} patientId={id} basePath="/soignant" />;
}
