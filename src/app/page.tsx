import { redirect } from "next/navigation"
import { getProfile } from "@/lib/auth"
import { ACCUEIL_PAR_ROLE } from "@/lib/types"

export default async function Accueil() {
  const profile = await getProfile()
  if (!profile || !profile.is_active) redirect("/connexion")
  redirect(ACCUEIL_PAR_ROLE[profile.role])
}
