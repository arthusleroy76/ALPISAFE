/**
 * Service worker AlpiSafe, écrit à la main, sans bibliothèque : le minimum pour ouvrir une page de repli
 * hors ligne et resservir les ressources statiques du site déjà vues. Conception : voir
 * `docs/superpowers/specs/2026-12-21-hors-ligne-design.md`.
 *
 * Jamais mis en cache ici : /api/*, /fr/compte*, /fr/suivi* (données personnelles), et rien d'une
 * autre origine (tuiles de carte, météo, bulletins : licences non vérifiées pour un usage hors ligne,
 * et ce ne sont de toute façon pas des requêtes de ce site).
 *
 * `VERSION` est la seule ligne à changer pour forcer une nouvelle version : `install` récupère la page de
 * repli (et son JavaScript), `activate` supprime tout cache d'une version précédente, `skipWaiting` et
 * `clients.claim` font prendre la main dès le prochain rechargement, sans navigation fantôme.
 */
const VERSION = "v1";
const CACHE = `alpisafe-${VERSION}`;
const OFFLINE_URL = "/fr/hors-ligne";

// Ressources statiques, nommées par leur contenu (hachées) : une fois vues, elles ne changent plus.
const STATIC = /\/_next\/static\/|\.(?:js|css|woff2?|png|svg|ico|webmanifest)$/;
const NEVER_CACHE = [/^\/api\//, /^\/fr\/compte/, /^\/fr\/suivi/];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      try {
        const page = await fetch(OFFLINE_URL);
        if (!page.ok) return;
        await cache.put(OFFLINE_URL, page.clone());
        // La page de repli doit s'hydrater sans réseau : on prend aussi son JavaScript et son style,
        // trouvés dans le document lui-même plutôt que devinés (pas de liste d'assets à tenir à jour).
        const html = await page.text();
        const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((match) => match[1]);
        await Promise.all(
          [...new Set(assets)].map(async (asset) => {
            try {
              const response = await fetch(asset);
              if (response.ok) await cache.put(asset, response);
            } catch {
              // Hors ligne dès l'installation : la page de repli reste utilisable sans script.
            }
          }),
        );
      } catch {
        // Pas de réseau à l'installation : rien à précharger pour l'instant, le prochain passage réessaiera.
      }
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
  // où `fetch` échoue vraiment : hors ligne, ou page jamais visitée dont la préchauffe de l'installation
  // n'a pas eu le temps de passer.
  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(navigation ? OFFLINE_URL : request);
      return cached ?? Response.error();
    }),
  );
});
