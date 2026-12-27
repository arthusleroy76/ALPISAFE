import { expect, test } from "./support";

test("la liste des massifs mène à une page par massif", async ({ page }) => {
  await page.goto("/fr/massifs");
  const links = page.getByRole("main").getByRole("list", { name: "Massifs" }).getByRole("link");
  await expect(links).toHaveCount(11);
  await links.filter({ hasText: "Écrins" }).click();
  await expect(page).toHaveURL(/\/fr\/massifs\/ecrins$/);
  await expect(page.getByRole("heading", { level: 1, name: "Écrins" })).toBeVisible();
});

test("une page de massif dit ce qu'AlpiSafe montre là et renvoie aux bulletins officiels", async ({ page }) => {
  await page.goto("/fr/massifs/mont-blanc");
  const main = page.getByRole("main");
  await expect(main).toContainText("France, Italie, Suisse");
  // Un point de vue, pas une limite : la page le dit.
  await expect(main).toContainText("ne délimite pas le massif");
  await expect(main).toContainText("Plan IGN");
  // La carte réduite n'a ni couches ni 3D : la page ne les promet pas, et renvoie la météo à ses pages.
  for (const absent of ["Relief 3D", "Carte des pentes", "refuges et itinéraires", "profil de ta trace"]) await expect(main).not.toContainText(absent);
  await expect(page.getByRole("article").getByRole("link", { name: "Météo", exact: true })).toHaveAttribute("href", "/fr/meteo");
  await expect(page.getByRole("article").getByRole("link", { name: "Avalanche", exact: true })).toHaveAttribute("href", "/fr/meteo/avalanche");
  await expect(main.getByRole("link", { name: /Météo-France/ })).toHaveAttribute("href", "https://meteofrance.com/meteo-montagne");
  await expect(main.getByRole("link", { name: /SLF/ })).toHaveAttribute("href", /slf\.ch/);
  await expect(main.getByRole("link", { name: /services officiels/ })).toHaveAttribute("href", "https://www.avalanches.org/about/#members");
  for (const word of ["sûr", "recommandé", "praticable"]) expect((await main.innerText()).toLowerCase()).not.toContain(word);
  // Mince pour l'instant : hors index et hors sitemap, même quand le site s'ouvrira.
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
});

test("un massif italien renvoie à la page Avalanche d'AlpiSafe et à la liste officielle", async ({ page }) => {
  await page.goto("/fr/massifs/dolomites");
  const main = page.getByRole("main");
  await expect(main).toContainText("les bulletins des Alpes italiennes se lisent aussi sur la page Avalanche d’AlpiSafe");
  await expect(main.getByRole("link", { name: /services officiels.*Italie/ })).toHaveAttribute("href", "https://www.avalanches.org/about/#members");
});

test("en Autriche, aucun bulletin n'est annoncé dans AlpiSafe", async ({ page }) => {
  await page.goto("/fr/massifs/hohe-tauern");
  const main = page.getByRole("main");
  await expect(main).toContainText("le Plan IGN ne couvre que la France");
  await expect(main).not.toContainText("Carte des pentes");
  await expect(main).not.toContainText("sur la page Avalanche d’AlpiSafe");
  await expect(main.getByRole("link", { name: /services officiels/ })).toBeVisible();
});

test("« Ouvrir la carte » pose la carte sur le massif", async ({ page }) => {
  await page.goto("/fr/massifs/ecrins");
  await page.getByRole("link", { name: "Ouvrir la carte sur ce massif" }).click();
  await expect(page).toHaveURL(/\/fr\/carte\?massif=ecrins$/);
  const map = page.locator(".carte-simple");
  await expect(map).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(map).toHaveAttribute("data-center", /^44\.92\d*, 6\.3[23]/, { timeout: 15_000 });
});

test("un massif inconnu est une page introuvable", async ({ page }) => {
  const response = await page.goto("/fr/massifs/inconnu");
  expect(response?.status()).toBe(404);
});
