import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./support";

const PAGES = [
  { path: "/fr", title: "AlpiSafe : carte des Alpes et préparation de sortie", heading: "Lis la montagne avant d’y aller." },
  { path: "/fr/carte", title: "Carte des Alpes : chercher un lieu · AlpiSafe", heading: "Carte des Alpes" },
  { path: "/fr/carte/outils", title: "Outils de la carte : GPX, calques, 2D et 3D · AlpiSafe", heading: "Outils de la carte" },
  { path: "/fr/meteo", title: "Météo en montagne : prévision d’un lieu · AlpiSafe", heading: "Météo en montagne" },
  { path: "/fr/meteo/avalanche", title: "Bulletins d’avalanche officiels d’un lieu · AlpiSafe", heading: "Bulletins d’avalanche" },
  { path: "/fr/meteo/retours", title: "Retours de sorties en montagne : où les lire · AlpiSafe", heading: "Retours de sorties" },
  { path: "/fr/meteo/webcams", title: "Webcams de montagne autour d’un lieu · AlpiSafe", heading: "Webcams de montagne" },
  { path: "/fr/meteo/cartes", title: "Radar de pluie et cartes météo en montagne · AlpiSafe", heading: "Cartes météo" },
  { path: "/fr/sources", title: "Sources et données de la carte · AlpiSafe", heading: "Sources et données" },
  { path: "/fr/securite", title: "Sécurité, limites et confidentialité · AlpiSafe", heading: "Sécurité et limites" },
  { path: "/fr/comment-c-est-fait", title: "Comment c’est fait · AlpiSafe", heading: "Comment c’est fait" },
  { path: "/fr/refuges", title: "Refuges et abris des Alpes et des Pyrénées · AlpiSafe", heading: "Refuges & Abris" },
  { path: "/fr/marketplace", title: "Marketplace montagne : pas encore ouverte · AlpiSafe", heading: "Marketplace : pas encore ouverte" },
  { path: "/fr/massifs", title: "Massifs des Alpes : carte et bulletins officiels · AlpiSafe", heading: "Massifs des Alpes" },
  { path: "/fr/massifs/mont-blanc", title: "Mont-Blanc : carte et bulletins d’avalanche officiels · AlpiSafe", heading: "Mont-Blanc" },
  { path: "/fr/climat/glaciers-suisses", title: "Recul des glaciers suisses, mesuré par GLAMOS · AlpiSafe", heading: "Recul des glaciers suisses" },
  { path: "/fr/outils", title: "Outils pour préparer une sortie en montagne · AlpiSafe", heading: "Outils pour préparer une sortie en montagne" },
  { path: "/fr/outils/gpx", title: "Lire une trace GPX en montagne · AlpiSafe", heading: "Lire une trace GPX en montagne" },
  { path: "/fr/outils/meteo-montagne", title: "Préparer la météo d’une sortie en montagne · AlpiSafe", heading: "Préparer la météo d’une sortie en montagne" },
  { path: "/fr/outils/refuges", title: "Trouver un refuge pour une sortie en montagne · AlpiSafe", heading: "Trouver un refuge pour une sortie en montagne" },
  { path: "/fr/outils/sites-de-montagne", title: "Sites utiles pour préparer une sortie en montagne · AlpiSafe", heading: "Sites de montagne pour préparer une sortie" },
  { path: "/fr/outils/sac-et-checklist", title: "Préparer son sac et sa checklist de montagne · AlpiSafe", heading: "Préparer son sac et sa checklist de montagne" },
];

test("l'accueil propose quatre portes, sans faux bouton pour le matériel", async ({ page }) => {
  await page.goto("/fr");
  for (const name of ["Explorer les Alpes", "Préparer une sortie", "Météo et avalanche", "Matériel"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  const market = page.locator(".porte", { hasText: "Matériel" });
  await expect(market).toContainText("Pas encore ouvert");
  await expect(market.getByRole("link")).toHaveCount(0);
  await expect(market.getByRole("button")).toHaveCount(0);
  await page.getByRole("link", { name: "Ouvrir la carte" }).click();
  await expect(page).toHaveURL(/\/fr\/carte$/);
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  for (const { path, heading } of PAGES) {
    test(`${path} reste lisible`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link")).toHaveCount(5);
      await expect(page.getByRole("navigation", { name: "Informations" }).getByRole("link")).toHaveCount(2);
    });
  }
});

test.describe("titres, URL canoniques et données structurées", () => {
  for (const { path, title } of PAGES) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `http://localhost:3000${path}`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
      // Indexation fermée tant qu'elle n'est pas explicitement autorisée.
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) expect(JSON.parse(block)["@context"]).toBe("https://schema.org");
      await expect(page.locator("h1")).toHaveCount(1);
    });
  }
});

test("chaque page a sa propre description", async ({ request }) => {
  const descriptions = new Set<string>();
  for (const { path } of PAGES) {
    const html = await (await request.get(path)).text();
    descriptions.add(html.match(/<meta name="description" content="([^"]*)"/)![1]);
  }
  expect(descriptions.size).toBe(PAGES.length);
});

test("redirection de la racine, page introuvable, robots, sitemap et en-têtes", async ({ request }) => {
  const root = await request.get("/", { maxRedirects: 0 });
  expect(root.status()).toBe(308);
  expect(root.headers().location).toBe("/fr");
  expect((await request.get("/fr/page-inexistante")).status()).toBe(404);
  expect((await request.get("/de/carte")).status()).toBe(404);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<url>");
  const headers = (await request.get("/fr/carte")).headers();
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  // Ouverte à ce site seulement, depuis le suivi GPS local (onglet Trace) : jamais à un cadre étranger.
  expect(headers["permissions-policy"]).toContain("geolocation=(self)");
  expect(headers["permissions-policy"]).toContain("camera=()");
});

test("tous les liens internes répondent", async ({ page, request }) => {
  // Une seule visite enchaîne toutes les pages, carte comprise : une machine chargée dépasse le délai commun.
  test.setTimeout(120_000);
  const links = new Set<string>();
  for (const { path } of PAGES) {
    await page.goto(path);
    for (const href of await page.locator('a[href^="/"]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")!))) links.add(href);
  }
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    for (const { path } of PAGES) {
      test(path, async ({ page }) => {
        await page.goto(path);
        if (path === "/fr/carte/outils") await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
        if (path === "/fr/carte") await expect(page.locator(".carte-simple")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
        if (path === "/fr/refuges") await expect(page.locator(".catalogue")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
        // Les apparitions (fondu, glissement) se terminent avant l'analyse : un contraste mesuré en plein mouvement
        // a fait échouer ce parcours une fois sur l'accueil. Les animations sans fin (relief 3D) ne sont pas attendues.
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      });
    }
  });
}

test("comment c’est fait : lien du pied, liens voisins, courriel prérempli et 375 px", async ({ page }) => {
  for (const from of ["/fr/sources", "/fr/securite"]) {
    await page.goto(from);
    await expect(page.getByRole("article").getByRole("link", { name: /Comment c’est fait/ })).toHaveAttribute("href", "/fr/comment-c-est-fait");
  }
  await page.setViewportSize({ width: 375, height: 800 });
  await page.getByRole("navigation", { name: "À propos" }).getByRole("link", { name: "Comment c’est fait" }).click();
  await expect(page).toHaveURL(/\/fr\/comment-c-est-fait$/);
  await expect(page.getByText("AlpiSafe est créé par un particulier, avec des outils d’IA.")).toBeVisible();
  const href = await page.getByRole("link", { name: "Écrire pour signaler une erreur" }).getAttribute("href");
  const mail = new URL(href!);
  expect(mail.protocol).toBe("mailto:");
  expect(mail.pathname).toBe("arthusleroy76@gmail.com");
  expect(mail.searchParams.get("subject")).toBe("AlpiSafe : une erreur à signaler");
  for (const line of ["Page concernée", "Ce qui est faux", "Ce que dit la source", "Date à laquelle tu l’as vu"]) expect(mail.searchParams.get("body")).toContain(line);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
