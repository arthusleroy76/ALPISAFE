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
  // Styles relevés à 31 Ko le 30/12/2026 : cadre commun des cartes et menu « Options de carte ».
  "/fr/carte": { js: 530, css: 31, font: 64 },
  // L’ancienne carte complète, sous sa nouvelle adresse : même plafond qu’avant.
  "/fr/carte/outils": { js: 600, css: 36, font: 64 },
  // La carte est l’écran de la première page du parcours : mesuré à 544 Ko de JavaScript et 33 Ko de styles le 23/12/2026.
  // Styles relevés à 37 Ko le 30/12/2026, pour les mêmes commandes de carte.
  "/fr/preparer": { js: 560, css: 37, font: 64 },
  "/fr/refuges": { js: 560, css: 35, font: 64 },
  // La page de repli, préchargée par le service worker : mesurée à 235 Ko de JavaScript le 25/12/2026, crédits des itinéraires compris.
  "/fr/hors-ligne": { js: 260, css: 35, font: 64 },
  // Le carnet d’observations, sans la carte (MapLibre n’arrive qu’au deuxième écran) ni préchargement du pied de page :
  // mesuré à 164 Ko de JavaScript le 27/12/2026.
  "/fr/observation": { js: 170, css: 30, font: 64 },
  // Le carnet ne charge ni carte ni feuille de relecture. Les styles comptent ceux de « Préparer », que Next précharge
  // pour le lien du pied de page : mesuré à 26 Ko le 27/12/2026.
  // 305 Ko de JavaScript le 30/12/2026 (299 avant) : le menu précharge « Refuges », dont la carte a ses commandes.
  "/fr/sorties": { js: 305, css: 30, font: 64 },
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
 * Next précharge d'office la route de chaque lien visible : sur l'accueil, le lien « Explorer la carte » est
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
  await page.getByRole("link", { name: /Explorer la carte/ }).hover();
  await expect.poll(() => prefetches.length, "la carte est préchargée au survol du lien").toBeGreaterThan(0);
});

/**
 * La page de repli est courte tant que les sorties de l'appareil ne sont pas lues : son pied de page passe alors
 * à l'écran, et un préchargement ajoutait ou non ~28 Ko selon la machine. La grande fenêtre le montre à coup sûr.
 */
test("la page hors ligne ne précharge aucune page du pied", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 3000 });
  const prefetches: string[] = [];
  page.on("request", (request) => {
    if (request.headers()["next-router-prefetch"]) prefetches.push(new URL(request.url()).pathname);
  });
  await page.goto("/fr/hors-ligne", { waitUntil: "load" });
  await page.locator("footer.site-footer").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  expect(prefetches).toEqual([]);
  const weight = await weigh(page);
  expect(weight.js, "JavaScript de /fr/hors-ligne, pied à l'écran (Ko compressés)").toBeLessThanOrEqual(BUDGET_KO["/fr/hors-ligne"].js);
  await page.getByRole("navigation", { name: "À propos" }).getByRole("link", { name: "Sources et données" }).click();
  await expect(page, "le lien mène toujours à sa page").toHaveURL(/\/fr\/sources$/);
});
