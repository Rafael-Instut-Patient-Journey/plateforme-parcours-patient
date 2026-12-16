import type { Metadata } from "next"
import { FaqList } from "@/components/faq-list"
import { PageHeader } from "@/components/page-header"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getPublishedFaq } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.faq.title }
}

export default async function PatientFaq() {
  const profile = await requireProfile(["patient"])
  const { t } = await getT()
  const entries = await getPublishedFaq(profile)
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.faq.title} lead={t.faq.lead} />
      <FaqList entries={entries} />
    </div>
  )
}
