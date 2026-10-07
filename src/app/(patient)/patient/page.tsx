import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Accueil" };

export default async function PatientHomePage() {
  const user = await requireRole("PATIENT");
  return <PageHeader title={`Bonjour ${user.name}`} description="Bienvenue dans votre espace." />;
}
