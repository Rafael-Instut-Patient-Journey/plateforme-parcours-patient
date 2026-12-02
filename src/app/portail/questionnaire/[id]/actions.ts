"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatEnvoi = { erreur: string | null };

export async function envoyerQuestionnaire(
  _prev: EtatEnvoi,
  formData: FormData,
): Promise<EtatEnvoi> {
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const questionIds = formData.getAll("questionId").map(String);
  const commentaire = String(formData.get("comment") ?? "");

  if (!assignmentId || questionIds.length === 0) {
    return { erreur: "Formulaire incomplet. Rechargez la page." };
  }

  const reponses: { question_id: string; value_int: string }[] = [];

  for (const id of questionIds) {
    const valeur = formData.get(`q_${id}`);
    if (valeur === null || valeur === "") {
      return {
        erreur: "Merci de répondre à toutes les questions avant d'envoyer.",
      };
    }
    reponses.push({ question_id: id, value_int: String(valeur) });
  }

  const supabase = await createClient();

  // Une seule opération : réponses, scores, alertes et clôture de l'envoi
  // réussissent ou échouent ensemble.
  const { error } = await supabase.rpc("submit_questionnaire", {
    p_assignment_id: assignmentId,
    p_answers: reponses,
    p_comment: commentaire,
  });

  if (error) {
    return {
      erreur: error.message || "L'envoi n'a pas abouti. Réessayez.",
    };
  }

  revalidatePath("/portail", "layout");
  redirect("/portail/questionnaire/merci");
}
