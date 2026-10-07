import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Accueil" };

export default async function SecretariatHomePage() {
  const user = await requireRole("SECRETARIAT");
  return <PageHeader title="Secrétariat" description={`Bonjour ${user.name}.`} />;
}
