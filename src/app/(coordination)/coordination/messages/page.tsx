import type { Metadata } from "next";
import { StaffInbox } from "@/components/messages/staff-messages";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  const user = await requireRole("COORDINATION");
  return <StaffInbox user={user} basePath="/coordination" />;
}
