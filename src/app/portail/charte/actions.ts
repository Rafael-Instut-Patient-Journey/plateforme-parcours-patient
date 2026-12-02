"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatCharte = { erreur: string | null };

/**
 * Les trois consentements sont enregistrés séparément, y compris les refus :
 * un « non » explicite n'est pas la même chose qu'une absence de réponse.
 */
export async function signerCharte(
  _prev: EtatCharte,
  formData: FormData,
): Promise<EtatCharte> {
  const versionId = String(formData.get("charterVersionId") ?? "");
  if (!versionId) return { erreur: "Charte introuvable. Rechargez la page." };

  if (formData.get("software") !== "on") {
    return {
      erreur:
        "L'accord sur l'utilisation des logiciels est nécessaire pour ouvrir votre espace. Les deux autres restent libres.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("sign_charter", {
    p_charter_version_id: versionId,
    p_research: formData.get("research") === "on",
    p_rct_sharing: formData.get("rct_sharing") === "on",
    p_software: true,
  });

  if (error) return { erreur: error.message };

  revalidatePath("/portail", "layout");
  redirect("/portail/charte?signee=1");
}
