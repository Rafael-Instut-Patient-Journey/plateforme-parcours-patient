import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { submitQuestionnaire } from "@/app/actions/questionnaire"
import { EmptyState } from "@/components/notice"
import { QuestionnairePlayer } from "@/components/questionnaire-player"
import { Button } from "@/components/ui/button"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getPlayer } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.staff.detail.fillWith }
}

/** Saisie avec le patient, par l'accueil ou la coordinatrice (spécification : « seul ou avec la secrétaire / coordinatrice »). */
export default async function FillWithPatient({ params }: { params: Promise<{ id: string; assignment: string }> }) {
  const { id, assignment } = await params
  const profile = await requireProfile(["secretary", "coordinator"])
  const { t } = await getT()
  const data = await getPlayer(profile, assignment)
  if (!data || data.assignment.patient_id !== id) notFound()
  const back = `/coordination/patients/${id}`
  if (data.assignment.status === "completed" || data.assignment.status === "expired") {
    return (
      <EmptyState
        title={data.assignment.status === "completed" ? t.patient.player.alreadyDone : t.patient.player.closed}
        action={
          <Button asChild variant="outline">
            <Link href={back}>{t.patient.thanks.backToPatient}</Link>
          </Button>
        }
      />
    )
  }
  return <QuestionnairePlayer data={data} submit={submitQuestionnaire} doneHref={`${back}?saisi=1`} exitHref={back} />
}
