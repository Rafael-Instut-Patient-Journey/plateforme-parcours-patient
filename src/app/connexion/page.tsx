import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth";
import { ACCUEIL_PAR_ROLE } from "@/lib/types";
import { FormulaireConnexion } from "./formulaire";

export default async function PageConnexion({
  searchParams,
}: {
  searchParams: Promise<{ erreur?: string }>;
}) {
  const profile = await getProfile();
  if (profile) redirect(ACCUEIL_PAR_ROLE[profile.role]);

  const { erreur } = await searchParams;

  return (
    <main className="contenu" style={{ maxWidth: 420, paddingTop: 64 }}>
      <h1>AI Clinic</h1>
      <p className="discret">Institut Rafaël · Institut Hartmann</p>

      <div className="carte" style={{ marginTop: 24 }}>
        {erreur === "inactif" && (
          <p className="note" style={{ marginTop: 0 }}>
            Ce compte est désactivé. Contactez l&apos;administrateur de la
            plateforme.
          </p>
        )}
        <FormulaireConnexion />
      </div>

      <p className="discret" style={{ marginTop: 24 }}>
        Maquette fonctionnelle, données fictives.
      </p>
    </main>
  );
}
