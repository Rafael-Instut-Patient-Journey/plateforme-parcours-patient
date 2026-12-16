import type { Metadata } from "next"
import { Users } from "lucide-react"
import { EmptyState } from "@/components/notice"
import { PageHeader } from "@/components/page-header"
import { PatientTable } from "@/components/patient-table"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getMyPatients } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.patients.title }
}

export default async function PatientsPage() {
  const profile = await requireProfile(["coordinator", "practitioner", "secretary"])
  const { t } = await getT()
  const rows = await getMyPatients(profile)
  const clinical = profile.role !== "secretary"

  return (
    <div>
      <PageHeader
        title={profile.role === "practitioner" ? t.staff.patients.titleMine : t.staff.patients.title}
        lead={clinical ? t.staff.patients.leadClinical : t.staff.patients.leadSecretary}
      />
      {rows.length === 0 ? (
        <EmptyState icon={<Users />} title={profile.role === "practitioner" ? t.staff.patients.emptyClinical : t.staff.patients.empty} />
      ) : (
        <PatientTable rows={rows} clinical={clinical} />
      )}
    </div>
  )
}
