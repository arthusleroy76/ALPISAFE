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
  "/fr": { js: 540, css: 24, font: 64 },
  "/fr/carte": { js: 640, css: 36, font: 64 },
  "/fr/sources": { js: 300, css: 24, font: 64 },
  "/fr/securite": { js: 300, css: 24, font: 64 },
};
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
