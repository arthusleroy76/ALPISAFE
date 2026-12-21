import { expect, openFold, openMap, test } from "./support";

/**
 * Serveur de parcours par défaut : les comptes sont éteints, comme en ligne aujourd'hui. Les parcours avec les
 * comptes allumés sont dans `partage-sans-camptocamp.spec.ts`, sur le second serveur.
 */
test("comptes éteints : aucun bouton de partage, aucune requête vers Supabase", async ({ page, network }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Partager ma trace en direct" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Partage en direct" })).toHaveCount(0);
  expect(network.requests.some((r) => r.url.includes("rest/v1") || r.url.includes("supabase") || r.url.includes("54321"))).toBe(false);
});

test("comptes éteints : la page des proches dit que le partage n'est pas disponible, sans carte ni appel", async ({ page, network }) => {
  const response = await page.goto(`/fr/suivi#${"X".repeat(43)}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByText("Le partage en direct n’est pas disponible ici pour l’instant.")).toBeVisible();
  await expect(page.getByText("Ce n’est ni un SOS, ni une détection d’accident", { exact: false })).toBeVisible();
  expect(network.requests.some((r) => r.url.includes("rest/v1") || r.url.includes("54321"))).toBe(false);
});

test("la page des proches n'est ni indexée, ni gardée en cache, ni envoyée en référent", async ({ request, page }) => {
  const headers = (await request.get("/fr/suivi")).headers();
  expect(headers["cache-control"]).toContain("no-store");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  await page.goto("/fr/suivi");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("suivi");
});
