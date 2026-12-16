import Link from "next/link"
import { MessagesSquare } from "lucide-react"
import { cn } from "cn"
import { EmptyState, Notice } from "@/components/notice"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { fmtDate, fmtTime, initials, dayKey } from "@/lib/format"
import type { Dict, Lang } from "@/lib/i18n"
import type { MessageThread } from "@/lib/types"

/** Liste des conversations, la même pour le patient et pour le soignant. */
export function ThreadList({
  threads,
  base,
  patient,
  t,
  lang,
}: {
  threads: MessageThread[]
  base: string
  patient: boolean
  t: Dict
  lang: Lang
}) {
  const today = dayKey(new Date())
  return (
    <div className="max-w-3xl">
      <PageHeader title={t.messages.title} lead={patient ? t.messages.leadPatient : t.messages.leadStaff} />
      {patient ? (
        <Notice tone="info" className="mb-6">
          {t.messages.emergency}
        </Notice>
      ) : null}
      {threads.length === 0 ? (
        <EmptyState icon={<MessagesSquare />} title={patient ? t.messages.emptyPatient : t.messages.emptyStaff}>
          {patient ? t.messages.emptyPatientHelp : t.messages.emptyStaffHelp}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
          {threads.map((x) => (
            <li key={x.contact_id}>
              <Link
                href={`${base}/${x.contact_id}`}
                className="flex items-center gap-3 px-4 py-3.5 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
                >
                  {initials(x.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate font-semibold">{x.name}</span>
                    {x.last_at ? (
                      <span className="tabular shrink-0 text-xs text-muted-foreground">
                        {dayKey(x.last_at) === today ? fmtTime(lang, x.last_at) : fmtDate(lang, x.last_at)}
                      </span>
                    ) : null}
                  </span>
                  {x.role ? (
                    <span className="block text-sm text-muted-foreground first-letter:uppercase" lang="fr">
                      {x.role}
                    </span>
                  ) : null}
                  <span className="mt-0.5 flex items-center justify-between gap-3">
                    <span className={cn("truncate text-sm", x.unread ? "font-medium" : "text-muted-foreground")}>
                      {x.last_body ? `${x.last_is_mine ? t.messages.you : ""}${x.last_body}` : t.messages.noMessage}
                    </span>
                    {x.unread ? <Badge variant="default">{t.nav.unread(x.unread)}</Badge> : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
