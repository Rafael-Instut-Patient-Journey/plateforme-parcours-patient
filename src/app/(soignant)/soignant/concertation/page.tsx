import type { Metadata } from "next";
import { RctBoard } from "@/components/rct/rct-board";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Concertation" };

export default async function ConcertationPage() {
  const user = await requireRole("SOIGNANT");
  return <RctBoard user={user} basePath="/soignant" />;
}
