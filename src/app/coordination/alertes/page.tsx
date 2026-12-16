import type { Metadata } from "next"
import Link from "next/link"
import { BellRing } from "lucide-react"
import { EmptyState } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { AckAlertButton } from "@/components/staff-actions"
import { Badge } from "@/components/ui/badge"
import { requireProfile } from "@/lib/auth"
import { fmtDate, fmtNumber } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getAlerts } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.alerts.title }
}

/** Alertes de score (D2 / D9) : la liste est filtrée en base par l'équipe de soins (RLS). */
export default async function AlertsPage() {
  const profile = await requireProfile(["coordinator", "practitioner"])
  const { t, lang } = await getT()
  const alerts = await getAlerts(profile)
  const open = alerts.filter((a) => !a.acknowledged_at)
  const recent = alerts.filter((a) => a.acknowledged_at)

  return (
    <div className="max-w-4xl">
      <PageHeader title={t.staff.alerts.title} lead={t.staff.alerts.lead} />

      <section aria-labelledby="open-title" className="mb-12">
        <SectionTitle id="open-title" aside={open.length ? <Badge variant="count">{open.length}</Badge> : null}>
          {t.staff.alerts.open}
        </SectionTitle>
        {open.length === 0 ? (
          <EmptyState icon={<BellRing />} title={t.staff.alerts.empty}>
            {t.staff.alerts.emptyHelp}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
            {open.map((a) => {
              const label = pick(lang, a.label, a.label_en)
              const value = `${fmtNumber(lang, a.value, 0)}${a.unit ?? ""}`
              const prev = a.previous_value != null ? `${fmtNumber(lang, a.previous_value, 0)}${a.unit ?? ""}` : null
              const name = `${a.first_name} ${a.last_name}`
              return (
                <li key={a.id} className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/coordination/patients/${a.patient_id}`}
                        className="font-semibold underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                      >
                        {name}
                      </Link>
                      <Badge variant={a.kind === "worsened" ? "warning" : "destructive"}>{t.alertKinds[a.kind]}</Badge>
                    </p>
                    <p className="tabular mt-1 text-sm text-muted-foreground">
                      {label} : <span className="font-medium text-foreground">{t.staff.detail.alertValue(value, prev)}</span>
                      {" · "}
                      {fmtDate(lang, a.created_at)}
                    </p>
                  </div>
                  <AckAlertButton alertId={a.id} label={`${name} · ${label} : ${value}`} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-title">
        <SectionTitle id="recent-title">{t.staff.alerts.recent}</SectionTitle>
        {recent.length === 0 ? (
          <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
            {t.staff.alerts.recentEmpty}
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
            {recent.map((a) => (
              <li key={a.id} className="px-4 py-3 text-sm">
                <p>
                  <Link
                    href={`/coordination/patients/${a.patient_id}`}
                    className="font-medium underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
                  >
                    {a.first_name} {a.last_name}
                  </Link>
                  <span className="text-muted-foreground">
                    {" · "}
                    {pick(lang, a.label, a.label_en)}{" "}
                    <span className="tabular">
                      {fmtNumber(lang, a.value, 0)}
                      {a.unit ?? ""}
                    </span>
                  </span>
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  {t.staff.detail.acked(a.acknowledged_by ?? t.common.unknown, fmtDate(lang, a.acknowledged_at))}
                  {a.ack_note ? <span className="italic"> : « {a.ack_note} »</span> : null}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
