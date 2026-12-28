/**
 * Construit le texte du service worker (`src/app/sw.js/route.ts`), pour ne jamais coder `VERSION` en dur
 * dans un fichier statique qu'on oublierait de changer. Conception : voir
 * `docs/superpowers/specs/2026-12-21-hors-ligne-design.md`.
 */

/** VERCEL_GIT_COMMIT_SHA d'abord (change à chaque déploiement réel) ; sinon l'identifiant de build de Next
 * (`request.nextUrl.buildId`, change à chaque `next build`) ; sinon `"dev"` (serveur de développement). */
export function resolveServiceWorkerVersion(env: Record<string, string | undefined>, buildId?: string): string {
  return env.VERCEL_GIT_COMMIT_SHA || buildId || "dev";
}

/**
 * Service worker normal, en texte : toute la ligne ci-dessous doit rester sur une ligne, sans guillemet
 * droit non échappé, car `version` (un hachage ou l'identifiant de build, jamais saisi par une personne)
 * y est insérée telle quelle.
 */
export function buildServiceWorkerScript(version: string): string {
  return `
/**
 * Service worker AlpiSafe, écrit à la main, sans bibliothèque : le minimum pour ouvrir une page de repli
 * hors ligne et resservir les ressources statiques du site déjà vues. Conception : voir
 * \`docs/superpowers/specs/2026-12-21-hors-ligne-design.md\`. Servi par une route (\`src/app/sw.js/route.ts\`),
 * pas un fichier statique : \`VERSION\` vient du déploiement, jamais d'une ligne à changer à la main.
 *
 * Jamais mis en cache ici : /api/*, /fr/compte*, /fr/suivi* (données personnelles), et rien d'une
 * autre origine (tuiles de carte, météo, bulletins : licences non vérifiées pour un usage hors ligne,
 * et ce ne sont de toute façon pas des requêtes de ce site).
 *
 * \`install\` échoue (et le navigateur retente plus tard) si la page de repli ou l'une de ses ressources
 * ne répond pas : jamais de version à moitié installée. Les pages du programme et du carnet d'observations
 * sont prises en plus, sans exigence. \`activate\` supprime tout cache d'une version précédente ; \`skipWaiting\` et \`clients.claim\`
 * font prendre la main dès le prochain rechargement.
 */
const VERSION = "${version}";
const CACHE = "alpisafe-" + VERSION;
const OFFLINE_URL = "/fr/hors-ligne";
// Le programme reçu par un lien se relit sans réseau : sa page ne contient aucune donnée, tout est dans le fragment.
const PROGRAMME_URL = "/fr/programme";
// Le carnet d'observations se remplit sans réseau : sa page ne contient aucune donnée, tout est sur l'appareil.
const OBSERVATION_URL = "/fr/observation";
// Le réseau d'une navigation a 4 s pour répondre : passé ce délai, la page de repli vaut mieux qu'une
// attente qui ne finit jamais (réseau très faible, ni en ligne ni franchement coupé).
const NAVIGATION_TIMEOUT_MS = 4000;

// Ressources statiques, nommées par leur contenu (hachées) : une fois vues, elles ne changent plus.
const STATIC = /\\/_next\\/static\\/|\\.(?:js|css|woff2?|png|svg|ico|webmanifest)$/;
const ASSET_IN_HTML = /(?:src|href)="(\\/_next\\/static\\/[^"]+)"/g;
// Une police déclarée par @font-face dans une feuille de style précachée : jamais vue dans le document.
const FONT_IN_CSS = /url\\((\\/_next\\/static\\/[^)]+\\.woff2?)\\)/g;
const NEVER_CACHE = [/^\\/api\\//, /^\\/fr\\/compte/, /^\\/fr\\/suivi/];

// Une page qui doit s'hydrater sans réseau : on prend aussi son JavaScript et son style, trouvés dans le
// document lui-même plutôt que devinés (pas de liste d'actifs à tenir à jour). La page n'entre dans le cache
// qu'une fois ses ressources là.
async function precache(cache, url) {
  const page = await fetch(url);
  if (!page.ok) throw new Error("page illisible : " + page.status);
  const html = await page.clone().text();
  const assets = [...new Set([...html.matchAll(ASSET_IN_HTML)].map((match) => match[1]))];
  const responses = await Promise.all(
    assets.map(async (asset) => {
      const response = await fetch(asset);
      if (!response.ok) throw new Error("ressource manquante : " + asset);
      return { asset, response };
    }),
  );
  // Les polices d'une feuille de style ne sont jamais citées par la page : il faut lire le CSS.
  const fonts = new Set();
  await Promise.all(
    responses.map(async ({ asset, response }) => {
      const copy = response.clone();
      await cache.put(asset, response);
      if (!asset.endsWith(".css")) return;
      const css = await copy.text();
      for (const match of css.matchAll(FONT_IN_CSS)) fonts.add(match[1]);
    }),
  );
  await Promise.all(
    [...fonts].map(async (font) => {
      const response = await fetch(font);
      if (response.ok) await cache.put(font, response);
    }),
  );
  await cache.put(url, page);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await precache(cache, OFFLINE_URL);
      // Le programme est un plus : sa panne ne prive pas l'appareil de la page de repli ni de la mise à jour.
      await precache(cache, PROGRAMME_URL).catch(() => {});
      await precache(cache, OBSERVATION_URL).catch(() => {});
    })(),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

function mustSkip(url) {
  // Seules les requêtes vers AlpiSafe lui-même sont concernées : tout le reste suit son chemin normal.
  if (url.origin !== self.location.origin) return true;
  return NEVER_CACHE.some((pattern) => pattern.test(url.pathname));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (mustSkip(url)) return;
  const navigation = request.mode === "navigate";
  if (!navigation && !STATIC.test(url.pathname)) return;

  // Réseau d'abord, toujours : en ligne, cette ligne ne change rien à ce que le navigateur aurait fait
  // seul (pas de double lecture du cache qui fausserait les mesures de poids d'une page déjà vue deux
  // fois dans la même navigation, par exemple préchargée puis demandée). Le cache ne sert qu'au moment
  // où le réseau échoue vraiment : hors ligne, trop lent pour une navigation, ou page jamais visitée
  // dont la préchauffe de l'installation n'a pas eu le temps de passer.
  event.respondWith(
    (async () => {
      const controller = navigation ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS) : null;
      try {
        return await fetch(request, controller ? { signal: controller.signal } : undefined);
      } catch {
        const fallback = url.pathname === PROGRAMME_URL || url.pathname === OBSERVATION_URL ? url.pathname : OFFLINE_URL;
        const cached = navigation ? (await caches.match(fallback)) || (await caches.match(OFFLINE_URL)) : await caches.match(request);
        return cached || Response.error();
      } finally {
        if (timer) clearTimeout(timer);
      }
    })(),
  );
});
`.trim();
}

/**
 * Coupe-circuit (\`NEXT_PUBLIC_SW=off\`) : remplace le service worker normal par un qui se désinstalle lui-même,
 * pour un déploiement qui tourne mal. Vide tous les caches AlpiSafe, se désenregistre, puis recharge les
 * onglets ouverts pour qu'ils repassent aussitôt par le réseau normal.
 */
export function buildKillSwitchServiceWorkerScript(): string {
  return `
/**
 * Service worker de secours (NEXT_PUBLIC_SW=off) : vide les caches AlpiSafe et se désenregistre.
 * Voir « Si un déploiement tourne mal » dans \`docs/superpowers/specs/2026-12-21-hors-ligne-design.md\`.
 */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key.startsWith("alpisafe-")).map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) client.navigate(client.url);
    })(),
  );
});
`.trim();
}
