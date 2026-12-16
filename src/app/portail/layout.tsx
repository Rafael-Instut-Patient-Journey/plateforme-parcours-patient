import { AppShell } from "@/components/app-shell"
import { requireProfile } from "@/lib/auth"

export default async function PortailLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile(["patient"])
  return <AppShell profile={profile}>{children}</AppShell>
}
