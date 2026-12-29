import type { Page } from "@playwright/test";
import { expect, test } from "./support";

/**
 * Budget de performance, mesuré à chaque passage des parcours. Poids compressé du JavaScript, des styles
 * et des polices servis par AlpiSafe (les tuiles et services ne comptent pas), et décalage de mise en page.
 * Mesures de laboratoire, pas des données d'usage : `scripts/mesure-performance.mjs` donne LCP et INP
 * en conditions de téléphone simulées, voir `docs/performance.md`.
 * Relever un budget se fait dans ce fichier, en le disant dans le commit.
 */
const BUDGET_KO: Record<string, { js: number; css: number; font: number }> = {
  "/fr": { js: 420, css: 24, font: 64 },
  // La carte réduite (recherche, zoom, crédits) : mesurée à 521 Ko de JavaScript et 28 Ko de styles le 24/12/2026.
  "/fr/carte": { js: 530, css: 30, font: 64 },
  // L’ancienne carte complète, sous sa nouvelle adresse : même plafond qu’avant.
  "/fr/carte/outils": { js: 600, css: 36, font: 64 },
  // La carte est l’écran de la première page du parcours : mesuré à 544 Ko de JavaScript et 33 Ko de styles le 23/12/2026.
  "/fr/preparer": { js: 560, css: 35, font: 64 },
  "/fr/refuges": { js: 560, css: 35, font: 64 },
  // La page de repli, préchargée par le service worker, sans préchargement du pied de page : mesurée à 235 Ko de JavaScript
  // le 25/12/2026, crédits des itinéraires compris.
  "/fr/hors-ligne": { js: 260, css: 35, font: 64 },
  // Le carnet d’observations, sans la carte (MapLibre n’arrive qu’au deuxième écran) ni préchargement du pied de page :
  // mesuré à 164 Ko de JavaScript le 27/12/2026.
  "/fr/observation": { js: 170, css: 30, font: 64 },
  // Le carnet ne charge ni carte ni feuille de relecture. Les styles comptent ceux de « Préparer », que Next précharge
  // pour le lien du pied de page : mesuré à 26 Ko le 27/12/2026.
  "/fr/sorties": { js: 300, css: 30, font: 64 },
  "/fr/sources": { js: 300, css: 24, font: 64 },
  "/fr/securite": { js: 300, css: 24, font: 64 },
};
/**
 * Sans service worker : une réponse qu'il relaie est annoncée avec `transferSize` à 0 et sa taille
 * décompressée, soit environ trois fois le poids servi. Selon qu'il prenait la main avant ou après un
 * chargement tardif, la même page changeait alors de poids (/fr a été mesuré à 552 puis 931 Ko).
 */
test.use({ serviceWorkers: "block" });
/** Seuil « bon » des Core Web Vitals. */
const CLS_MAX = 0.1;

async function weigh(page: Page) {
  return page.evaluate(() => {
    const total = { js: 0, css: 0, font: 0 };
    for (const entry of performance.getEntriesByType("resource") as PerformanceResourceTiming[]) {
      const url = new URL(entry.name);
      if (url.origin !== location.origin) continue;
      const kind = /\.js$/.test(url.pathname) ? "js" : /\.css$/.test(url.pathname) ? "css" : /\.(woff2?|ttf)$/.test(url.pathname) ? "font" : null;
      if (kind) total[kind] += entry.transferSize || entry.encodedBodySize;
    }
    return { js: Math.round(total.js / 1024), css: Math.round(total.css / 1024), font: Math.round(total.font / 1024) };
  });
}

for (const [path, budget] of Object.entries(BUDGET_KO)) {
  test(`budget de ${path} : poids servi et mise en page stable`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((list) => list.getEntries().forEach((e) => {
        const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) w.__cls += shift.value;
      })).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    const weight = await weigh(page);
    expect(weight.js, `JavaScript de ${path} (Ko compressés)`).toBeLessThanOrEqual(budget.js);
    expect(weight.css, `styles de ${path}`).toBeLessThanOrEqual(budget.css);
    expect(weight.font, `polices de ${path}`).toBeLessThanOrEqual(budget.font);
    expect(weight.js, "la mesure voit bien le JavaScript").toBeGreaterThan(50);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, `décalage de mise en page de ${path}`).toBeLessThan(CLS_MAX);
  });
}

/**
 * Next précharge d'office la route de chaque lien visible : sur l'accueil, le lien « Ouvrir la carte » est
 * à l'écran dès le départ, donc les ~190 Ko de JavaScript de la carte arrivaient en plus, à un moment qui
 * dépend de la machine. Le poids de l'accueil flottait donc autour du budget d'un chargement à l'autre.
 * Le préchargement se fait désormais à l'intention (survol, focus, toucher), pas au chargement.
 */
test("l'accueil ne précharge pas la carte avant une intention de l'ouvrir", async ({ page }) => {
  const prefetches: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/fr/carte" && request.headers()["next-router-prefetch"]) prefetches.push(url.pathname);
  });
  await page.goto("/fr", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  expect(prefetches, "aucun préchargement de la carte au chargement de l'accueil").toEqual([]);
  await page.getByRole("link", { name: /Ouvrir la carte/ }).hover();
  await expect.poll(() => prefetches.length, "la carte est préchargée au survol du lien").toBeGreaterThan(0);
});

/**
 * Next précharge les liens jusqu'à 200 px sous l'écran. Avant la lecture des sorties gardées (IndexedDB), le pied de
 * la page de repli est à 968 px du haut, puis à 1053 px une fois la liste affichée : à 800 px de haut, la limite est à
 * 1000 px. Selon que la lecture finissait avant ou après la première observation, /fr/carte et /fr/sources partaient
 * ou non, soit 236 ou 275 Ko. La fenêtre haute met tout le pied à l'écran : le résultat ne dépend plus de cette course.
 */
test("la page de repli ne précharge aucune page du pied, même affiché en entier", async ({ page }) => {
  const prefetches: string[] = [];
  page.on("request", (request) => {
    if (request.headers()["next-router-prefetch"]) prefetches.push(new URL(request.url()).pathname);
  });
  await page.setViewportSize({ width: 1280, height: 1600 });
  await page.goto("/fr/hors-ligne", { waitUntil: "load" });
  const sources = page.getByRole("navigation", { name: "À propos" }).getByRole("link", { name: "Sources et données" });
  await expect(sources).toBeInViewport();
  await page.waitForTimeout(2500);
  expect(prefetches, "aucun préchargement au chargement de la page de repli").toEqual([]);
  await sources.click();
  await expect(page, "le lien mène toujours à sa page").toHaveURL(/\/fr\/sources$/);
});
