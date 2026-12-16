import type { Metadata } from "next"
import { ClipboardList } from "lucide-react"
import { AssignmentStart } from "@/components/assignment-start"
import { EmptyState } from "@/components/notice"
import { PageHeader, SectionTitle } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { requireProfile } from "@/lib/auth"
import { daysFromNow, fmtDate } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getPatientAssignments } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.patient.questionnaires.title }
}

export default async function QuestionnairesPage() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const { todo, done } = await getPatientAssignments(profile)

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.patient.questionnaires.title} lead={t.patient.questionnaires.lead} />

      <section aria-labelledby="todo" className="mb-10">
        <SectionTitle id="todo" aside={todo.length ? <Badge variant="count">{todo.length}</Badge> : null}>
          {t.patient.questionnaires.todo}
        </SectionTitle>
        {todo.length === 0 ? (
          <EmptyState icon={<ClipboardList />} title={t.patient.home.todoEmpty}>
            {t.patient.home.todoEmptyHelp}
          </EmptyState>
        ) : (
          <ul className="divide-y divide-border rounded-card border border-border bg-card">
            {todo.map((a, i) => {
              const title = pick(lang, a.title, a.title_en)
              const overdue = a.due_at ? daysFromNow(a.due_at) < 0 : false
              return (
                <li key={a.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-pretty">{title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                      {a.stage ? <span>{t.stages[a.stage]}</span> : null}
                      {a.estimated_minutes ? <span>· {t.common.aboutMinutes(a.estimated_minutes)}</span> : null}
                      {a.due_at ? (
                        overdue ? (
                          <Badge variant="warning">{t.patient.home.overdue(fmtDate(lang, a.due_at))}</Badge>
                        ) : (
                          <span>· {t.patient.home.dueBy(fmtDate(lang, a.due_at))}</span>
                        )
                      ) : null}
                    </p>
                  </div>
                  <AssignmentStart id={a.id} href={`/portail/questionnaire/${a.id}`} primary={i === 0} title={title} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="done">
        <SectionTitle id="done">{t.patient.questionnaires.done}</SectionTitle>
        {done.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.patient.questionnaires.doneEmpty}</p>
        ) : (
          <>
            <ul className="divide-y divide-border rounded-card border border-border bg-card">
              {done.map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="font-medium">{pick(lang, a.title, a.title_en)}</p>
                    <p className="text-sm text-muted-foreground">
                      {a.stage ? t.stages[a.stage] : t.stages.none}
                      {a.filled_by && a.filled_by !== "patient" ? ` · ${t.filledBy[a.filled_by]}` : ""}
                    </p>
                  </div>
                  <Badge variant="success">{t.patient.questionnaires.sentOn(fmtDate(lang, a.completed_at))}</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">{t.patient.questionnaires.resultsNote}</p>
          </>
        )}
      </section>
    </div>
  )
}
