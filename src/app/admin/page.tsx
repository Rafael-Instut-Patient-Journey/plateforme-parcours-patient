import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Echelle = {
  scale_code: string;
  scale_label: string;
  direction: "functional" | "symptom" | "global";
  average: number;
  responses: number;
};

type Suivi = { status: string; patients: number };

const LIBELLE_SUIVI: Record<string, string> = {
  active: "Suivi en cours",
  to_call: "À rappeler",
  lost: "Perdus de vue",
  confirmed_active: "Présence confirmée",
};

function Barre({ valeur }: { valeur: number }) {
  return (
    <div className="barre">
      <span style={{ width: `${Math.max(0, Math.min(100, valeur))}%` }} />
    </div>
  );
}

export default async function TableauDeBord() {
  await requireProfile(["admin"]);
  const supabase = await createClient();

  const [qualite, tendance, suivi] = await Promise.all([
    supabase.rpc("dashboard_quality_of_life"),
    supabase.rpc("dashboard_trend"),
    supabase.rpc("dashboard_followup"),
  ]);

  const echelles = (qualite.data ?? []) as Echelle[];
  const mois = (tendance.data ?? []) as {
    month: string;
    average: number;
    responses: number;
  }[];
  const etats = (suivi.data ?? []) as Suivi[];

  const global = echelles.find((e) => e.direction === "global");
  const reponses = echelles.length > 0 ? echelles[0].responses : 0;
  const aRappeler = etats.find((e) => e.status === "to_call")?.patients ?? 0;

  const fonctionnelles = echelles.filter((e) => e.direction !== "symptom");
  const symptomes = echelles.filter((e) => e.direction === "symptom");

  return (
    <>
      <h1>Tableau de bord</h1>
      <p className="discret">Institut Rafaël · qualité de vie et suivi</p>

      <div className="note" style={{ marginTop: 16 }}>
        Indicateurs anonymisés. Ce compte n&apos;a pas accès aux réponses
        individuelles : la base les lui refuse. Seuls les patients ayant
        accepté le consentement « recherche » sont comptés, et une échelle
        n&apos;apparaît qu&apos;à partir de cinq réponses.
      </div>

      <div className="grille" style={{ marginTop: 20 }}>
        <div className="carte">
          <div className="chiffre">{reponses}</div>
          <div className="discret">Réponses prises en compte</div>
        </div>
        <div className="carte">
          <div className="chiffre">
            {global ? Number(global.average).toFixed(0) : "—"}
          </div>
          <div className="discret">État de santé global (sur 100)</div>
        </div>
        <div className="carte">
          <div className="chiffre">{aRappeler}</div>
          <div className="discret">Patients à rappeler</div>
        </div>
      </div>

      {echelles.length === 0 ? (
        <div className="carte" style={{ marginTop: 16 }}>
          <p className="discret" style={{ margin: 0 }}>
            Pas encore assez de réponses pour afficher des indicateurs.
          </p>
        </div>
      ) : (
        <div className="grille" style={{ marginTop: 16 }}>
          <div className="carte">
            <h2>Fonctionnement et état global</h2>
            <p className="discret">Un score élevé est un bon résultat.</p>
            <div className="pile">
              {fonctionnelles.map((e) => (
                <div key={e.scale_code}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{e.scale_label}</span>
                    <strong>{Number(e.average).toFixed(0)}</strong>
                  </div>
                  <Barre valeur={Number(e.average)} />
                </div>
              ))}
            </div>
          </div>

          <div className="carte">
            <h2>Symptômes</h2>
            <p className="discret">Ici, un score élevé est un mauvais résultat.</p>
            <div className="pile">
              {symptomes.map((e) => (
                <div key={e.scale_code}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>{e.scale_label}</span>
                    <strong>{Number(e.average).toFixed(0)}</strong>
                  </div>
                  <Barre valeur={Number(e.average)} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grille" style={{ marginTop: 16 }}>
        <div className="carte">
          <h2>État de santé global par mois</h2>
          {mois.length === 0 ? (
            <p className="discret">Pas encore de donnée.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Mois</th>
                  <th>Score moyen</th>
                  <th>Réponses</th>
                </tr>
              </thead>
              <tbody>
                {mois.map((m) => (
                  <tr key={m.month}>
                    <td>
                      {new Date(m.month).toLocaleDateString("fr-FR", {
                        month: "long",
                        year: "numeric",
                      })}
                    </td>
                    <td>{Number(m.average).toFixed(0)}</td>
                    <td>{m.responses}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="carte">
          <h2>Suivi des patients</h2>
          <table>
            <tbody>
              {etats.map((e) => (
                <tr key={e.status}>
                  <td>{LIBELLE_SUIVI[e.status] ?? e.status}</td>
                  <td>
                    <strong>{e.patients}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="discret" style={{ marginBottom: 0 }}>
            La règle de détection des perdus de vue est paramétrable. Le seuil
            actuel est provisoire, à confirmer avec l&apos;Institut.
          </p>
        </div>
      </div>
    </>
  );
}
