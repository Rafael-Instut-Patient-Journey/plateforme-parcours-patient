import type { Metadata } from "next"
import { DashboardView } from "@/components/dashboard-view"
import { PageHeader } from "@/components/page-header"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getDashboard } from "@/lib/server/data"
import { parsePeriod } from "@/lib/periods"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.dashboard.title }
}

/** Administration : indicateurs anonymisés (D5). */
export default async function AdminIndicators({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const profile = await requireProfile(["admin"])
  const { t, lang } = await getT()
  const months = parsePeriod((await searchParams).mois)
  const d = await getDashboard(profile, months)
  return (
    <div>
      <PageHeader title={t.dashboard.title} lead={t.dashboard.lead} />
      <DashboardView d={d} t={t} lang={lang} />
    </div>
  )
}
