"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";

export type EtatFaq = { erreur: string | null; ok?: boolean };

function rafraichir() {
  revalidatePath("/admin/faq");
  revalidatePath("/portail/faq");
}

async function journaliser(action: string, entityId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("audit_log").insert({
    actor_id: user.id,
    action,
    entity: "faq_entry",
    entity_id: entityId,
  });
}

export async function enregistrerFaq(
  _prev: EtatFaq,
  formData: FormData,
): Promise<EtatFaq> {
  await requireProfile(["admin"]);

  const id = String(formData.get("id") ?? "");
  const question = String(formData.get("question") ?? "").trim();
  const reponse = String(formData.get("answer") ?? "").trim();
  const categorie = String(formData.get("category") ?? "").trim() || null;

  if (!question || !reponse) {
    return { erreur: "Renseignez la question et la réponse." };
  }

  const supabase = await createClient();

  if (id) {
    const { error } = await supabase
      .from("faq_entries")
      .update({
        question,
        answer: reponse,
        category: categorie,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (error) return { erreur: error.message };
    await journaliser("update", id);
  } else {
    const { data: derniere } = await supabase
      .from("faq_entries")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();

    const { data, error } = await supabase
      .from("faq_entries")
      .insert({
        question,
        answer: reponse,
        category: categorie,
        position: ((derniere?.position as number) ?? 0) + 1,
      })
      .select("id")
      .single();

    if (error) return { erreur: error.message };
    await journaliser("create", data.id as string);
  }

  rafraichir();
  return { erreur: null, ok: true };
}

export async function supprimerFaq(formData: FormData) {
  await requireProfile(["admin"]);
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("faq_entries").delete().eq("id", id);
  await journaliser("delete", id);
  rafraichir();
}

export async function basculerPublication(formData: FormData) {
  await requireProfile(["admin"]);
  const id = String(formData.get("id") ?? "");
  const suivant = String(formData.get("next") ?? "") === "true";
  if (!id) return;

  const supabase = await createClient();
  await supabase.from("faq_entries").update({ is_published: suivant }).eq("id", id);
  await journaliser(suivant ? "publish" : "unpublish", id);
  rafraichir();
}

/** Échange la position de deux entrées voisines. */
export async function deplacerFaq(formData: FormData) {
  await requireProfile(["admin"]);
  const id = String(formData.get("id") ?? "");
  const sens = String(formData.get("direction") ?? "");
  if (!id || !["up", "down"].includes(sens)) return;

  const supabase = await createClient();

  const { data: courante } = await supabase
    .from("faq_entries")
    .select("id, position")
    .eq("id", id)
    .single();

  if (!courante) return;

  const { data: voisine } = await supabase
    .from("faq_entries")
    .select("id, position")
    .order("position", { ascending: sens === "down" })
    .filter("position", sens === "up" ? "lt" : "gt", courante.position as number)
    .limit(1)
    .maybeSingle();

  if (!voisine) return;

  await supabase
    .from("faq_entries")
    .update({ position: voisine.position as number })
    .eq("id", courante.id as string);
  await supabase
    .from("faq_entries")
    .update({ position: courante.position as number })
    .eq("id", voisine.id as string);

  rafraichir();
}
