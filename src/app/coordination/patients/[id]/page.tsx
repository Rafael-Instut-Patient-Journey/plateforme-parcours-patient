import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, CalendarDays, ClipboardList, LineChart, MessagesSquare, ShieldAlert } from "lucide-react"
import { cn } from "cn"
import { recordCharterOnSite } from "@/app/actions/charter"
import { ConsentForm } from "@/components/consent-form"
import { EmptyState, Notice } from "@/components/notice"
import { SectionTitle } from "@/components/page-header"
import { PatientEvolution } from "@/components/score-chart"
import { AckAlertButton, AssignStageForm, FollowupActions, ReminderButton } from "@/components/staff-actions"
import { StageTrack } from "@/components/stage-track"
import { AssignmentBadge, FollowupBadge } from "@/components/status"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { requireProfile } from "@/lib/auth"
import { daysFromNow, fmtDate, fmtDateTime, fmtNumber, isoDatePlus } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getCareTitles, getPatientOverview, getPublishedCharterId, getThreads, type SeriesPoint } from "@/lib/server/data"
import type { ConsentType, Stage } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.patients.colPatient }
}

const TABS = ["evolution", "questionnaires", "presence", "charte", "rdv"] as const
type Tab = (typeof TABS)[number]

/** Bilan initial comparé au dernier passage du QLQ-C30, échelle par échelle. */
function compareQlq(series: SeriesPoint[]) {
  const qlq = series.filter((s) => s.questionnaire === "qlq_c30_initial")
  const responses = new Set(qlq.map((s) => s.response_id))
  if (responses.size < 2) return null
  const byScale = new Map<string, SeriesPoint[]>()
  for (const s of qlq) byScale.set(s.scale, [...(byScale.get(s.scale) ?? []), s])
  return [...byScale.values()]
    .map((pts) => {
      const sorted = [...pts].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
      const first = sorted[0]!
      const last = sorted[sorted.length - 1]!
      const delta = last.value - first.value
      // Repère usuel du QLQ-C30 : un écart d'au moins 10 points sur 100 se remarque.
      const better = first.direction === "symptom" ? delta <= -10 : delta >= 10
      const worse = first.direction === "symptom" ? delta >= 10 : delta <= -10
      return { ...last, first: first.value, last: last.value, delta, verdict: better ? "improved" : worse ? "worsened" : "stable" } as const
    })
    .sort((a, b) => a.position - b.position)
}

export default async function PatientRecord({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ onglet?: string; saisi?: string }>
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams])
  const profile = await requireProfile(["coordinator", "practitioner", "secretary"])
  const { t, lang } = await getT()
  const o = await getPatientOverview(profile, id)

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2 mb-4">
      <Link href="/coordination/patients">
        <ArrowLeft aria-hidden="true" />
        {profile.role === "practitioner" ? t.staff.patients.titleMine : t.staff.patients.title}
      </Link>
    </Button>
  )

  if (!o.allowed) {
    return (
      <div className="max-w-2xl">
        {back}
        <EmptyState icon={<ShieldAlert />} title={t.staff.detail.denied}>
          {t.staff.detail.deniedBody}
        </EmptyState>
      </div>
    )
  }
  if (!o.found) notFound()

  const clinical = o.access === "clinical"
  const canSend = profile.role === "coordinator" || profile.role === "secretary"
  const name = `${o.patient.first_name} ${o.patient.last_name}`

  const [cares, charter, threads] = await Promise.all([
    getCareTitles(profile, o.pathway?.cares ?? []),
    canSend ? getPublishedCharterId(profile) : Promise.resolve(null),
    // Un patient sans compte n'apparaît pas dans les conversations.
    clinical ? getThreads(profile) : Promise.resolve([]),
  ])

  const doneStages = [
    ...new Set(o.assignments.filter((a) => a.status === "completed" && a.stage).map((a) => a.stage as Stage)),
  ]
  const stageDates: Partial<Record<Stage, string>> = {}
  for (const a of o.assignments)
    if (a.status === "completed" && a.stage && a.completed_at && !stageDates[a.stage])
      stageDates[a.stage] = fmtDate(lang, a.completed_at)
  const currentStage: Stage | null = !doneStages.includes("initial")
    ? "initial"
    : !doneStages.includes("final")
      ? "followup"
      : null
  const suggestedStage: Stage = currentStage ?? "final"
  const suggestedDue =
    o.pathway?.next_review_at && daysFromNow(o.pathway.next_review_at) > 0 ? o.pathway.next_review_at.slice(0, 10) : isoDatePlus(14)

  const openAlerts = (o.alerts ?? []).filter((a) => !a.acknowledged_at)
  const ackedAlerts = (o.alerts ?? []).filter((a) => a.acknowledged_at).slice(0, 5)
  const compare = clinical && o.series ? compareQlq(o.series) : null

  const latestConsent = new Map<ConsentType, (typeof o.consents)[number]>()
  for (const c of [...o.consents].sort((a, b) => b.signed_at.localeCompare(a.signed_at)))
    if (!latestConsent.has(c.type)) latestConsent.set(c.type, c)

  const available: Tab[] = clinical ? [...TABS] : TABS.filter((x) => x !== "evolution")
  const tab: Tab = available.includes(sp.onglet as Tab) ? (sp.onglet as Tab) : available[0]!
  const pendingCount = o.assignments.filter((a) => a.status === "pending" || a.status === "in_progress").length

  return (
    <div>
      {back}

      {/* En-tête : qui, où en est le parcours, et l'état de présence. */}
      <header className="mb-6 flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight sm:text-[30px]">{name}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-muted-foreground">
            {o.patient.birth_year ? <span>{t.staff.detail.born(o.patient.birth_year)}</span> : null}
            {o.pathway?.stage ? <span>· {o.pathway.stage}</span> : null}
            {o.pathway?.started_at ? <span>· {t.staff.detail.since(fmtDate(lang, o.pathway.started_at, "long"))}</span> : null}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <FollowupBadge status={o.followup?.status ?? null} t={t} />
            {clinical && openAlerts.length ? (
              <Badge variant="destructive">
                {t.staff.detail.openAlerts} : {openAlerts.length}
              </Badge>
            ) : null}
            {latestConsent.size === 0 ? <Badge variant="warning">{t.staff.detail.charterNone}</Badge> : null}
          </div>
          {threads.some((x) => x.contact_id === id) ? (
            <Button asChild variant="outline" className="mt-4">
              <Link href={`/coordination/messages/${id}`}>
                <MessagesSquare aria-hidden="true" />
                {t.staff.detail.write}
              </Link>
            </Button>
          ) : null}
        </div>
        <div className="w-full max-w-sm lg:w-80">
          <StageTrack done={doneStages} current={currentStage} t={t} dates={stageDates} />
        </div>
      </header>

      {sp.saisi ? (
        <Notice tone="success" role="status" className="mb-6">
          {t.staff.detail.entered}
        </Notice>
      ) : null}

      <Tabs defaultValue={tab}>
        <div className="-mx-1 mb-6 overflow-x-auto overflow-y-hidden px-1 pb-1.5">
          <TabsList variant="line" className="h-auto! w-max">
            {available.map((k) => (
              <TabsTrigger key={k} value={k} className="h-11 px-3 text-[15px]">
                {k === "evolution"
                  ? t.staff.detail.tabs.evolution
                  : k === "questionnaires"
                    ? t.staff.detail.tabs.questionnaires
                    : k === "presence"
                      ? t.staff.detail.tabs.presence
                      : k === "charte"
                        ? t.staff.detail.tabs.charter
                        : t.staff.detail.tabs.appointments}
                {k === "evolution" && openAlerts.length ? (
                  <span className="ml-1 inline-block size-2 rounded-full bg-destructive" aria-hidden="true" />
                ) : null}
                {k === "questionnaires" && pendingCount ? (
                  <span className="tabular ml-1 text-xs text-muted-foreground">{pendingCount}</span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        {/* ------------------------------------------------------------ Évolution */}
        {clinical ? (
          <TabsContent value="evolution" className="flex flex-col gap-10">
            {openAlerts.length || ackedAlerts.length ? (
              <section aria-labelledby="alerts-title">
                <SectionTitle id="alerts-title" aside={openAlerts.length ? <Badge variant="count">{openAlerts.length}</Badge> : null}>
                  {openAlerts.length ? t.staff.detail.openAlerts : t.staff.detail.readAlerts}
                </SectionTitle>
                <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                  {openAlerts.map((a) => {
                    const label = pick(lang, a.label, a.label_en)
                    const value = `${fmtNumber(lang, a.value, 0)}${a.unit ?? ""}`
                    const prev = a.previous != null ? `${fmtNumber(lang, a.previous, 0)}${a.unit ?? ""}` : null
                    return (
                      <li key={a.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{label}</span>
                            <Badge variant={a.kind === "worsened" ? "warning" : "destructive"}>{t.alertKinds[a.kind]}</Badge>
                          </p>
                          <p className="tabular mt-1 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">{t.staff.detail.alertValue(value, prev)}</span>
                            {" · "}
                            {fmtDate(lang, a.created_at)}
                          </p>
                        </div>
                        <AckAlertButton alertId={a.id} label={`${name} · ${label} : ${value}`} />
                      </li>
                    )
                  })}
                  {ackedAlerts.map((a) => (
                    <li key={a.id} className="px-4 py-3 text-sm text-muted-foreground">
                      <span className="font-medium text-foreground">{pick(lang, a.label, a.label_en)}</span>{" "}
                      <span className="tabular">
                        {fmtNumber(lang, a.value, 0)}
                        {a.unit ?? ""}
                      </span>
                      {" · "}
                      {t.staff.detail.acked(a.acknowledged_by ?? t.common.unknown, fmtDate(lang, a.acknowledged_at))}
                      {a.ack_note ? <span className="italic"> : « {a.ack_note} »</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="chart-title">
              <SectionTitle id="chart-title">{t.staff.detail.chartTitle}</SectionTitle>
              <p className="-mt-1 mb-5 max-w-2xl text-sm text-muted-foreground">{t.staff.detail.chartLead}</p>
              {o.series && o.series.length ? (
                <div className="rounded-card border border-border bg-card p-4 sm:p-6">
                  <PatientEvolution series={o.series} defaultScale={openAlerts[0]?.scale ?? "QL2"} />
                </div>
              ) : (
                <EmptyState icon={<LineChart />} title={t.staff.detail.noScores}>
                  {t.staff.detail.noScoresHelp}
                </EmptyState>
              )}
            </section>

            {o.series && o.series.length ? (
              <section aria-labelledby="compare-title">
                <SectionTitle id="compare-title">{t.staff.detail.compareTitle}</SectionTitle>
                <p className="-mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">{t.staff.detail.compareLead}</p>
                {compare ? (
                  <div className="relative overflow-x-auto rounded-card border border-border bg-card">
                    <table className="w-full text-sm">
                      <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                        <tr>
                          <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.detail.colScale}</th>
                          <th scope="col" className="px-4 py-2.5 text-right font-medium">{t.staff.detail.colStart}</th>
                          <th scope="col" className="px-4 py-2.5 text-right font-medium">{t.staff.detail.colLatest}</th>
                          <th scope="col" className="px-4 py-2.5 text-right font-medium">{t.staff.detail.colChange}</th>
                          <th scope="col" className="px-4 py-2.5 font-medium">
                            <span className="sr-only">{t.staff.detail.colChange}</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {compare.map((r) => (
                          <tr key={r.scale}>
                            <th scope="row" className="px-4 py-2.5 text-left font-medium">
                              {pick(lang, r.label, r.label_en)}
                              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                {r.direction === "symptom" ? t.staff.detail.lowerBetter : t.staff.detail.higherBetter}
                              </span>
                            </th>
                            <td className="tabular px-4 py-2.5 text-right text-muted-foreground">{fmtNumber(lang, r.first, 0)}</td>
                            <td className="tabular px-4 py-2.5 text-right font-semibold">{fmtNumber(lang, r.last, 0)}</td>
                            <td className="tabular px-4 py-2.5 text-right">
                              {r.delta > 0 ? "+" : ""}
                              {fmtNumber(lang, r.delta, 0)}
                            </td>
                            <td className="px-4 py-2.5">
                              {r.verdict === "worsened" ? (
                                <Badge variant="warning">{t.staff.detail.worsened}</Badge>
                              ) : r.verdict === "improved" ? (
                                <Badge variant="success">{t.staff.detail.improved}</Badge>
                              ) : (
                                <span className="text-muted-foreground">{t.staff.detail.stable}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                    {t.staff.detail.compareNeedTwo}
                  </p>
                )}
                <p className="mt-3 text-xs text-muted-foreground">{t.staff.detail.k10Lead}</p>
              </section>
            ) : null}
          </TabsContent>
        ) : null}

        {/* ------------------------------------------------------- Questionnaires */}
        <TabsContent value="questionnaires" className="flex flex-col gap-10">
          {!clinical ? <Notice tone="info">{t.staff.detail.noClinical}</Notice> : null}
          {canSend ? (
            <section aria-labelledby="send-title" className="rounded-card border border-border bg-card p-4 sm:p-6">
              <SectionTitle id="send-title">{t.staff.detail.sendTitle}</SectionTitle>
              <p className="-mt-1 mb-5 max-w-2xl text-sm text-muted-foreground">{t.staff.detail.sendLead}</p>
              <AssignStageForm patientId={o.patient.id} defaultStage={suggestedStage} defaultDue={suggestedDue} />
            </section>
          ) : null}

          <section aria-labelledby="assign-title">
            <SectionTitle id="assign-title">{t.staff.detail.tabs.questionnaires}</SectionTitle>
            {o.assignments.length === 0 ? (
              <EmptyState icon={<ClipboardList />} title={t.staff.detail.noAssignments} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {o.assignments.map((a) => {
                  const open = a.status === "pending" || a.status === "in_progress"
                  const overdue = open && a.due_at ? daysFromNow(a.due_at) < 0 : false
                  return (
                    <li key={a.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{pick(lang, a.title, a.title_en)}</span>
                          <AssignmentBadge status={a.status} overdue={overdue} t={t} />
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {[
                            a.stage ? t.stages[a.stage] : null,
                            a.status === "completed" && a.completed_at
                              ? t.staff.detail.completedOn(fmtDate(lang, a.completed_at), t.filledBy[a.filled_by ?? "patient"])
                              : a.due_at
                                ? t.staff.detail.due(fmtDate(lang, a.due_at))
                                : null,
                            open && a.reminded_at ? t.staff.detail.reminded(fmtDate(lang, a.reminded_at)) : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                      {open && canSend ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <ReminderButton
                            assignmentId={a.id}
                            disabled={!!a.reminded_at && Date.now() - new Date(a.reminded_at).getTime() < 86_400_000}
                          />
                          <Button asChild size="sm">
                            <Link href={`/coordination/patients/${o.patient.id}/questionnaire/${a.id}`}>{t.staff.detail.fillWith}</Link>
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </TabsContent>

        {/* ------------------------------------------------------------ Présence */}
        <TabsContent value="presence" className="flex flex-col gap-10">
          <section aria-labelledby="presence-title" className="rounded-card border border-border bg-card p-4 sm:p-6">
            <SectionTitle id="presence-title">{t.staff.detail.presenceStatus}</SectionTitle>
            <dl className="mb-6 grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">{t.staff.detail.presenceStatus}</dt>
                <dd className="mt-1">
                  <FollowupBadge status={o.followup?.status ?? null} t={t} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t.staff.detail.presenceReason}</dt>
                <dd className="mt-1 font-medium">{o.followup?.reason ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t.staff.patients.colPresence}</dt>
                <dd className="mt-1 font-medium">
                  {[
                    o.followup?.missed_count ? t.staff.detail.missed(o.followup.missed_count) : null,
                    o.followup?.days_since_contact != null ? t.staff.detail.daysSince(o.followup.days_since_contact) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t.staff.calls.title}</dt>
                <dd className="mt-1 font-medium">
                  {o.followup?.paused_until
                    ? t.staff.detail.pausedUntil(fmtDate(lang, o.followup.paused_until))
                    : o.followup?.call_attempts
                      ? `${t.staff.calls.attempts(o.followup.call_attempts)}${o.followup.last_call_at ? ` · ${t.staff.calls.lastCall(fmtDate(lang, o.followup.last_call_at))}` : ""}`
                      : "—"}
                </dd>
              </div>
            </dl>
            <FollowupActions patientId={o.patient.id} patientName={name} role={profile.role} status={o.followup?.status ?? null} />
          </section>

          <section aria-labelledby="journal-title">
            <SectionTitle id="journal-title">{t.staff.detail.journal}</SectionTitle>
            {o.events.length === 0 ? (
              <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
                {t.staff.detail.journalEmpty}
              </p>
            ) : (
              <ol className="relative ml-2 border-l border-border">
                {o.events.map((e, i) => (
                  <li key={i} className="relative pb-5 pl-6 last:pb-0">
                    <span className="absolute top-1.5 -left-[5px] size-2.5 rounded-full border-2 border-background bg-foreground/40" aria-hidden="true" />
                    <p className="text-sm">
                      <span className="font-semibold">{t.outcomes[e.outcome as keyof typeof t.outcomes] ?? e.outcome}</span>
                      {e.until ? <span className="text-muted-foreground"> · {t.staff.detail.pausedUntil(fmtDate(lang, e.until))}</span> : null}
                    </p>
                    <p className="tabular text-xs text-muted-foreground">
                      {fmtDateTime(lang, e.at)}
                      {e.actor ? ` · ${e.actor}` : ""}
                    </p>
                    {e.note ? <p className="mt-1 text-sm text-pretty">{e.note}</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </TabsContent>

        {/* -------------------------------------------------------------- Charte */}
        <TabsContent value="charte" className="flex flex-col gap-10">
          <section aria-labelledby="charter-title">
            <SectionTitle id="charter-title">{t.staff.detail.charterTitle}</SectionTitle>
            {latestConsent.size === 0 ? (
              <Notice tone="warning">{t.staff.detail.charterNone}</Notice>
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {(["software", "rct_sharing", "research"] as const).map((type) => {
                  const c = latestConsent.get(type)
                  return (
                    <li key={type} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <span className="font-medium">{t.consents[type].title}</span>
                      {c ? (
                        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant={c.granted ? "success" : "neutral"}>{c.granted ? t.consents.granted : t.consents.refused}</Badge>
                          <span className="tabular">
                            {fmtDate(lang, c.signed_at)} · {t.consents[c.method]} · v{c.version}
                          </span>
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {canSend && charter ? (
            <section aria-labelledby="onsite-title" className="rounded-card border border-border bg-card p-4 sm:p-6">
              <SectionTitle id="onsite-title">{t.staff.detail.recordOnSite}</SectionTitle>
              <p className="-mt-1 mb-5 max-w-2xl text-sm text-muted-foreground">
                {t.staff.detail.recordOnSiteLead} (v{charter.version})
              </p>
              <ConsentForm
                compact
                submitLabel={t.staff.detail.recordSubmit}
                onSubmit={recordCharterOnSite.bind(null, o.patient.id, charter.id)}
              />
            </section>
          ) : null}
        </TabsContent>

        {/* ------------------------------------------------------ Rendez-vous */}
        <TabsContent value="rdv" className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <section aria-labelledby="appts-title">
            <SectionTitle id="appts-title">{t.staff.detail.appointments}</SectionTitle>
            {o.appointments.length === 0 ? (
              <EmptyState icon={<CalendarDays />} title={t.staff.detail.noAppointments} />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
                {[...o.appointments]
                  .sort((a, b) => b.starts_at.localeCompare(a.starts_at))
                  .map((a) => {
                    const future = new Date(a.starts_at).getTime() > Date.now()
                    return (
                      <li key={a.id} className={cn("flex items-center justify-between gap-3 px-4 py-3", !future && "text-muted-foreground")}>
                        <span className="min-w-0">
                          <span className={cn("block font-medium", future && "text-foreground")}>{a.kind}</span>
                          <span className="block text-sm">{a.practitioner ?? ""}</span>
                          {a.changed_by === "patient" ? (
                            <span className="block text-sm text-muted-foreground">
                              {a.status === "cancelled"
                                ? t.staff.detail.cancelledByPatient(fmtDate(lang, a.changed_at))
                                : t.staff.detail.movedByPatient(fmtDateTime(lang, a.moved_from))}
                            </span>
                          ) : null}
                        </span>
                        <span className="flex shrink-0 flex-col items-end gap-1 text-sm">
                          <span className="tabular">{fmtDateTime(lang, a.starts_at)}</span>
                          <Badge
                            variant={
                              a.status === "no_show" ? "warning" : a.status === "booked" ? "info" : a.status === "attended" ? "success" : "neutral"
                            }
                          >
                            {t.apptStatus[a.status as keyof typeof t.apptStatus] ?? a.status}
                          </Badge>
                        </span>
                      </li>
                    )
                  })}
              </ul>
            )}
          </section>
          <section aria-labelledby="cares-title">
            <SectionTitle id="cares-title">{t.staff.detail.cares}</SectionTitle>
            {cares.length ? (
              <ul className="flex flex-wrap gap-2">
                {cares.map((c) => (
                  <li key={c.code}>
                    <Badge variant="tag">{pick(lang, c.title, c.title_en)}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
            {o.pathway?.coordinator ? (
              <p className="mt-4 text-sm text-muted-foreground">
                {t.roles.coordinator} : <span className="font-medium text-foreground">{o.pathway.coordinator}</span>
              </p>
            ) : null}
          </section>
        </TabsContent>
      </Tabs>
    </div>
  )
}
