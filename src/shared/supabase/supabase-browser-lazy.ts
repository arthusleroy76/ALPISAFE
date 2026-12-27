/**
 * Client Supabase du navigateur chargé à la demande : la bibliothèque n'entre dans le JavaScript d'aucune page
 * tant que les comptes sont éteints, et seulement au premier besoin quand ils sont allumés.
 */
import { providers } from "@/shared/providers";

type BrowserClient = NonNullable<ReturnType<typeof import("./supabase-browser").createSupabaseBrowserClient>>;

let client: Promise<BrowserClient | null> | null = null;

export function loadSupabaseBrowserClient(): Promise<BrowserClient | null> {
  if (!providers.accounts.enabled) return Promise.resolve(null);
  client ??= import("./supabase-browser")
    .then((module) => module.createSupabaseBrowserClient())
    .catch((error: unknown) => {
      // Import raté (réseau faible) : on ne garde pas l'échec, l'appel suivant redemande la bibliothèque.
      client = null;
      throw error;
    });
  return client;
}
