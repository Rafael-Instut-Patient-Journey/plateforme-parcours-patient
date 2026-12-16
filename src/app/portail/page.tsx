import type { Metadata } from "next"
import Link from "next/link"
import { CalendarDays, ClipboardList, FileSignature, HeartHandshake } from "lucide-react"
import { AssignmentStart } from "@/components/assignment-start"
import { EmptyState } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { StageTrack } from "@/components/stage-track"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { requireProfile } from "@/lib/auth"
import { daysFromNow, fmtDate, fmtDay, fmtTime, initials } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getPatientHome, type PatientAssignment } from "@/lib/server/data"
import type { Stage } from "@/lib/types"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.nav.home }
}

export default async function PatientHome() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const home = await getPatientHome(profile)
  if (!home) return null

  const now = Date.now()
  const upcoming = home.appointments
    .filter((a) => a.status === "booked" && new Date(a.starts_at).getTime() > now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const next = upcoming[0]
  const later = upcoming.slice(1, 3)

  // Contacts de soins déduits des rendez-vous : jamais une équipe inventée.
  const contacts = new Map<string, string>()
  for (const a of home.appointments) if (a.practitioner && !contacts.has(a.practitioner)) contacts.set(a.practitioner, a.kind)

  // Envois groupés par temps de mesure (un lot = QLQ-C30 + K10 + …).
  const groups = new Map<string, PatientAssignment[]>()
  for (const a of home.assignments) {
    const key = a.stage ?? "none"
    groups.set(key, [...(groups.get(key) ?? []), a])
  }
  const currentStage = (home.assignments.find((a) => a.stage)?.stage ?? null) as Stage | null

  return (
    <div >
      <PageHeader title={t.patient.home.hello(home.firstName)} lead={t.patient.home.lead} />


      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          {/* Prochain rendez-vous : le premier repère sur mobile. */}
          <section aria-labelledby="next-title">
            <Card className="gap-4">
              <CardContent className="flex flex-col gap-4">
                <h2 id="next-title" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <CalendarDays className="size-4" aria-hidden="true" />
                  {t.patient.home.nextAppointment}
                </h2>
                {next ? (
                  <>
                    <div>
                      <p className="text-[22px] leading-tight font-semibold tracking-tight">{next.kind}</p>
                      {next.practitioner ? (
                        <p className="mt-1 text-[15px] text-muted-foreground">{t.patient.home.with(next.practitioner)}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-primary-soft px-4 py-3 text-[15px]">
                      <span className="font-semibold first-letter:uppercase">{fmtDay(lang, next.starts_at)}</span>
                      <span className="tabular font-semibold">{fmtTime(lang, next.starts_at)}</span>
                    </div>
                    {later.length ? (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">{t.patient.home.upcoming}</p>
                        <ul className="mt-1.5 divide-y divide-border text-sm">
                          {later.map((a) => (
                            <li key={a.id} className="flex items-baseline justify-between gap-3 py-2">
                              <span className="min-w-0 truncate font-medium">{a.kind}</span>
                              <span className="tabular shrink-0 text-muted-foreground">
                                {fmtDate(lang, a.starts_at)} · {fmtTime(lang, a.starts_at)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div>
                    <p className="text-[15px] font-semibold">{t.patient.home.noAppointment}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.patient.home.noAppointmentHelp}</p>
                  </div>
                )}
                {home.appointments.length ? (
                  <Button asChild variant="outline" className="self-start">
                    <Link href="/portail/rendez-vous">{t.patient.home.manageAppointments}</Link>
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          </section>

          {!home.charterSigned ? (
            <section
              aria-labelledby="charter-title"
              className="flex flex-col gap-4 rounded-card border border-selected-border bg-selected px-5 py-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex gap-3">
                <FileSignature className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <h2 id="charter-title" className="text-[17px] font-semibold">
                    {t.patient.home.charterTitle}
                  </h2>
                  <p className="mt-1 max-w-prose text-sm text-foreground/80">{t.patient.home.charterBody}</p>
                </div>
              </div>
              <Button asChild className="shrink-0">
                <Link href="/portail/charte">{t.patient.home.charterCta}</Link>
              </Button>
            </section>
          ) : null}
          <section aria-labelledby="todo-title">
            <SectionTitle id="todo-title" aside={home.assignments.length ? <Badge variant="count">{home.assignments.length}</Badge> : null}>
              {t.patient.home.todo}
            </SectionTitle>
            {home.assignments.length === 0 ? (
              <EmptyState icon={<ClipboardList />} title={t.patient.home.todoEmpty}>
                {t.patient.home.todoEmptyHelp}
              </EmptyState>
            ) : (
              <div className="flex flex-col gap-4">
                {[...groups.entries()].map(([stage, items], gi) => {
                  const due = items.map((i) => i.due_at).filter(Boolean).sort()[0]
                  const overdue = due ? daysFromNow(due) < 0 : false
                  return (
                    <Card key={stage} className="gap-0 py-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-3">
                        <h3 className="text-[15px] font-semibold">
                          {stage === "none" ? t.stages.none : t.stages[stage as Stage]}
                          <span className="ml-2 font-normal text-muted-foreground">{t.patient.home.bundle(items.length)}</span>
                        </h3>
                        {due ? (
                          overdue ? (
                            <Badge variant="warning">{t.patient.home.overdue(fmtDate(lang, due))}</Badge>
                          ) : (
                            <span className="text-sm text-muted-foreground">{t.patient.home.dueBy(fmtDate(lang, due, "long"))}</span>
                          )
                        ) : null}
                      </div>
                      <ul className="divide-y divide-border">
                        {items.map((a, i) => {
                          const title = pick(lang, a.title, a.title_en)
                          return (
                            <li key={a.id} className="flex items-center justify-between gap-4 px-4 py-3.5">
                              <div className="min-w-0">
                                <p className="font-medium text-pretty">{title}</p>
                                <p className="mt-0.5 text-sm text-muted-foreground">
                                  {[a.estimated_minutes ? t.common.aboutMinutes(a.estimated_minutes) : null, t.common.questions(a.question_count)]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </p>
                              </div>
                              <AssignmentStart
                                id={a.id}
                                href={`/portail/questionnaire/${a.id}`}
                                primary={gi === 0 && i === 0}
                                title={title}
                              />
                            </li>
                          )
                        })}
                      </ul>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-col gap-8">
          <section aria-labelledby="pathway-title">
            <SectionTitle id="pathway-title">{t.patient.home.pathway}</SectionTitle>
            <Card className="gap-5">
              <CardContent className="flex flex-col gap-5">
                {home.pathway ? (
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div className="col-span-2">
                      <dt className="text-muted-foreground">{t.patient.home.stage}</dt>
                      <dd className="mt-0.5 text-[17px] font-semibold" lang="fr">
                        {home.pathway.stage}
                      </dd>
                    </div>
                    {home.pathway.started_at ? (
                      <div>
                        <dt className="text-muted-foreground">{t.patient.home.since}</dt>
                        <dd className="mt-0.5 font-medium">{fmtDate(lang, home.pathway.started_at)}</dd>
                      </div>
                    ) : null}
                    {home.pathway.next_review_at ? (
                      <div>
                        <dt className="text-muted-foreground">{t.patient.home.nextReview}</dt>
                        <dd className="mt-0.5 font-medium">{fmtDate(lang, home.pathway.next_review_at)}</dd>
                      </div>
                    ) : null}
                    {home.pathway.coordinator ? (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">{t.patient.home.coordinator}</dt>
                        <dd className="mt-0.5 font-medium">{home.pathway.coordinator}</dd>
                      </div>
                    ) : null}
                  </dl>
                ) : (
                  <p className="text-sm text-muted-foreground">{t.patient.home.noPathway}</p>
                )}
                <div className="border-t border-border pt-4">
                  <p className="text-sm font-semibold">{t.patient.home.measures}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.patient.home.measuresHelp}</p>
                  <StageTrack t={t} done={home.doneStages} current={currentStage} className="mt-4" />
                </div>
              </CardContent>
            </Card>
          </section>

          <section aria-labelledby="contacts-title">
            <SectionTitle id="contacts-title">{t.patient.home.contacts}</SectionTitle>
            {contacts.size ? (
              <>
                <ul className="divide-y divide-border rounded-card border border-border bg-card">
                  {[...contacts.entries()].map(([name, kind]) => (
                    <li key={name} className="flex items-center gap-3 px-4 py-3">
                      <span
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
                      >
                        {initials(name)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{name}</p>
                        <p className="truncate text-sm text-muted-foreground">{kind}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted-foreground">{t.patient.home.contactsHelp}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t.patient.home.noContacts}</p>
            )}
          </section>

          <section aria-labelledby="cares-title">
            <SectionTitle id="cares-title">{t.patient.home.myCares}</SectionTitle>
            {home.cares.length ? (
              <>
                <ul className="flex flex-wrap gap-2">
                  {home.cares.map((c) => (
                    <li key={c.code}>
                      <Badge variant="tag" className="h-8 px-3 text-sm">
                        {pick(lang, c.title, c.title_en)}
                      </Badge>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/portail/soins"
                  className="mt-3 inline-flex items-center gap-2 rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <HeartHandshake className="size-4" aria-hidden="true" />
                  {t.patient.home.seeCares}
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t.patient.home.noCares}</p>
            )}
          </section>
        </aside>
      </div>

      <p className="mt-10 max-w-prose border-t border-border pt-5 text-xs leading-relaxed text-muted-foreground">
        {t.patient.home.dataNote}
      </p>
    </div>
  )
}
