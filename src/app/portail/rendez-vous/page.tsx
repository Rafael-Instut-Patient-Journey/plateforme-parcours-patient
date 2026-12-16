import type { Metadata } from "next"
import { CalendarDays } from "lucide-react"
import { AppointmentList } from "@/components/appointment-list"
import { EmptyState } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { requireProfile } from "@/lib/auth"
import { fmtDateTime } from "@/lib/format"
import { getT } from "@/lib/i18n/server"
import { getMyAppointments } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.patient.appointments.title }
}

/** Rendez-vous du patient : il déplace ou annule les siens, jusqu'à 24 h avant. */
export default async function AppointmentsPage() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const { appointments, notice } = await getMyAppointments(profile)
  // « change » est renseigné par la base pour tout rendez-vous encore prévu.
  const upcoming = appointments.filter((a) => a.change !== null)
  const past = appointments.filter((a) => a.change === null).reverse()

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.patient.appointments.title} lead={t.patient.appointments.lead(notice)} />

      <section aria-labelledby="upcoming" className="mb-10">
        <SectionTitle id="upcoming" aside={upcoming.length ? <Badge variant="count">{upcoming.length}</Badge> : null}>
          {t.patient.appointments.upcoming}
        </SectionTitle>
        <AppointmentList
          appointments={upcoming}
          notice={notice}
          empty={
            <EmptyState icon={<CalendarDays />} title={t.patient.home.noAppointment}>
              {t.patient.home.noAppointmentHelp}
            </EmptyState>
          }
        />
      </section>

      <section aria-labelledby="past">
        <SectionTitle id="past">{t.patient.appointments.past}</SectionTitle>
        {past.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.patient.appointments.pastEmpty}</p>
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-card">
            {past.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="font-medium">{a.kind}</p>
                  <p className="text-sm text-muted-foreground">
                    {fmtDateTime(lang, a.starts_at)}
                    {a.practitioner ? ` · ${a.practitioner}` : ""}
                  </p>
                </div>
                <Badge variant={a.status === "attended" ? "success" : a.status === "no_show" ? "warning" : "neutral"}>
                  {t.apptStatus[a.status as keyof typeof t.apptStatus] ?? a.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
