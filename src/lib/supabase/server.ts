import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

type CookieToSet = { name: string; value: string; options: CookieOptions };

function cookieAdapter(store: Awaited<ReturnType<typeof cookies>>) {
  return {
    getAll() {
      return store.getAll();
    },
    setAll(cookiesToSet: CookieToSet[]) {
      try {
        cookiesToSet.forEach(({ name, value, options }) =>
          store.set(name, value, options),
        );
      } catch {
        // Appelé depuis un composant serveur : le middleware rafraîchit déjà
        // la session, on peut ignorer.
      }
    },
  };
}

/** Client pour les composants serveur et les Server Actions, schéma `engagement`. */
export async function createClient() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { db: { schema: "engagement" }, cookies: cookieAdapter(store) },
  );
}

/**
 * Même client, mais pointé sur le schéma `shared` : les sept fonctions que
 * les équipes s'échangent. Les cinq que nous ne possédons pas sont encore
 * des bouchons (voir 0002_fonctions_partagees.sql).
 */
export async function createSharedClient() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { db: { schema: "shared" }, cookies: cookieAdapter(store) },
  );
}
