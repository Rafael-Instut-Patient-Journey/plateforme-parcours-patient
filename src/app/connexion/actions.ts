"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type EtatConnexion = { erreur: string | null };

export async function seConnecter(
  _prev: EtatConnexion,
  formData: FormData,
): Promise<EtatConnexion> {
  const email = String(formData.get("email") ?? "").trim();
  const motDePasse = String(formData.get("password") ?? "");

  if (!email || !motDePasse) {
    return { erreur: "Renseignez votre e-mail et votre mot de passe." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: motDePasse,
  });

  // Message volontairement vague : ne pas révéler si l'adresse existe.
  if (error) return { erreur: "E-mail ou mot de passe incorrect." };

  revalidatePath("/", "layout");
  redirect("/");
}
