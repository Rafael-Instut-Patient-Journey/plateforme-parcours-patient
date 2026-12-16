import type { Metadata } from "next"
import { FaqAdmin } from "@/components/faq-admin"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getAllFaq } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.admin.faq.title }
}

/** Administration : gestion de la FAQ (A3). */
export default async function AdminFaq() {
  const profile = await requireProfile(["admin"])
  return <FaqAdmin entries={await getAllFaq(profile)} />
}
