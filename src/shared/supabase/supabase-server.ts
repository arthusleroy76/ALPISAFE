/**
 * Client Supabase du serveur (Route Handlers, composants serveur) : jamais créé si les comptes sont éteints.
 * Les cookies sont lus et réécrits comme le demande la documentation de `@supabase/ssr` ; l'écriture échoue
 * silencieusement depuis un composant serveur en lecture seule, le proxy rafraîchit déjà la session ailleurs.
 */
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { providers } from "@/shared/providers";

export type SupabaseServerClient = {
  supabase: ReturnType<typeof createServerClient>;
  /**
   * Rempli par Supabase au premier cookie de session posé (`Cache-Control`, entre autres) : à recopier sur
   * la réponse, pour qu'un CDN ou un proxy ne serve jamais le jeton d'une personne à une autre.
   */
  pendingHeaders: Record<string, string>;
};

export async function createSupabaseServerClient(): Promise<SupabaseServerClient | null> {
  if (!providers.accounts.enabled) return null;
  const cookieStore = await cookies();
  const pendingHeaders: Record<string, string> = {};
  const supabase = createServerClient(providers.accounts.url, providers.accounts.publicKey, {
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, headers) {
        Object.assign(pendingHeaders, headers);
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Lecture seule depuis un composant serveur : sans effet, le proxy rafraîchit déjà la session.
        }
      },
    },
  });
  return { supabase, pendingHeaders };
}
