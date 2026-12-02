import { requireProfile } from "@/lib/auth";
import { Shell } from "@/components/shell";

const NAV = [
  { href: "/portail", label: "Accueil" },
  { href: "/portail/questionnaire", label: "Mes questionnaires" },
  { href: "/portail/charte", label: "Ma charte" },
  { href: "/portail/faq", label: "Questions fréquentes" },
];

export default async function PortailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await requireProfile(["patient"]);
  return (
    <Shell profile={profile} nav={NAV}>
      {children}
    </Shell>
  );
}
