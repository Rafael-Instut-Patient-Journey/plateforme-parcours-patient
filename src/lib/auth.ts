import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, Profile } from "@/lib/types";

/**
 * Profil du compte connecté. Le rôle est lu en base, jamais dans un cookie
 * ou un champ caché : un rôle qui vient du navigateur se falsifie.
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, role, full_name, patient_id, is_active")
    .eq("id", user.id)
    .maybeSingle();

  return (data as Profile | null) ?? null;
}

/** Idem, mais redirige si l'accès n'est pas autorisé. */
export async function requireProfile(autorises?: AppRole[]): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect("/connexion");
  if (!profile.is_active) redirect("/connexion?erreur=inactif");
  if (autorises && !autorises.includes(profile.role)) redirect("/");
  return profile;
}
