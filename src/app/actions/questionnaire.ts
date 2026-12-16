"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"

/**
 * Envoi d'un questionnaire, par le patient ou par l'équipe qui saisit avec
 * lui. Toutes les vérifications (droit d'accès, réponses dans l'échelle,
 * questions obligatoires, envoi déjà fait) sont refaites par la base dans
 * engagement.submit_questionnaire.
 */
export async function submitQuestionnaire(
  assignmentId: string,
  answers: { question_id: string; value_int: number }[],
  comment: string,
) {
  return runAction(
    ["patient", "secretary", "coordinator"],
    async (profile) => {
      if (!UUID.test(assignmentId) || !Array.isArray(answers) || answers.length > 200) throw new Error("payload")
      const clean = answers
        .filter((a) => a && UUID.test(String(a.question_id)) && Number.isInteger(a.value_int))
        .map((a) => ({ question_id: a.question_id, value_int: a.value_int }))
      const [row] = await asUser(profile.id, (tx) =>
        tx.query<{ id: string }>(`select engagement.submit_questionnaire($1, $2::jsonb, $3) as id`, [
          assignmentId,
          JSON.stringify(clean),
          comment ? comment.slice(0, 2000) : null,
        ]),
      )
      return row?.id ?? null
    },
    { revalidate: ["/portail", "/coordination"] },
  )
}
