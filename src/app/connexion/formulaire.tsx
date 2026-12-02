"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { seConnecter, type EtatConnexion } from "./actions";

function BoutonEnvoi() {
  const { pending } = useFormStatus();
  return (
    <button className="bouton" type="submit" disabled={pending} style={{ width: "100%" }}>
      {pending ? "Connexion…" : "Se connecter"}
    </button>
  );
}

export function FormulaireConnexion() {
  const [etat, action] = useActionState<EtatConnexion, FormData>(seConnecter, {
    erreur: null,
  });

  return (
    <form action={action} className="pile">
      <div>
        <label htmlFor="email">Adresse e-mail</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label htmlFor="password">Mot de passe</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {etat.erreur && <p className="erreur" role="alert">{etat.erreur}</p>}
      <BoutonEnvoi />
    </form>
  );
}
