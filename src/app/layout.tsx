import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { DemoBanner } from "@/components/demo-banner";
import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

// TODO charte : remplacer par la police officielle de l'Institut Rafaël.
const sans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Parcours patient — Institut Rafaël",
    template: "%s — Parcours patient",
  },
  description:
    "Démonstration d'une plateforme de parcours patient (Institut Rafaël / Institut Hartmann). Données fictives.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#021446", // --brand-navy (a meta tag cannot read a CSS variable)
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#contenu"
          className="bg-primary text-primary-foreground sr-only z-50 rounded-md px-4 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Aller au contenu
        </a>
        <DemoBanner />
        <Providers>
          <TooltipProvider>{children}</TooltipProvider>
        </Providers>
        <Toaster theme="light" position="top-center" richColors />
      </body>
    </html>
  );
}
