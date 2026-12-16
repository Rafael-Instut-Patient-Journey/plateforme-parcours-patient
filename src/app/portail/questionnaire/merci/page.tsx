import type { Metadata } from "next"
import Link from "next/link"
import { CircleCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { requireProfile } from "@/lib/auth"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getNextAssignments } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.patient.thanks.title }
}

export default async function Merci() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const next = await getNextAssignments(profile)
  const first = next[0]

  return (
    <div className="mx-auto flex max-w-xl flex-col items-start pt-4 sm:pt-10">
      <CircleCheck className="size-10 text-success" aria-hidden="true" />
      <h1 className="mt-5 text-[28px] leading-tight font-semibold tracking-tight text-balance">{t.patient.thanks.title}</h1>
      <p className="mt-2 text-[17px] text-muted-foreground">{t.patient.thanks.lead}</p>

      {first ? (
        <div className="mt-10 w-full border-t border-border pt-6">
          <p className="text-[15px] font-semibold">
            {next.length === 1 ? t.patient.thanks.next : t.patient.thanks.nextMany(next.length)}
          </p>
          <ul className="mt-2 text-sm text-muted-foreground">
            {next.map((a) => (
              <li key={a.id}>
                {pick(lang, a.title, a.title_en)}
                {a.estimated_minutes ? ` · ${t.common.aboutMinutes(a.estimated_minutes)}` : ""}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href={`/portail/questionnaire/${first.id}`}>
                {t.patient.thanks.continueWith(pick(lang, first.title, first.title_en))}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <Link href="/portail">{t.patient.thanks.later}</Link>
            </Button>
          </div>
        </div>
      ) : (
        <Button asChild className="mt-8">
          <Link href="/portail">{t.patient.thanks.home}</Link>
        </Button>
      )}
    </div>
  )
}
