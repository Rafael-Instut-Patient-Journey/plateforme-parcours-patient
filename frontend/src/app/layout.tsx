import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { ClientApp } from "./ClientApp";
import "./globals.css";

// Self-hosted Inter: no request to an external font service.
const inter = localFont({
  src: "../fonts/InterVariable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cordi",
  // Automatic translation rewrites the page under React and crashes it; the app translates itself
  // (src/i18n), which also keeps `lang` in step with the language chosen.
  other: { google: "notranslate" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The interface sets `lang` itself once it knows the chosen language (src/i18n).
    <html lang="fr" translate="no" className={inter.variable} suppressHydrationWarning>
      <body>
        <ClientApp>{children}</ClientApp>
      </body>
    </html>
  );
}
