import { expect, goToStep, importTrack, openFold, openMap, test } from "./support";

type Page = import("@playwright/test").Page;

const comparison = (page: Page) => page.getByRole("region", { name: "Comparaison avec le relief" });
const choice = (page: Page, name: string) => comparison(page).getByRole("group", { name: "Altitudes utilisées par la sortie" }).getByRole("radio", { name });
/** Le bouton est rangé dans « Raideur et altitudes », qui reste ouvert ensuite. */
async function compare(page: Page) {
  await openFold(page, "Raideur et altitudes");
  await page.getByRole("button", { name: "Comparer avec le relief" }).click();
}

async function download(page: Page, button: string) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Les tuiles de relief lues par la page, comme le fait la comparaison. La carte lit les siennes dans un worker :
 * elle en demande au même zoom pendant le cadrage de la trace, plus ou moins tôt selon la vitesse de la machine.
 * À appeler avant d'ouvrir la page.
 */
async function watchPageReliefReads(page: Page) {
  await page.addInitScript(() => {
    const reads: string[] = [];
    const original = window.fetch;
    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url.includes("tiles.mapterhorn.com")) reads.push(new URL(url).pathname);
      return original(input, init);
    };
    Object.assign(window, { reliefReads: reads });
  });
  return () => page.evaluate(() => (window as unknown as { reliefReads: string[] }).reliefReads);
}

// Le relief des parcours vaut 1500 m partout : aucun dénivelé, et 500 m d'écart au départ de la trace fictive.
test("comparer un tracé avec le relief, choisir ses altitudes et y revenir", async ({ page }) => {
  const reliefReads = await watchPageReliefReads(page);
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-ascent")).toContainText("600 m");
  await openFold(page, "Raideur et altitudes");
  expect(await reliefReads()).toEqual([]);

  await compare(page);
  const panel = comparison(page);
  await expect(panel).toContainText(/Dénivelé positif : 600\sm dans ton fichier, 0\sm relu sur le relief\. Écart :\s−\s600\sm\s\(−\s100\s%\)\./);
  // Les deux tuiles sous la trace, une seule fois chacune : une lecture avant le clic s'y ajouterait.
  expect((await reliefReads()).sort()).toEqual(["/12/2116/1472.webp", "/12/2116/1473.webp"]);
  await expect(panel).toContainText(/Dénivelé négatif : 250\sm dans ton fichier, 0\sm relu/);
  await expect(panel).toContainText(/Plus grand écart d’altitude : 500\sm, au kilomètre 0,0\./);
  await expect(panel).toContainText(/Plus long intervalle sans point : 1\s001?\sm|Plus long intervalle sans point : 1,0\skm/);
  await expect(panel).toContainText("Aucune règle publiée ne dit à partir de quel écart un tracé est faux.");
  await expect(panel).toContainText("Deux chiffres proches ne disent pas que la trace suit le bon itinéraire.");
  await expect(panel).toContainText("Le choix part avec la sortie quand tu l’enregistres.");
  await expect(panel).not.toContainText("l’étape Repli");

  await choice(page, "Altitudes du relief").check();
  await expect(page.getByTestId("stat-ascent")).toContainText("+ 0 m");
  await expect(page.getByTestId("stat-high")).toContainText("1 500 m");
  await expect(page.getByTestId("stat-high")).toBeVisible();
  await expect(page.getByText("altitudes du relief", { exact: true })).toBeVisible();
  // La comparaison reste ouverte et compare toujours le fichier d'origine.
  await expect(panel).toContainText(/Dénivelé positif : 600\sm dans ton fichier/);

  await choice(page, "Altitudes du fichier").check();
  await expect(page.getByTestId("stat-ascent")).toContainText("600 m");
  await expect(page.getByText("altitudes du fichier", { exact: true })).toBeVisible();
});

test("le choix part avec la sortie enregistrée et dans l'export GPX", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await compare(page);
  await choice(page, "Altitudes du relief").check();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  const gpx = await download(page, "Télécharger le GPX");
  expect(gpx).toContain("<ele>1500</ele>");
  expect(gpx).not.toContain("<ele>1000</ele>");
  expect(await download(page, "Télécharger la fiche")).toContain("Altitudes lues sur le modèle de relief");

  await openMap(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir Fixture fictive/ }).click();
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByTestId("stat-ascent")).toContainText("+ 0 m");
  await compare(page);
  await choice(page, "Altitudes du fichier").check();
  await expect(page.getByTestId("stat-ascent")).toContainText("600 m");
});

test("relief injoignable : aucun chiffre de relief, les altitudes du fichier restent", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  network.down.add("terrain");
  await compare(page);
  await expect(comparison(page).getByRole("alert")).toContainText("rien n’est comparé");
  await expect(comparison(page)).not.toContainText("relu sur le relief");
  await expect(comparison(page)).toContainText("Plus long intervalle sans point");
  await expect(comparison(page).getByRole("radio")).toHaveCount(0);
  await expect(page.getByTestId("stat-ascent")).toContainText("600 m");

  network.down.delete("terrain");
  await comparison(page).getByRole("button", { name: "Réessayer" }).click();
  await expect(comparison(page)).toContainText("relu sur le relief");
});

test("un fichier sans altitude le dit, sans écart inventé", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "sans-altitude-fictif.gpx");
  await compare(page);
  await expect(comparison(page)).toContainText("Ta trace n’a pas d’altitude : rien à comparer.");
  await expect(comparison(page)).not.toContainText("Écart :");
  await choice(page, "Altitudes du relief").check();
  await expect(page.getByTestId("stat-high")).toContainText("1 500 m");
  await choice(page, "Altitudes du fichier").check();
  await expect(page.getByTestId("stat-high")).toContainText("Inconnu");
});

test("sur un fichier sans altitude, le clavier reste sur le choix", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "sans-altitude-fictif.gpx");
  await compare(page);
  await choice(page, "Altitudes du relief").focus();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("stat-high")).toContainText("1 500 m");
  await expect(choice(page, "Altitudes du relief")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("stat-high")).toContainText("Inconnu");
  await expect(choice(page, "Altitudes du fichier")).toBeFocused();
});

test("une trace en plusieurs segments dit que les coupures ne sont pas comptées", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await compare(page);
  await expect(comparison(page)).toContainText("Les coupures entre segments ne sont pas comptées.");
});
