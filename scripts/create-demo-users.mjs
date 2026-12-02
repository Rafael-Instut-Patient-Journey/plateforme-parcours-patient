/**
 * Crée les comptes de démonstration et rattache la patiente à sa fiche.
 *
 *   npm run seed:users
 *
 * Utilise la clé de service, qui contourne toutes les règles d'accès : elle
 * ne vit que dans .env.local, côté serveur, et jamais dans le navigateur.
 *
 * À lancer APRÈS les quatre migrations et seed.sql.
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

// Petit lecteur de .env.local : évite une dépendance de plus.
try {
  for (const ligne of readFileSync(".env.local", "utf8").split("\n")) {
    const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
} catch {
  // Pas de .env.local : on compte sur les variables d'environnement.
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const cleService = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !cleService) {
  console.error(
    "Variables manquantes. Renseignez NEXT_PUBLIC_SUPABASE_URL et " +
      "SUPABASE_SERVICE_ROLE_KEY dans .env.local.",
  );
  process.exit(1);
}

const supabase = createClient(url, cleService, {
  auth: { autoRefreshToken: false, persistSession: false },
  db: { schema: "engagement" },
});

// Claire Fontaine, créée par supabase/seed.sql dans demo_shared.patients.
const CLAIRE = "30000000-0000-0000-0000-000000000001";

const COMPTES = [
  {
    email: "claire.fontaine@exemple.test",
    password: "Demo-Patient-2026",
    full_name: "Claire Fontaine",
    role: "patient",
    patient_id: CLAIRE,
  },
  {
    email: "admin@exemple.test",
    password: "Demo-Admin-2026",
    full_name: "Théo Garnier",
    role: "admin",
    patient_id: null,
  },
  {
    email: "coordinatrice@exemple.test",
    password: "Demo-Coord-2026",
    full_name: "M. Dubois",
    role: "coordinator",
    patient_id: null,
  },
];

async function creerCompte(compte) {
  const { data, error } = await supabase.auth.admin.createUser({
    email: compte.email,
    password: compte.password,
    email_confirm: true,
    user_metadata: {
      full_name: compte.full_name,
      role: compte.role,
      patient_id: compte.patient_id,
    },
  });

  if (error) {
    if (/already/i.test(error.message)) {
      console.log(`· ${compte.email} existe déjà`);
      const { data: liste } = await supabase.auth.admin.listUsers();
      return liste.users.find((u) => u.email === compte.email) ?? null;
    }
    throw error;
  }

  console.log(`✓ ${compte.email} créé`);
  return data.user;
}

async function main() {
  let coordinatrice = null;

  for (const compte of COMPTES) {
    const utilisateur = await creerCompte(compte);
    if (!utilisateur) continue;

    // Le déclencheur a créé le profil ; on confirme rôle et rattachement au
    // cas où le compte existait déjà.
    const { error } = await supabase
      .from("profiles")
      .update({
        role: compte.role,
        full_name: compte.full_name,
        patient_id: compte.patient_id,
        is_active: true,
      })
      .eq("id", utilisateur.id);

    if (error) throw error;
    if (compte.role === "coordinator") coordinatrice = utilisateur.id;
  }

  // La coordinatrice doit être dans l'équipe soignante de Claire, sinon la
  // base lui refusera ses données cliniques : c'est le comportement voulu.
  if (coordinatrice) {
    const partage = createClient(url, cleService, {
      auth: { autoRefreshToken: false, persistSession: false },
      db: { schema: "demo_shared" },
    });
    const { error } = await partage
      .from("care_team")
      .upsert(
        { patient_id: CLAIRE, professional_id: coordinatrice, role: "coordinatrice" },
        { onConflict: "patient_id,professional_id" },
      );
    if (error) throw error;
    console.log("✓ Coordinatrice rattachée à l'équipe soignante de Claire");
  }

  console.log("\nComptes de démonstration :");
  for (const c of COMPTES) {
    console.log(`  ${c.role.padEnd(12)} ${c.email}  /  ${c.password}`);
  }
  console.log(
    "\nMots de passe de démonstration : à changer avant toute présentation publique.",
  );
}

main().catch((e) => {
  console.error("Échec :", e.message);
  process.exit(1);
});
