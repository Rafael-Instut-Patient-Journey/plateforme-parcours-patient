import { createBrowserClient } from "@supabase/ssr";

/**
 * Client Supabase côté navigateur.
 *
 * Il n'a que la clé publique : toute la sécurité repose sur les règles RLS
 * définies dans supabase/migrations/0003_engagement_rls.sql.
 *
 * Nos tables vivent dans le schéma `engagement`, pas dans `public`. Pensez à
 * exposer `engagement` et `shared` dans Supabase : Settings > API >
 * Exposed schemas. Sans cela, toutes les requêtes reviennent vides.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { db: { schema: "engagement" } },
  );
}
