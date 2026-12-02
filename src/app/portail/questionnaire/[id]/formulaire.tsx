"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { envoyerQuestionnaire, type EtatEnvoi } from "./actions";
import type { Question } from "@/lib/types";

function BoutonEnvoi() {
  const { pending } = useFormStatus();
  return (
    <button className="bouton" type="submit" disabled={pending}>
      {pending ? "Envoi en cours…" : "Envoyer mes réponses"}
    </button>
  );
}

function Echelle({ question, rang }: { question: Question; rang: number }) {
  const min = question.value_min ?? 1;
  const max = question.value_max ?? 4;
  const valeurs = Array.from({ length: max - min + 1 }, (_, i) => min + i);

  return (
    <div className="carte">
      <fieldset>
        <legend>
          {rang}. {question.label}
        </legend>
        <div className="echelle">
          {valeurs.map((n) => (
            <div key={n} style={{ position: "relative" }}>
              <input
                type="radio"
                id={`${question.id}-${n}`}
                name={`q_${question.id}`}
                value={n}
              />
              <label
                htmlFor={`${question.id}-${n}`}
                aria-label={`Note ${n} sur ${max}`}
              >
                {n}
              </label>
            </div>
          ))}
        </div>
        <p className="discret" style={{ marginBottom: 0 }}>
          {min} = pas du tout · {max} = beaucoup
        </p>
      </fieldset>
    </div>
  );
}

export function FormulaireQuestionnaire({
  assignmentId,
  questions,
}: {
  assignmentId: string;
  questions: Question[];
}) {
  const [etat, action] = useActionState<EtatEnvoi, FormData>(
    envoyerQuestionnaire,
    { erreur: null },
  );

  return (
    <form action={action} className="pile" style={{ maxWidth: 720 }}>
      <input type="hidden" name="assignmentId" value={assignmentId} />
      {questions.map((q) => (
        <input key={q.id} type="hidden" name="questionId" value={q.id} />
      ))}

      {questions.map((q, i) => (
        <Echelle key={q.id} question={q} rang={i + 1} />
      ))}

      <div className="carte">
        <label htmlFor="comment">Un commentaire ? (facultatif)</label>
        <textarea id="comment" name="comment" rows={4} />
        <p className="discret" style={{ marginBottom: 0 }}>
          Votre commentaire est transmis sans votre nom dans les statistiques.
          Évitez d&apos;y écrire ce qui pourrait vous identifier.
        </p>
      </div>

      {etat.erreur && (
        <p className="erreur" role="alert">
          {etat.erreur}
        </p>
      )}

      <div>
        <BoutonEnvoi />
      </div>
    </form>
  );
}
