import type { Metadata } from "next"
import Link from "next/link"
import { BellRing, CalendarClock, ClipboardList, PhoneCall } from "lucide-react"
import { EmptyState } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireProfile } from "@/lib/auth"
import { daysFromNow, fmtDate, fmtNumber } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getAlerts, getCallList, getMyPatients } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.today.title }
}

const rowLink =
  "flex min-h-14 flex-col gap-1 px-4 py-3 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none sm:flex-row sm:items-center sm:justify-between sm:gap-4"

/**
 * « Aujourd'hui » : quatre listes, dans l'ordre où l'équipe doit agir.
 * Des rangées, pas des tuiles : chaque ligne mène à la fiche du patient.
 */
export default async function TodayPage() {
  const profile = await requireProfile(["coordinator", "practitioner", "secretary"])
  const { t, lang } = await getT()
  const clinical = profile.role !== "secretary"

  const [patients, calls, alerts] = await Promise.all([
    getMyPatients(profile),
    getCallList(profile),
    clinical ? getAlerts(profile) : Promise.resolve([]),
  ])

  const openAlerts = alerts.filter((a) => !a.acknowledged_at)
  const toCall = calls
    .filter((c) => c.status === "to_call" && (profile.role !== "practitioner" || c.in_my_team))
    .sort((a, b) => (a.priority || 9) - (b.priority || 9))
  const overdue = patients.filter((p) => p.overdue_count > 0).sort((a, b) => b.overdue_count - a.overdue_count)
  const reviews = patients
    .filter((p) => p.next_review_at && daysFromNow(p.next_review_at) >= 0 && daysFromNow(p.next_review_at) <= 30)
    .sort((a, b) => a.next_review_at!.localeCompare(b.next_review_at!))

  const today = new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(new Date())

  const more = (href: string, n: number, shown: number) =>
    n > shown ? (
      <Button asChild variant="ghost" size="sm">
        <Link href={href}>
          {t.common.seeAll} ({n})
        </Link>
      </Button>
    ) : n ? (
      <Badge variant="count">{n}</Badge>
    ) : null

  return (
    <div>
      <PageHeader title={t.staff.today.title} lead={t.staff.today.lead}>
        <p className="mb-1 text-sm font-medium text-muted-foreground first-letter:uppercase">{today}</p>
      </PageHeader>

      <div className="grid gap-x-10 gap-y-10 xl:grid-cols-2">
        {clinical ? (
          <section aria-labelledby="today-alerts">
            <SectionTitle id="today-alerts" aside={more("/coordination/alertes", openAlerts.length, 5)}>
              {t.staff.today.alerts}
            </SectionTitle>
            {openAlerts.length === 0 ? (
              <EmptyState icon={<BellRing />} title={t.staff.today.alertsEmpty} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {openAlerts.slice(0, 5).map((a) => (
                  <li key={a.id}>
                    <Link href={`/coordination/patients/${a.patient_id}`} className={rowLink}>
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {a.first_name} {a.last_name}
                        </span>
                        <span className="block text-sm text-muted-foreground">
                          {pick(lang, a.label, a.label_en)} :{" "}
                          <span className="tabular font-medium text-foreground">
                            {fmtNumber(lang, a.value, 0)}
                            {a.unit ?? ""}
                          </span>
                          {a.previous_value != null ? (
                            <span className="tabular"> ({fmtNumber(lang, a.previous_value, 0)})</span>
                          ) : null}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                        <Badge variant={a.kind === "worsened" ? "warning" : "destructive"}>{t.alertKinds[a.kind]}</Badge>
                        <span className="tabular">{fmtDate(lang, a.created_at)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        <section aria-labelledby="today-calls">
          <SectionTitle id="today-calls" aside={more("/coordination/relances", toCall.length, 5)}>
            {t.staff.today.calls}
          </SectionTitle>
          {toCall.length === 0 ? (
            <EmptyState icon={<PhoneCall />} title={t.staff.today.callsEmpty} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {toCall.slice(0, 5).map((c) => (
                <li key={c.patient_id}>
                  <Link href="/coordination/relances" className={rowLink}>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {c.first_name} {c.last_name}
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {[
                          c.missed_count ? t.staff.detail.missed(c.missed_count) : null,
                          c.days_since_contact != null ? t.staff.detail.daysSince(c.days_since_contact) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm">
                      {c.priority === 1 ? (
                        <Badge variant="warning">{t.staff.calls.priority1}</Badge>
                      ) : (
                        <Badge variant="neutral">{t.staff.calls.priority2}</Badge>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="today-overdue">
          <SectionTitle id="today-overdue" aside={overdue.length ? <Badge variant="count">{overdue.length}</Badge> : null}>
            {t.staff.today.overdue}
          </SectionTitle>
          {overdue.length === 0 ? (
            <EmptyState icon={<ClipboardList />} title={t.staff.today.overdueEmpty} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {overdue.slice(0, 8).map((p) => (
                <li key={p.patient_id}>
                  <Link href={`/coordination/patients/${p.patient_id}?onglet=questionnaires`} className={rowLink}>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {p.first_name} {p.last_name}
                      </span>
                      <span className="block text-sm text-muted-foreground">{p.stage ?? t.staff.patients.none}</span>
                    </span>
                    <Badge variant="warning">{t.staff.patients.overdue(p.overdue_count)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="today-reviews">
          <SectionTitle id="today-reviews" aside={reviews.length ? <Badge variant="count">{reviews.length}</Badge> : null}>
            {t.staff.today.reviews}
          </SectionTitle>
          {reviews.length === 0 ? (
            <EmptyState icon={<CalendarClock />} title={t.staff.today.reviewsEmpty} />
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {reviews.slice(0, 8).map((p) => (
                <li key={p.patient_id}>
                  <Link href={`/coordination/patients/${p.patient_id}`} className={rowLink}>
                    <span className="min-w-0">
                      <span className="block font-semibold">
                        {p.first_name} {p.last_name}
                      </span>
                      <span className="block text-sm text-muted-foreground">{p.stage ?? t.staff.patients.none}</span>
                    </span>
                    <span className="tabular shrink-0 text-sm">
                      <span className="font-medium">{fmtDate(lang, p.next_review_at)}</span>
                      <span className="text-muted-foreground"> · {t.staff.today.dueDays(daysFromNow(p.next_review_at!))}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
