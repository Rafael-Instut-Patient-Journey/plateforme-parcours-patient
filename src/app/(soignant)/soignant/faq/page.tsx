import type { Metadata } from "next";
import { FaqBrowser } from "@/components/faq/faq-browser";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";
import { listPublishedFaq } from "@/modules/faq/service";

export const metadata: Metadata = { title: "FAQ patients" };

export default async function DoctorFaqPage() {
  const user = await requireRole("SOIGNANT");
  const categories = await listPublishedFaq(user);

  return (
    <>
      <PageHeader
        title="FAQ patients"
        description="Ce que lisent vos patients dans leur espace (gérée par le secrétariat)."
      />
      <div className="max-w-3xl">
        <FaqBrowser categories={categories} />
      </div>
    </>
  );
}
