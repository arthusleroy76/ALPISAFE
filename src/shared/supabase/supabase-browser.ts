/** Client Supabase du navigateur : jamais créé si les comptes sont éteints (`providers.accounts`). */
import { createBrowserClient } from "@supabase/ssr";
import { providers } from "@/shared/providers";

export function createSupabaseBrowserClient() {
  if (!providers.accounts.enabled) return null;
  return createBrowserClient(providers.accounts.url, providers.accounts.publicKey);
}
