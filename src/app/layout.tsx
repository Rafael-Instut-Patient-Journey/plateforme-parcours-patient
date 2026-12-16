import type { Metadata } from "next"
import localFont from "next/font/local"
import { TooltipProvider } from "@/components/ui/tooltip"
import { I18nProvider } from "@/lib/i18n/client"
import { getT } from "@/lib/i18n/server"
import "./globals.css"

// Inter auto-hébergée : aucune requête vers un service de polices externe.
const inter = localFont({
  src: "../fonts/InterVariable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
})

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: { default: t.meta.title, template: `%s · ${t.meta.title}` }, description: t.meta.description }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang } = await getT()
  return (
    <html lang={lang} className={inter.variable}>
      <body className="bg-background font-sans text-foreground antialiased">
        <I18nProvider lang={lang}>
          <TooltipProvider>{children}</TooltipProvider>
        </I18nProvider>
      </body>
    </html>
  )
}
