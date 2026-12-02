import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Ligne = {
  id: string;
  status: string;
  assigned_at: string;
  completed_at: string | null;
  questionnaires: { title: string; description: string | null } | null;
};

export default async function MesQuestionnaires() {
  await requireProfile(["patient"]);
  const supabase = await createClient();

  const { data } = await supabase
    .from("assignments")
    .select("id, status, assigned_at, completed_at, questionnaires(title, description)")
    .order("assigned_at", { ascending: false });

  const lignes = (data ?? []) as unknown as Ligne[];
  const enAttente = lignes.filter((l) => l.status === "pending");
  const faits = lignes.filter((l) => l.status === "completed");

  return (
    <>
      <h1>Mes questionnaires</h1>

      <h2 style={{ marginTop: 24 }}>À remplir</h2>
      {enAttente.length === 0 ? (
        <div className="carte">
          <p className="discret" style={{ margin: 0 }}>
            Rien à remplir pour le moment. Un questionnaire vous sera proposé
            au moment voulu dans votre parcours.
          </p>
        </div>
      ) : (
        <div className="pile">
          {enAttente.map((l) => (
            <div className="carte" key={l.id}>
              <h3>{l.questionnaires?.title ?? "Questionnaire"}</h3>
              {l.questionnaires?.description && (
                <p className="discret">{l.questionnaires.description}</p>
              )}
              <Link className="bouton" href={`/portail/questionnaire/${l.id}`}>
                Répondre
              </Link>
            </div>
          ))}
        </div>
      )}

      {faits.length > 0 && (
        <>
          <h2 style={{ marginTop: 32 }}>Déjà envoyés</h2>
          <div className="carte">
            <table>
              <thead>
                <tr>
                  <th>Questionnaire</th>
                  <th>Envoyé le</th>
                </tr>
              </thead>
              <tbody>
                {faits.map((l) => (
                  <tr key={l.id}>
                    <td>{l.questionnaires?.title ?? "Questionnaire"}</td>
                    <td>
                      {l.completed_at
                        ? new Date(l.completed_at).toLocaleDateString("fr-FR")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
