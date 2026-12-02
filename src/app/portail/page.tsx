import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { appointmentsForPatient, patientInfo } from "@/lib/shared";

export const dynamic = "force-dynamic";

function dateCourte(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AccueilPatient() {
  const profile = await requireProfile(["patient"]);
  const supabase = await createClient();

  if (!profile.patient_id) {
    return (
      <>
        <h1>Bonjour</h1>
        <div className="carte" style={{ marginTop: 16 }}>
          <p>
            Votre compte n&apos;est pas encore rattaché à une fiche patient.
            Signalez-le à l&apos;accueil de l&apos;Institut.
          </p>
        </div>
      </>
    );
  }

  const patient = await patientInfo(profile.patient_id);
  const rdv = await appointmentsForPatient(profile.patient_id);

  const { data: enAttente } = await supabase
    .from("assignments")
    .select("id, assigned_at, questionnaires(title, description)")
    .eq("status", "pending")
    .order("assigned_at", { ascending: false });

  const { count: consentements } = await supabase
    .from("consents")
    .select("id", { count: "exact", head: true });

  const aSigne = (consentements ?? 0) > 0;

  const prochains = rdv
    .filter((r) => new Date(r.starts_at) >= new Date())
    .slice(0, 3);

  type Attente = {
    id: string;
    questionnaires: { title: string; description: string | null } | null;
  };
  const questionnaires = (enAttente ?? []) as unknown as Attente[];

  return (
    <>
      <h1>Bonjour {patient?.first_name ?? profile.full_name.split(" ")[0]}</h1>
      <p className="discret">Votre espace à l&apos;Institut Rafaël</p>

      {!aSigne && (
        <div className="note" style={{ marginTop: 16 }}>
          <strong>Votre charte n&apos;est pas encore signée.</strong> Elle
          précise ce que nous faisons de vos données et ce que vous acceptez.{" "}
          <Link href="/portail/charte">La lire et la signer</Link>.
        </div>
      )}

      <div className="grille" style={{ marginTop: 24 }}>
        <div className="carte">
          <h2>Mes prochains rendez-vous</h2>
          {prochains.length === 0 ? (
            <p className="discret">Aucun rendez-vous à venir pour le moment.</p>
          ) : (
            <ul className="pile" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {prochains.map((r) => (
                <li key={r.id}>
                  <strong>{dateCourte(r.starts_at)}</strong>
                  <div className="discret">
                    {r.kind}
                    {r.practitioner ? ` · ${r.practitioner}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="discret" style={{ marginBottom: 0 }}>
            Rendez-vous gérés par le secrétariat.
          </p>
        </div>

        <div className="carte">
          <h2>Mes questionnaires</h2>
          {questionnaires.length === 0 ? (
            <p className="discret">
              Aucun questionnaire en attente. Il vous sera proposé au moment
              voulu dans votre parcours.
            </p>
          ) : (
            <div className="pile">
              {questionnaires.map((q) => (
                <div key={q.id}>
                  <strong>{q.questionnaires?.title ?? "Questionnaire"}</strong>
                  <div className="discret">
                    {q.questionnaires?.description ?? ""}
                  </div>
                  <Link
                    className="bouton"
                    href={`/portail/questionnaire/${q.id}`}
                    style={{ marginTop: 8 }}
                  >
                    Répondre
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="carte">
          <h2>Mes données</h2>
          <p>
            Vos réponses sont consultées par votre équipe soignante. Elles
            n&apos;entrent dans les statistiques de l&apos;Institut, sans votre
            nom, que si vous avez accepté le consentement « recherche ».
          </p>
          <Link href="/portail/faq">En savoir plus dans la FAQ</Link>
        </div>
      </div>
    </>
  );
}
