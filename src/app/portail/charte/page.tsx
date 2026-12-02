import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { FormulaireCharte } from "./formulaire";

export const dynamic = "force-dynamic";

const LIBELLE: Record<string, string> = {
  software: "Utilisation des outils numériques",
  research: "Recherche, sans votre nom",
  rct_sharing: "Présentation en réunion de concertation",
};

export default async function PageCharte({
  searchParams,
}: {
  searchParams: Promise<{ signee?: string }>;
}) {
  await requireProfile(["patient"]);
  const { signee } = await searchParams;
  const supabase = await createClient();

  const { data: charte } = await supabase
    .from("charter_versions")
    .select("id, version, body")
    .not("published_at", "is", null)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: consentements } = await supabase
    .from("consents")
    .select("consent_type, granted, signed_at");

  const deja = (consentements ?? []) as {
    consent_type: string;
    granted: boolean;
    signed_at: string;
  }[];

  if (!charte) {
    return (
      <>
        <h1>Ma charte</h1>
        <div className="carte" style={{ marginTop: 16 }}>
          <p className="discret">
            Aucune charte publiée pour le moment.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Ma charte</h1>
      <p className="discret">Version {charte.version}</p>

      {signee === "1" && (
        <div className="note" style={{ marginTop: 16 }}>
          Vos choix ont bien été enregistrés. Merci.
        </div>
      )}

      <div className="carte" style={{ marginTop: 16, maxWidth: 720 }}>
        <p style={{ marginTop: 0, whiteSpace: "pre-line" }}>{charte.body}</p>
      </div>

      {deja.length > 0 && (
        <div className="carte" style={{ marginTop: 16, maxWidth: 720 }}>
          <h2>Vos choix actuels</h2>
          <table>
            <tbody>
              {deja.map((c) => (
                <tr key={c.consent_type}>
                  <td>{LIBELLE[c.consent_type] ?? c.consent_type}</td>
                  <td>
                    <strong>{c.granted ? "Accepté" : "Refusé"}</strong>
                  </td>
                  <td className="discret">
                    {new Date(c.signed_at).toLocaleDateString("fr-FR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 style={{ marginTop: 32 }}>
        {deja.length > 0 ? "Modifier mes choix" : "Mes choix"}
      </h2>
      <p className="discret" style={{ maxWidth: 720 }}>
        Trois accords distincts. Vous pouvez en accepter un et refuser les
        autres.
      </p>
      <FormulaireCharte charterVersionId={charte.id} />
    </>
  );
}
