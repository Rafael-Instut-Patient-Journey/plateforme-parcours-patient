import Link from "next/link";
import type { ReactNode } from "react";
import type { AppRole, Profile } from "@/lib/types";
import { Nav } from "@/components/nav";

const LIBELLE_ROLE: Record<AppRole, string> = {
  patient: "Espace patient",
  admin: "Administration",
  secretary: "Secrétariat",
  coordinator: "Coordination",
  practitioner: "Suivi médical",
};

export function Shell({
  profile,
  nav,
  children,
}: {
  profile: Profile;
  nav: { href: string; label: string }[];
  children: ReactNode;
}) {
  return (
    <div className="page">
      <header className="bandeau">
        <div className="bandeau-contenu">
          <Link href="/" className="marque" style={{ textDecoration: "none" }}>
            AI Clinic
            <small>{LIBELLE_ROLE[profile.role]}</small>
          </Link>
          <div className="pousse-droite" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <span className="discret">{profile.full_name}</span>
            <form action="/deconnexion" method="post">
              <button className="bouton secondaire">Se déconnecter</button>
            </form>
          </div>
        </div>
      </header>

      <main className="contenu">
        {nav.length > 1 && <Nav items={nav} />}
        {children}
      </main>

      <footer className="pied">
        <div className="bandeau-contenu">
          Maquette fonctionnelle — données fictives. Aucune donnée réelle de
          patient ne doit être saisie.
        </div>
      </footer>
    </div>
  );
}
