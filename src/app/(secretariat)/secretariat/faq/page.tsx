import type { Metadata } from "next";
import { FaqAdmin } from "@/components/faq/faq-admin";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";
import { listFaqForAdmin } from "@/modules/faq/service";

export const metadata: Metadata = { title: "FAQ" };

export default async function FaqAdminPage() {
  const user = await requireRole("SECRETARIAT");
  const categories = await listFaqForAdmin(user);

  return (
    <>
      <PageHeader
        title="FAQ"
        description="Questions fréquentes affichées dans l'espace patient. Seules les questions publiées sont visibles."
      />
      <div className="max-w-4xl">
        <FaqAdmin categories={categories} />
      </div>
    </>
  );
}
