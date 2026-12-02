"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { signerCharte, type EtatCharte } from "./actions";

function BoutonSigner() {
  const { pending } = useFormStatus();
  return (
    <button className="bouton" type="submit" disabled={pending}>
      {pending ? "Enregistrement…" : "Signer la charte"}
    </button>
  );
}

function Consentement({
  nom,
  titre,
  texte,
  defaut,
}: {
  nom: string;
  titre: string;
  texte: string;
  defaut?: boolean;
}) {
  return (
    <div className="carte">
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <input
          id={nom}
          name={nom}
          type="checkbox"
          defaultChecked={defaut}
          style={{ width: 22, height: 22, marginTop: 2, flexShrink: 0 }}
        />
        <div>
          <label htmlFor={nom} style={{ marginBottom: 4 }}>
            {titre}
          </label>
          <p style={{ margin: 0 }}>{texte}</p>
        </div>
      </div>
    </div>
  );
}

export function FormulaireCharte({
  charterVersionId,
}: {
  charterVersionId: string;
}) {
  const [etat, action] = useActionState<EtatCharte, FormData>(signerCharte, {
    erreur: null,
  });

  return (
    <form action={action} className="pile" style={{ maxWidth: 720 }}>
      <input type="hidden" name="charterVersionId" value={charterVersionId} />

      <Consentement
        nom="software"
        titre="J'accepte l'utilisation des outils numériques de l'Institut"
        texte="Nécessaire pour ouvrir votre espace patient et recevoir vos questionnaires."
        defaut
      />
      <Consentement
        nom="research"
        titre="J'accepte que mes réponses servent à la recherche, sans mon nom"
        texte="Vos réponses sont alors comptées dans les statistiques de l'Institut, sous forme de moyennes. Votre nom n'y apparaît jamais. Vous pouvez refuser sans rien changer à vos soins."
      />
      <Consentement
        nom="rct_sharing"
        titre="J'accepte que mon dossier soit présenté en réunion de concertation"
        texte="Votre situation peut alors être discutée entre professionnels de l'Institut pour ajuster vos soins."
      />

      {etat.erreur && (
        <p className="erreur" role="alert">
          {etat.erreur}
        </p>
      )}

      <div>
        <BoutonSigner />
      </div>

      <p className="discret">
        Vous pouvez revenir sur ces choix. La date et la version acceptée sont
        enregistrées.
      </p>
    </form>
  );
}
