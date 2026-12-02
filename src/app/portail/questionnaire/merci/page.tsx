import Link from "next/link";
import { requireProfile } from "@/lib/auth";

export default async function Merci() {
  const profile = await requireProfile(["patient"]);

  return (
    <div style={{ maxWidth: 640 }}>
      <h1>Merci {profile.full_name.split(" ")[0]}</h1>
      <div className="note">
        <p style={{ marginTop: 0 }}>
          Vos réponses ont bien été envoyées. Votre équipe soignante les
          retrouvera dans votre dossier.
        </p>
        <p style={{ marginBottom: 0 }}>
          Elles ne sont comptées dans les statistiques de l&apos;Institut, sans
          votre nom, que si vous avez accepté le consentement « recherche ».
        </p>
      </div>
      <p style={{ marginTop: 24 }}>
        <Link className="bouton secondaire" href="/portail">
          Retour à l&apos;accueil
        </Link>
      </p>
    </div>
  );
}
