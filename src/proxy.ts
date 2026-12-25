/**
 * Proxy (anciennement « middleware », Next.js 16) : rafraîchit la session Supabase sur les pages du compte,
 * pour que la page suivante lise un jeton à jour. Rien d'autre ici ; les en-têtes de sécurité et la
 * redirection de la racine restent dans `next.config.ts`.
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { providers } from "@/shared/providers";

export async function proxy(request: NextRequest) {
  // Comptes éteints : rien ne doit appeler Supabase, retour immédiat.
  if (!providers.accounts.enabled) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(providers.accounts.url, providers.accounts.publicKey, {
    cookieOptions: { secure: process.env.NODE_ENV === "production" },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Déclenche le rafraîchissement du jeton si besoin ; chaque page fait ses propres vérifications.
  await supabase.auth.getUser();
  return response;
}

// Seules les pages du compte lisent la session : le reste du site ne passe jamais par ici.
export const config = {
  matcher: ["/fr/compte", "/fr/compte/:path*"],
};
