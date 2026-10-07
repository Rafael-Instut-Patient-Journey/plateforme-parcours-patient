import type { Metadata } from "next";
import { FaqBrowser } from "@/components/faq/faq-browser";
import { requireRole } from "@/modules/auth/session";
import { listPublishedFaq } from "@/modules/faq/service";

export const metadata: Metadata = { title: "Questions fréquentes" };

export default async function PatientFaqPage() {
  const user = await requireRole("PATIENT");
  const categories = await listPublishedFaq(user);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Questions fréquentes</h1>
        <p className="text-muted-foreground">Les réponses aux questions les plus courantes.</p>
      </div>
      <FaqBrowser categories={categories} />
    </div>
  );
}
