import type { Metadata } from "next"
import Link from "next/link"
import { Brand } from "@/components/brand"
import { FaqList } from "@/components/faq-list"
import { LangSwitch } from "@/components/lang-switch"
import { Button } from "@/components/ui/button"
import { getT } from "@/lib/i18n/server"
import { getPublishedFaq } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.faq.title }
}

/** FAQ publique (A3) : lisible sans compte, au rôle « anon » de la base. */
export default async function PublicFaq() {
  const { t } = await getT()
  const entries = await getPublishedFaq(null)
  return (
    <div data-space="moi" className="min-h-dvh bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-5">
          <Link href="/" className="rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <Brand space="Institut Rafaël" />
          </Link>
          <div className="flex items-center gap-1">
            <LangSwitch compact />
            <Button asChild variant="outline" size="sm">
              <Link href="/connexion">{t.faq.signIn}</Link>
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 pt-10 pb-16">
        <h1 className="text-[30px] leading-tight font-semibold tracking-tight">{t.faq.title}</h1>
        <p className="mt-2 mb-8 text-[15px] text-muted-foreground">
          {t.faq.lead} {t.faq.publicLead}
        </p>
        <FaqList entries={entries} />
        <p className="mt-12 border-t border-border pt-5 text-xs text-muted-foreground">{t.common.demo}</p>
      </main>
    </div>
  )
}
