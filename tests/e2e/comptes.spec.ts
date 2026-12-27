import { expect, test } from "./support";

/**
 * Serveur de parcours par défaut (projet « ordinateur », voir playwright.config.ts) : les comptes sont
 * éteints, comme en ligne aujourd'hui. Les parcours avec les comptes allumés sont dans
 * `comptes-sans-camptocamp.spec.ts`, sur le second serveur (variables figées au build).
 */
test("comptes éteints : /fr/compte répond 404, aucun lien « Compte » dans l'en-tête", async ({ page, request }) => {
  expect((await request.get("/fr/compte")).status()).toBe(404);
  await page.goto("/fr/sources");
  await expect(page.getByRole("navigation", { name: "Informations" }).getByRole("link")).toHaveText(["Sources", "Sécurité"]);
  await expect(page.getByRole("link", { name: "Compte" })).toHaveCount(0);
});

test("comptes éteints : la page de retour des e-mails répond aussi 404", async ({ request }) => {
  expect((await request.get("/fr/compte/retour?code=xxx")).status()).toBe(404);
  expect((await request.get("/fr/compte/nouveau-mot-de-passe")).status()).toBe(404);
});

test("comptes éteints : aucune requête ne part vers Supabase, même en visitant /fr/compte", async ({ page }) => {
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  await page.goto("/fr");
  await page.goto("/fr/compte");
  expect(urls.some((url) => url.includes("supabase") || url.includes("54321"))).toBe(false);
});

test("réseau gardiens éteint : l'espace gardien répond 404", async ({ request }) => {
  expect((await request.get("/fr/refuges/gardien")).status()).toBe(404);
});
