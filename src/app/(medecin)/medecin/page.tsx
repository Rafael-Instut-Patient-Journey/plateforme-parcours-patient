import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DoctorHomePage() {
  const user = await requireRole("MEDECIN");
  return <PageHeader title="Tableau de bord" description={`Bonjour ${user.name}.`} />;
}
