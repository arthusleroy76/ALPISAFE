import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./support";

const PAGES = [
  { path: "/fr", title: "AlpiSafe : carte des Alpes 3D et trace GPX", heading: "Lis la montagne avant d’y aller." },
  { path: "/fr/carte", title: "Carte des Alpes 2D et 3D avec import GPX · AlpiSafe", heading: "Carte des Alpes en 2D et 3D" },
  { path: "/fr/sources", title: "Sources et données de la carte · AlpiSafe", heading: "Sources et données" },
  { path: "/fr/securite", title: "Sécurité, limites et confidentialité · AlpiSafe", heading: "Sécurité et limites" },
  { path: "/fr/marketplace", title: "Marketplace montagne : pas encore ouverte · AlpiSafe", heading: "Marketplace : pas encore ouverte" },
];

test("l'accueil propose trois entrées sans faux bouton", async ({ page }) => {
  await page.goto("/fr");
  for (const name of ["Explorer les Alpes", "Préparer une sortie", "Acheter ou vendre du matériel"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  const market = page.locator(".entry", { hasText: "Acheter ou vendre du matériel" });
  await expect(market).toContainText("En préparation");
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
      await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link")).toHaveCount(4);
      await expect(page.getByRole("navigation", { name: "Informations" }).getByRole("link")).toHaveCount(2);
    });
  }
});

test("titres, descriptions, URL canoniques et données structurées", async ({ page }) => {
  const descriptions = new Set<string>();
  for (const { path, title } of PAGES) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `http://localhost:3000${path}`);
    descriptions.add((await page.locator('meta[name="description"]').getAttribute("content"))!);
    // Indexation fermée tant qu'elle n'est pas explicitement autorisée.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks.length).toBeGreaterThan(0);
    for (const block of blocks) expect(JSON.parse(block)["@context"]).toBe("https://schema.org");
    await expect(page.locator("h1")).toHaveCount(1);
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
  expect(headers["permissions-policy"]).toContain("geolocation=()");
});

test("tous les liens internes répondent", async ({ page, request }) => {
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
        if (path === "/fr/carte") await expect(page.locator(".explorer")).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      });
    }
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`pages de texte, thème ${colorScheme === "light" ? "clair" : "sombre"}`, () => {
    test.use({ colorScheme });
    test("fond sombre et cartes claires, quel que soit le thème, et la sauge ne remplit aucun bouton", async ({ page }) => {
      for (const path of ["/fr/sources", "/fr/securite", "/fr/marketplace"]) {
        await page.goto(path);
        const luminance = (rgb: string) => {
          const [r, g, b] = (rgb.match(/\d+/g) ?? ["0", "0", "0"]).map(Number);
          return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        };
        const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const card = await page.locator(".paper").first().evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(luminance(body), `${path} fond`).toBeLessThan(0.15);
        expect(luminance(card), `${path} carte`).toBeGreaterThan(0.8);
        await expect(page.locator(".page .button-primary")).toHaveCount(0);
      }
    });
  });
}
