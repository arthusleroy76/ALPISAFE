import { choose, expect, info, isUncovered, openMap, openSearch, readCenter, test, type Network, openExplorer, explorerShown, searchZone } from "./support";

const WHERE = "Où chercher ?";
const sent = (network: Network, host: string, path = "") => network.requests.filter((r) => r.url.startsWith(`https://${host}${path}`)).map((r) => new URL(r.url));

test("chercher un lieu : rien ne part pendant la frappe, puis un seul envoi au service choisi", async ({ page, network }) => {
  await openMap(page);
  await openExplorer(page);
  await info(page.getByRole("search")).click();
  await expect(page.getByText("le texte tapé est envoyé à l’IGN", { exact: false })).toBeVisible();
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.pressSequentially("col fictif", { delay: 30 });
  await page.waitForTimeout(600);
  expect(sent(network, "data.geopf.fr", "/geocodage")).toEqual([]);

  await field.press("Enter");
  const result = page.getByRole("button", { name: /Col Fictif/ });
  await expect(result).toContainText("Col · La Grave, Hautes-Alpes");
  await expect(page.getByRole("status").filter({ hasText: "Vérifie la commune" })).toContainText("2 lieux trouvés");
  await expect(page.getByText("© IGN, Géoplateforme", { exact: false })).toBeVisible();
  // La même recherche relancée ne repart pas sur le réseau.
  await page.getByRole("search").getByRole("button", { name: "Chercher", exact: true }).click();
  await expect(result).toBeVisible();
  expect(sent(network, "data.geopf.fr", "/geocodage").map((url) => url.searchParams.get("q"))).toEqual(["col fictif", "col fictif", "col fictif"]);
  expect(sent(network, "data.geopf.fr", "/geocodage").map((url) => url.searchParams.get("depcode"))).toEqual(["04,05,06,26,38,73,74,83,84", "09,11,31,64,65,66", "2A,2B"]);
  expect(sent(network, "photon.komoot.io")).toEqual([]);

  await result.click();
  await expect.poll(async () => {
    const { lat, lng, zoom } = await readCenter(page);
    return Math.abs(lat - 45.0641) < 0.002 && Math.abs(lng - 6.4079) < 0.002 && Math.round(zoom) === 14;
  }).toBe(true);
  const marker = page.getByRole("img", { name: "Repère : Col Fictif" });
  await expect(marker).toBeVisible();
  expect(await isUncovered(marker)).toBe(true);
  await expect(page.getByText("ni un itinéraire ni un accès vérifié", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Retirer le repère" }).click();
  await expect(marker).toBeHidden();
});

test("hors de France, OpenStreetMap prend la recherche, et c’est annoncé", async ({ page, network }) => {
  await openMap(page);
  await openExplorer(page);
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  await expect(page.getByRole("button", { name: /Col Fictif/ })).toBeVisible();

  await choose(page, WHERE, "Alpes, Pyrénées, Corse (OpenStreetMap)");
  // Les résultats d'un service ne restent pas sous le nom de l'autre : changer de source, résultats affichés, redemande au service choisi.
  await expect(page.getByRole("button", { name: /Col Fictif/ })).toBeHidden();
  await expect(page.getByText("Alpes, Pyrénées et Corse, Andorre comprise, données OpenStreetMap plus ou moins complètes.", { exact: false })).toBeVisible();
  await info(page.getByRole("search")).click();
  await expect(page.getByText("envoyé à Photon", { exact: false })).toBeVisible();
  await expect.poll(() => sent(network, "photon.komoot.io").map((url) => url.searchParams.get("q"))).toEqual(["col fictif", "col fictif", "col fictif"]);
  await field.fill("cabane fictive");
  await field.press("Enter");
  await expect(page.getByRole("button", { name: /Cabane Fictive/ })).toContainText("Refuge · Orsières, Entremont, Suisse");
  await expect(page.getByText("recherche Photon par komoot", { exact: false })).toBeVisible();
  expect(sent(network, "photon.komoot.io").map((url) => url.searchParams.get("bbox"))).toEqual(["4.8,43.4,16.8,48.4", "-1.9,42.2,3.3,43.5", "8.5,41.3,9.65,43.1", "4.8,43.4,16.8,48.4", "-1.9,42.2,3.3,43.5", "8.5,41.3,9.65,43.1"]);
  expect(sent(network, "data.geopf.fr", "/geocodage")).toHaveLength(3);
  expect(network.unexpected).toEqual([]);
});

test("saisie trop courte, rien trouvé, service saturé ou en panne : la recherche le dit", async ({ page, network }) => {
  await openMap(page);
  await openSearch(page, "Massifs");
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  const search = async (query: string) => {
    await field.fill(query);
    await field.press("Enter");
  };
  await search("ab");
  await expect(page.getByRole("alert").filter({ hasText: "au moins trois caractères" })).toBeVisible();
  expect(sent(network, "data.geopf.fr", "/geocodage")).toEqual([]);

  await search("rien ici");
  await expect(page.getByRole("status").filter({ hasText: "Rien trouvé pour « rien ici » en France" })).toBeVisible();

  network.down.add("search");
  await search("col fictif");
  await expect(page.getByRole("alert").filter({ hasText: "n’a pas répondu" })).toBeVisible();
  // Les massifs restent à portée.
  await expect(page.getByRole("button", { name: /Écrins/ })).toBeVisible();
  network.down.delete("search");
  network.down.add("search-busy");
  await search("col fictif");
  await expect(page.getByRole("alert").filter({ hasText: "trop de demandes" })).toBeVisible();
  network.down.delete("search-busy");
  await search("col fictif");
  await expect(page.getByRole("button", { name: /Col Fictif/ })).toBeVisible();

  const partial = page.getByRole("alert").filter({ hasText: "côté Pyrénées n’a pas répondu" });
  network.down.add("search-pyrenees");
  await search("refuge fictif");
  await expect(page.getByRole("button", { name: /Refuge Fictif/ })).toBeVisible();
  await expect(partial).toBeVisible();
  // Une réponse partielle n'est pas gardée : relancer redemande le massif manquant.
  network.down.delete("search-pyrenees");
  await search("refuge fictif");
  await expect(partial).toBeHidden();
  await expect(page.getByRole("button", { name: /Refuge Fictif/ })).toBeVisible();
});

test("sur ordinateur, la recherche de lieux est un bloc comme les refuges, les massifs et les couches", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fr/carte/outils?onglet=explorer");
  await explorerShown(page);
  const blocks = await page.evaluate(() =>
    [...document.querySelectorAll(".panel-content .stack > :is(section:not(.plain), form.search)")].filter((el) => el.getClientRects().length > 0).map((el) => {
      const style = getComputedStyle(el);
      const title = el.querySelector("h2")!;
      return { name: title.textContent, border: style.borderTopWidth, radius: style.borderTopLeftRadius, left: Math.round(el.getBoundingClientRect().left), label: getComputedStyle(title).textTransform };
    }),
  );
  expect(blocks.map((b) => b.name)).toContain("Chercher un lieu");
  expect(new Set(blocks.map((b) => b.border))).toEqual(new Set(["1px"]));
  expect(new Set(blocks.map((b) => b.radius))).toEqual(new Set(["0px"]));
  expect(new Set(blocks.map((b) => b.left)).size).toBe(1);
  expect(new Set(blocks.map((b) => b.label))).toEqual(new Set(["none"]));
});

const LAUTARET = "Refuge Adèle Planchard : depuis le Col du Lautaret";

test("la recherche de lieux trouve aussi des itinéraires camptocamp, qui ouvrent la même fiche qu'« autour du centre »", async ({ page, network }) => {
  await openMap(page);
  await openExplorer(page);
  await info(page.getByRole("search")).click();
  await expect(page.getByText("et à camptocamp par le serveur d’AlpiSafe pour ses itinéraires", { exact: false })).toBeVisible();

  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("lautaret");
  await field.press("Enter");
  const result = page.getByRole("search").getByRole("button", { name: LAUTARET });
  await expect(result).toBeVisible();
  await expect(page.getByText("© contributeurs de camptocamp.org (CC BY-SA)", { exact: false })).toBeVisible();
  expect(sent(network, "api.camptocamp.org")).toEqual([]);
  const relayed = network.requests.filter((r) => new URL(r.url).pathname === "/api/itineraires/c2c" && new URL(r.url).searchParams.get("q") === "lautaret");
  expect(relayed).toHaveLength(1);

  const before = await readCenter(page);
  await result.click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  const card = page.getByRole("region", { name: "Itinéraires en ligne" }).getByRole("article");
  await expect(card.getByRole("heading", { name: LAUTARET })).toBeVisible();
  await expect.poll(async () => (await readCenter(page)).zoom).toBeGreaterThan(before.zoom + 1.5);

  // Aucune recherche « autour du centre » n'a eu lieu : la page n'en annonce pas le résultat.
  await expect(page.getByRole("region", { name: "Itinéraires en ligne" })).not.toContainText("carré de 10 km");
  // Retour aux résultats du nom : la requête et la ligne restent, sans liste « autour du centre ».
  await card.getByRole("button", { name: "Revenir aux résultats" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Itinéraires trouvés" })).toHaveCount(0);
  await searchZone(page);
  await expect(page.getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button", { name: LAUTARET })).toBeVisible();
});

test("une panne ou une saturation de camptocamp n'empêche pas de trouver des lieux, et inversement", async ({ page, network }) => {
  await openMap(page);
  await openExplorer(page);
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });

  network.down.add("c2c");
  await field.fill("col fictif");
  await field.press("Enter");
  await expect(page.getByRole("search").getByRole("button", { name: /Col Fictif/ })).toBeVisible();
  await expect(page.getByText("camptocamp n’a pas répondu", { exact: false })).toBeVisible();
  network.down.delete("c2c");

  network.down.add("search");
  await field.fill("lautaret");
  await field.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "n’a pas répondu" })).toBeVisible();
  await expect(page.getByRole("search").getByRole("button", { name: LAUTARET })).toBeVisible();
});
