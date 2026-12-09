import type { Metadata } from "next"
import localFont from "next/font/local"

import { TooltipProvider } from "@/components/ui/tooltip"

import "./globals.css"

// Self-hosted Inter: no request to an external font service.
const inter = localFont({
  src: "../fonts/InterVariable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
})

export const metadata: Metadata = { title: "Cordi design system" }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={inter.variable}>
      <body className="bg-background font-sans text-foreground antialiased">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  )
}
