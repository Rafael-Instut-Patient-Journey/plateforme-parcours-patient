import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Question } from "@/lib/types";
import { FormulaireQuestionnaire } from "./formulaire";

export const dynamic = "force-dynamic";

export default async function PageQuestionnaire({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireProfile(["patient"]);
  const { id } = await params;
  const supabase = await createClient();

  // La RLS garantit qu'on ne lit que les envois destinés à ce patient :
  // un identifiant deviné dans l'URL ne donne rien.
  const { data: envoi } = await supabase
    .from("assignments")
    .select("id, status, questionnaire_id, questionnaires(title, description)")
    .eq("id", id)
    .maybeSingle();

  if (!envoi) notFound();

  const meta = (
    envoi as unknown as {
      questionnaires: { title: string; description: string | null } | null;
    }
  ).questionnaires;

  if (envoi.status === "completed") {
    return (
      <>
        <h1>Déjà envoyé</h1>
        <div className="carte" style={{ marginTop: 16, maxWidth: 640 }}>
          <p>
            Vous avez déjà répondu à ce questionnaire. Merci pour votre
            participation.
          </p>
          <Link className="bouton secondaire" href="/portail">
            Retour à l&apos;accueil
          </Link>
        </div>
      </>
    );
  }

  const { data: questions } = await supabase
    .from("questions")
    .select("id, position, code, label, type, value_min, value_max, is_required")
    .eq("questionnaire_id", envoi.questionnaire_id)
    .order("position");

  return (
    <>
      <h1>{meta?.title ?? "Questionnaire"}</h1>
      {meta?.description && (
        <p className="discret" style={{ maxWidth: 720 }}>
          {meta.description}
        </p>
      )}

      <div style={{ marginTop: 24 }}>
        <FormulaireQuestionnaire
          assignmentId={envoi.id}
          questions={(questions ?? []) as Question[]}
        />
      </div>
    </>
  );
}
