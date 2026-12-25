import type { NextRequest } from "next/server";
import { buildKillSwitchServiceWorkerScript, buildServiceWorkerScript, resolveServiceWorkerVersion } from "@/features/hors-ligne/logique/build-service-worker";

/**
 * Sert `/sw.js` : un fichier statique figerait `VERSION` jusqu'au prochain changement de ligne, qu'on
 * oublierait. Ici, `VERSION` suit le déploiement (`VERCEL_GIT_COMMIT_SHA`, sinon l'identifiant de build
 * de Next). `NEXT_PUBLIC_SW=off` sert à la place le service worker de secours qui se désinstalle lui-même
 * (« Si un déploiement tourne mal », `docs/superpowers/specs/2026-12-21-hors-ligne-design.md`).
 */
export async function GET(request: NextRequest) {
  const body =
    process.env.NEXT_PUBLIC_SW === "off"
      ? buildKillSwitchServiceWorkerScript()
      : buildServiceWorkerScript(resolveServiceWorkerVersion(process.env, request.nextUrl.buildId));
  return new Response(body, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    },
  });
}
