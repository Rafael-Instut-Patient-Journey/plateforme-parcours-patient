import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { submitQuestionnaire } from "@/app/actions/questionnaire"
import { EmptyState } from "@/components/notice"
import { QuestionnairePlayer } from "@/components/questionnaire-player"
import { Button } from "@/components/ui/button"
import { requireProfile } from "@/lib/auth"
import { pick } from "@/lib/i18n"
import { getT } from "@/lib/i18n/server"
import { getPlayer } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.nav.questionnaires }
}

export default async function QuestionnairePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  const data = await getPlayer(profile, id)
  if (!data) notFound()

  if (data.assignment.status === "completed" || data.assignment.status === "expired") {
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-6 text-[26px] font-semibold tracking-tight">{pick(lang, data.questionnaire.title, data.questionnaire.title_en)}</h1>
        <EmptyState
          title={data.assignment.status === "completed" ? t.patient.player.alreadyDone : t.patient.player.closed}
          action={
            <Button asChild variant="outline">
              <Link href="/portail/questionnaire">{t.patient.questionnaires.title}</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <QuestionnairePlayer
      data={data}
      submit={submitQuestionnaire}
      doneHref={`/portail/questionnaire/merci`}
      exitHref="/portail"
    />
  )
}
