import type { Metadata } from "next"
import { ExternalLink, HeartHandshake } from "lucide-react"
import { EmptyState } from "@/components/notice"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { requireProfile } from "@/lib/auth"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getPatientCares } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.patient.cares.title }
}

export default async function CaresPage() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const { cares } = await getPatientCares(profile)

  return (
    <div className="max-w-3xl">
      <PageHeader title={t.patient.cares.title} lead={t.patient.cares.lead} />
      {cares.length === 0 ? (
        <EmptyState icon={<HeartHandshake />} title={t.patient.cares.empty}>
          {t.patient.cares.emptyHelp}
        </EmptyState>
      ) : (
        <ul className="flex flex-col gap-4">
          {cares.map((c) => (
            <li key={c.code} className="rounded-card border border-border bg-card px-5 py-5 shadow-card">
              <Badge variant="tag">{t.poles[c.pole]}</Badge>
              <h2 className="mt-2.5 text-[19px] font-semibold tracking-tight">{pick(lang, c.title, c.title_en)}</h2>
              <p className="reading mt-1.5 text-[15px] text-foreground/85">{pick(lang, c.summary, c.summary_en)}</p>
              {c.source_url ? (
                <a
                  href={c.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {t.patient.cares.readMore}
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">{t.common.externalLink}</span>
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-xs text-muted-foreground">{t.patient.cares.note}</p>
    </div>
  )
}
