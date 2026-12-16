import { AppShell } from "@/components/app-shell"
import { requireProfile } from "@/lib/auth"

export default async function CoordinationLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile(["coordinator", "practitioner", "secretary"])
  return <AppShell profile={profile}>{children}</AppShell>
}
