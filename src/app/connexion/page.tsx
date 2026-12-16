import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { CircleHelp } from "lucide-react"
import { Brand } from "@/components/brand"
import { LangSwitch } from "@/components/lang-switch"
import { PathwayThread } from "@/components/pathway-thread"
import { getProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { dbMode } from "@/lib/server/db"
import { DEMO_ACCOUNTS } from "@/lib/server/local-db.mjs"
import { ACCUEIL_PAR_ROLE } from "@/lib/types"
import { LoginForm } from "./login-form"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.auth.title }
}

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const profile = await getProfile().catch(() => null)
  if (profile?.is_active) redirect(ACCUEIL_PAR_ROLE[profile.role])
  const { t } = await getT()
  const { erreur } = await searchParams

  // Les comptes de démonstration ne sont proposés qu'avec la base locale.
  const demo =
    dbMode === "local"
      ? DEMO_ACCOUNTS.map((a) => ({ email: a.email, password: a.password, role: a.role, name: a.full_name }))
      : []

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 pt-5 pb-10 sm:px-10 lg:px-14">
        <div className="flex items-center justify-between">
          <Brand space="Institut Rafaël" />
          <LangSwitch />
        </div>

        <main className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-10">
          <h1 className="text-[30px] leading-tight font-semibold tracking-tight">{t.auth.title}</h1>
          <p className="mt-2 text-[15px] text-muted-foreground">{t.auth.intro}</p>
          <LoginForm inactive={erreur === "inactif"} demo={demo} />
          <p className="mt-6 text-sm text-pretty text-muted-foreground">{t.auth.firstVisit}</p>
          <p className="mt-3 text-sm text-muted-foreground">{t.auth.forgot}</p>
          <Link
            href="/faq"
            className="mt-3 inline-flex items-center gap-2 self-start rounded-md text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <CircleHelp className="size-4" aria-hidden="true" />
            {t.auth.publicFaq}
          </Link>
        </main>
      </div>

      <aside className="relative hidden overflow-hidden border-l border-border bg-muted/50 lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div className="max-w-md">
          <p className="text-[15px] font-semibold text-primary">{t.auth.product}</p>
          <p className="mt-3 text-[26px] leading-snug font-semibold tracking-tight text-balance">{t.auth.productLead}</p>
        </div>
        <PathwayThread labels={[t.stages.initial, t.stages.followup, t.stages.final]} className="-mx-14 w-[calc(100%+7rem)] max-w-none" />
        <p className="max-w-sm text-sm text-muted-foreground">{t.common.demo}</p>
      </aside>
    </div>
  )
}
