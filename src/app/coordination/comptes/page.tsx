import type { Metadata } from "next"
import { PatientAccounts } from "@/components/patient-accounts"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getLocalInvitationLinks, getPatientAccounts } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.admin.accounts.title }
}

export default async function AccountsPage() {
  const profile = await requireProfile(["secretary"])
  const [accounts, links] = await Promise.all([getPatientAccounts(profile), getLocalInvitationLinks()])
  return <PatientAccounts accounts={accounts} links={links} />
}
