/**
 * Page de retour des liens envoyés par e-mail (confirmation d'adresse, nouveau mot de passe) : échange le
 * code PKCE contre une session, puis renvoie vers le compte ou vers le formulaire de nouveau mot de passe.
 * Sans code, ou si Supabase refuse l'échange (lien expiré, déjà servi, ou ouvert sur un autre appareil),
 * renvoie vers le compte avec `?erreur=lien`, qui y affiche un message clair.
 */
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/shared/supabase/supabase-server";
import { providers } from "@/shared/providers";

function withHeaders(response: NextResponse, headers: Record<string, string>): NextResponse {
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
  return response;
}

export async function GET(request: Request) {
  if (!providers.accounts.enabled) return new Response("Introuvable", { status: 404 });
  const url = new URL(request.url);
  const erreurLien = NextResponse.redirect(new URL("/fr/compte?erreur=lien", url));

  const code = url.searchParams.get("code");
  if (!code) return erreurLien;

  const client = await createSupabaseServerClient();
  if (!client) return erreurLien;
  const { error } = await client.supabase.auth.exchangeCodeForSession(code);
  if (error) return withHeaders(erreurLien, client.pendingHeaders);

  const destination = url.searchParams.get("suite") === "nouveau-mot-de-passe" ? "/fr/compte/nouveau-mot-de-passe" : "/fr/compte";
  return withHeaders(NextResponse.redirect(new URL(destination, url)), client.pendingHeaders);
}
