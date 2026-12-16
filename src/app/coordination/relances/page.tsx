import type { Metadata } from "next"
import Link from "next/link"
import { Phone, PhoneCall } from "lucide-react"
import { EmptyState, Notice } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { DetectButton, FollowupActions } from "@/components/staff-actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { requireProfile } from "@/lib/auth"
import { fmtDate } from "@/lib/format"
import { getT } from "@/lib/i18n/server"
import { getActiveRule, getCallList, type CallRow } from "@/lib/server/data"
import type { Profile } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.calls.title }
}

function Facts({ c, t, lang }: { c: CallRow; t: Awaited<ReturnType<typeof getT>>["t"]; lang: "fr" | "en" }) {
  const facts = [
    c.missed_count ? t.staff.detail.missed(c.missed_count) : null,
    c.days_since_contact != null ? t.staff.detail.daysSince(c.days_since_contact) : null,
    c.call_attempts ? t.staff.calls.attempts(c.call_attempts) : null,
    c.last_call_at ? t.staff.calls.lastCall(fmtDate(lang, c.last_call_at)) : null,
    c.next_appointment ? t.staff.calls.nextAppt(fmtDate(lang, c.next_appointment)) : t.staff.calls.noNextAppt,
  ].filter(Boolean)
  return <p className="mt-1 text-sm text-muted-foreground">{facts.join(" · ")}</p>
}

function PatientName({ c, profile }: { c: CallRow; profile: Profile }) {
  const canOpen = profile.role !== "practitioner" || c.in_my_team
  const name = `${c.first_name} ${c.last_name}`
  return canOpen ? (
    <Link
      href={`/coordination/patients/${c.patient_id}?onglet=presence`}
      className="font-semibold underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {name}
    </Link>
  ) : (
    <span className="font-semibold">{name}</span>
  )
}

/** D3 + D7 : la liste d'appels, et la décision en un clic après l'appel. */
export default async function CallsPage() {
  const profile = await requireProfile(["coordinator", "practitioner", "secretary"])
  const { t, lang } = await getT()
  const [calls, rule] = await Promise.all([getCallList(profile), getActiveRule(profile)])
  const toCall = calls.filter((c) => c.status === "to_call")
  const paused = calls.filter((c) => c.status === "paused")
  const lost = calls.filter((c) => c.status === "lost")
  const canDetect = profile.role === "coordinator" || profile.role === "secretary"

  return (
    <div className="max-w-5xl">
      <PageHeader title={t.staff.calls.title} lead={t.staff.calls.lead} actions={canDetect ? <DetectButton /> : null} />

      {rule ? (
        <Notice tone="info" title={t.staff.calls.rule} className="mb-10">
          <p>{t.staff.calls.ruleText(rule.missed_appointments, rule.days_without_contact)}</p>
          <p className="mt-1 opacity-80">{t.staff.calls.ruleProvisional}</p>
        </Notice>
      ) : null}

      <section aria-labelledby="tocall-title" className="mb-12">
        <SectionTitle id="tocall-title" aside={toCall.length ? <Badge variant="count">{toCall.length}</Badge> : null}>
          {t.staff.calls.toCall}
        </SectionTitle>
        {toCall.length === 0 ? (
          <EmptyState icon={<PhoneCall />} title={t.staff.calls.empty}>
            {t.staff.calls.emptyHelp}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
            {toCall.map((c) => (
              <li key={c.patient_id} className="flex flex-col gap-4 px-4 py-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <PatientName c={c} profile={profile} />
                    {c.priority === 1 ? (
                      <Badge variant="warning" title={t.staff.calls.priorityHelp1}>
                        {t.staff.calls.priority1}
                      </Badge>
                    ) : (
                      <Badge variant="neutral" title={t.staff.calls.priorityHelp2}>
                        {t.staff.calls.priority2}
                      </Badge>
                    )}
                    {profile.role === "practitioner" && !c.in_my_team ? (
                      <span className="text-xs text-muted-foreground">{t.staff.calls.notInTeam}</span>
                    ) : null}
                  </p>
                  <Facts c={c} t={t} lang={lang} />
                  {c.phone ? (
                    <Button asChild variant="link" size="sm" className="mt-1 h-auto px-0">
                      <a href={`tel:${c.phone.replace(/\s/g, "")}`}>
                        <Phone aria-hidden="true" />
                        <span className="tabular">{c.phone}</span>
                      </a>
                    </Button>
                  ) : null}
                </div>
                <div className="shrink-0">
                  <FollowupActions
                    compact
                    patientId={c.patient_id}
                    patientName={`${c.first_name} ${c.last_name}`}
                    role={profile.role}
                    status={c.status}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="paused-title">
          <SectionTitle id="paused-title" aside={paused.length ? <Badge variant="count">{paused.length}</Badge> : null}>
            {t.staff.calls.paused}
          </SectionTitle>
          {paused.length === 0 ? (
            <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
              {t.staff.calls.pausedEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {paused.map((c) => (
                <li key={c.patient_id} className="px-4 py-3">
                  <PatientName c={c} profile={profile} />
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {[c.reason, c.paused_until ? t.staff.detail.pausedUntil(fmtDate(lang, c.paused_until)) : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {lost.length ? (
          <section aria-labelledby="lost-title">
            <SectionTitle id="lost-title" aside={<Badge variant="count">{lost.length}</Badge>}>
              {t.staff.calls.lost}
            </SectionTitle>
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {lost.map((c) => (
                <li key={c.patient_id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <PatientName c={c} profile={profile} />
                    {c.reason ? <p className="mt-0.5 text-sm text-muted-foreground">{c.reason}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  )
}
