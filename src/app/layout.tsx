import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Clinic — Institut Rafaël",
  description:
    "Espace patient et pilotage administrateur. Équipe Engagement. Données fictives.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
