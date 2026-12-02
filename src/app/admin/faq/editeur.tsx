"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { enregistrerFaq, type EtatFaq } from "./actions";
import type { FaqEntry } from "@/lib/types";

function BoutonEnregistrer({ modification }: { modification: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button className="bouton" type="submit" disabled={pending}>
      {pending
        ? "Enregistrement…"
        : modification
          ? "Enregistrer les changements"
          : "Ajouter à la FAQ"}
    </button>
  );
}

export function EditeurFaq({ entree }: { entree: FaqEntry | null }) {
  const [etat, action] = useActionState<EtatFaq, FormData>(enregistrerFaq, {
    erreur: null,
  });
  const ref = useRef<HTMLFormElement>(null);

  // Après un ajout réussi, vider le formulaire pour la saisie suivante.
  useEffect(() => {
    if (etat.ok && !entree) ref.current?.reset();
  }, [etat.ok, entree]);

  return (
    <div className="carte">
      <h2>{entree ? "Modifier la question" : "Ajouter une question"}</h2>

      <form ref={ref} action={action} className="pile">
        {entree && <input type="hidden" name="id" value={entree.id} />}

        <div>
          <label htmlFor="question">Question</label>
          <input
            id="question"
            name="question"
            type="text"
            required
            defaultValue={entree?.question ?? ""}
          />
        </div>

        <div>
          <label htmlFor="answer">Réponse</label>
          <textarea
            id="answer"
            name="answer"
            rows={3}
            required
            defaultValue={entree?.answer ?? ""}
          />
        </div>

        <div>
          <label htmlFor="category">Catégorie (facultatif)</label>
          <input
            id="category"
            name="category"
            type="text"
            defaultValue={entree?.category ?? ""}
            style={{ maxWidth: 320 }}
          />
        </div>

        {etat.erreur && (
          <p className="erreur" role="alert">
            {etat.erreur}
          </p>
        )}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <BoutonEnregistrer modification={!!entree} />
          {entree && (
            <a className="bouton secondaire" href="/admin/faq">
              Annuler
            </a>
          )}
        </div>
      </form>
    </div>
  );
}
