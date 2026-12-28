import AxeBuilder from "@axe-core/playwright";
import { expect, explorer, fixture, goToStep, importTrack, openMap, settled, shift, test } from "./support";

const openOuting = async (page: import("@playwright/test").Page, file = "montee-fictive.gpx", step = "Itinéraire") => {
  await openMap(page);
  await importTrack(page, file);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, step);
};

test("sans trace, l'onglet Sortie explique quoi faire", async ({ page }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByText("Importe d’abord une trace", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Aller à l’import" }).click();
  await expect(page.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
});

test("horaire estimé : durée, heure d'arrivée, pauses, vitesses et méthode affichée", async ({ page }) => {
  await openOuting(page);
  // Montée : 2 km (30 min) et 600 m (2 h), soit 2 h 15. Descente et replat : 2 km (30 min) et 250 m (30 min), soit 45 min.
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
  await expect(page.getByTestId("schedule-arrival")).toHaveCount(0);
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(page.getByTestId("schedule-arrival")).toContainText("10 h 00");
  await page.getByLabel("Pauses en tout (minutes)").fill("30");
  // Les pauses saisies sont à part : la marche ne bouge pas, l'arrivée si.
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
  await expect(page.getByTestId("schedule-parts")).toHaveText("Montée : 2 h 15. Descente : 45 min. Pauses saisies : 30 min.");
  await expect(page.getByTestId("schedule-arrival")).toContainText("10 h 30");
  await expect(page.getByText("Estimation, pas une promesse", { exact: false })).toBeVisible();

  await page.getByText("Méthode et vitesses").click();
  await expect(page.getByText("DIN 33466", { exact: false })).toBeVisible();
  await page.getByLabel("Montée (m/h)").fill("200");
  await expect(page.getByTestId("schedule-duration")).toHaveText("4 h");
  await page.getByLabel("Montée (m/h)").fill("5");
  await expect(page.getByText("Entre 50 et 1500", { exact: false })).toBeVisible();
  await expect(page.getByTestId("schedule-duration")).toHaveCount(0);
  await page.getByRole("button", { name: "Revenir à la règle de l’activité" }).click();
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
});

test("à ski, une fourchette, puis le coucher du soleil face à la durée la plus longue", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Objectif");
  const details = page.getByRole("region", { name: "Ta sortie" });
  await details.getByLabel("Activité").selectOption("ski");
  await details.getByLabel("Date de départ").fill("2030-12-28");
  await goToStep(page, "Itinéraire");
  await expect(page.getByTestId("schedule-duration")).toHaveText(/^entre .+ et .+$/);
  await expect(page.getByText("Descente comptée au tiers", { exact: false })).toBeVisible();
  // La trace d'essai monte puis redescend : rien à dire sur le retour.
  await expect(page.getByTestId("schedule-one-way")).toHaveCount(0);
  const sun = page.getByTestId("daylight");
  await expect(sun).toContainText(/Samedi 28 décembre, au point .+ : lever .+, coucher .+, fin du crépuscule civil/);
  await expect(sun).toContainText("horizon plat");
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(sun.locator(".notice")).toHaveCount(0);
  await page.getByLabel("Heure de départ").fill("16:00");
  await expect(sun.locator(".notice")).toContainText("La durée la plus longue arrive après la fin du crépuscule civil");
});

test("sans altitude, aucun horaire n'est inventé", async ({ page }) => {
  await openOuting(page, "sans-altitude-fictif.gpx");
  await expect(page.getByText("Pas d’horaire estimé : ce fichier n’a pas d’altitude", { exact: false })).toBeVisible();
  await expect(page.getByTestId("schedule-duration")).toHaveCount(0);
});

test("coupure dans la trace : l'horaire le dit", async ({ page }) => {
  await openOuting(page, "deux-segments-fictif.gpx");
  await expect(page.getByTestId("schedule-duration")).toBeVisible();
  await expect(page.getByText("La coupure de la trace n’est pas comptée", { exact: false })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité de l'onglet Sortie (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("rempli", async ({ page }) => {
      await openOuting(page);
      await page.getByLabel("Heure de départ").fill("07:00");
      await page.getByText("Méthode et vitesses").click();
      await goToStep(page, "Objectif");
      await page.getByLabel("Activité").selectOption("randonnee");
      await page.getByRole("combobox", { name: "Référentiel" }).selectOption("cas-rando");
      await page.getByLabel("Cotation de ta source").fill("PD");
      await page.getByText("Tous les degrés").click();
      await goToStep(page, "Itinéraire");
      await page.getByLabel("Comparer avec une variante").setInputFiles(fixture("ligne-fictive.gpx"));
      await expect(page.getByRole("table", { name: "Trace principale et variante" })).toBeVisible();
      await settled(page);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
    });
  });
}

const rows = (page: import("@playwright/test").Page) => page.getByRole("list", { name: "Points de passage" }).getByRole("listitem");

test("points de passage : repères du fichier, étapes et heures estimées", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toContainText("Départ");
  await expect(rows(page).nth(1)).toContainText("Col fictif");
  await expect(rows(page).nth(1)).toContainText(/km 2,0[\s\S]*1\s600\sm/);
  await expect(rows(page).nth(1)).toContainText("vers 9 h 15");
  await expect(rows(page).nth(2)).toContainText("vers 10 h 00");
  await expect(page.getByText("1 repère du fichier à plus de 200 m de la trace", { exact: false })).toBeVisible();
});

test("ajouter un point depuis un kilomètre ou le profil, le retrouver sur la trace, le retirer", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Nom du point").fill("Lac fictif");
  await page.getByLabel("Au kilomètre").fill("3");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await expect(rows(page)).toHaveCount(4);
  await expect(rows(page).nth(2)).toContainText("Lac fictif");
  await expect(rows(page).nth(2)).toContainText("vers 9 h 55");
  await expect(page.getByLabel("Nom du point")).toHaveValue("");

  await page.getByRole("button", { name: "Col fictif", exact: true }).click();
  await page.getByRole("tab", { name: "Sortie" }).click();
  await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s600\sm/);

  await page.getByRole("slider").focus();
  await page.keyboard.press("End");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByLabel("Au kilomètre")).toHaveValue("4,0");

  await page.getByRole("button", { name: "Retirer Lac fictif" }).click();
  await expect(rows(page)).toHaveCount(3);
});

test("un kilomètre hors de la trace est refusé, et une nouvelle trace repart de ses repères", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Au kilomètre").fill("40");
  await expect(page.getByText("Entre 0 et 4,0", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajouter ce point" })).toBeDisabled();
  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "deux-segments-fictif.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(rows(page).filter({ hasText: "Col fictif" })).toHaveCount(0);
  await expect(rows(page).filter({ hasText: "Repère fictif" })).toHaveCount(1);
});

const addVariant = (page: import("@playwright/test").Page, name: string) => page.getByLabel("Comparer avec une variante").setInputFiles(fixture(name));

test("variante : comparée côte à côte, refus expliqué, puis retirée", async ({ page, network }) => {
  await openOuting(page);
  await addVariant(page, "ligne-fictive.gpx");
  const table = page.getByRole("table", { name: "Trace principale et variante" });
  await expect(table.getByRole("row", { name: /Distance/ })).toContainText("4,0 km");
  await expect(table.getByRole("row", { name: /Distance/ })).toContainText("1,7 km");
  await expect(table.getByRole("row", { name: /Durée estimée/ })).toContainText("55 min");
  await expect(page.getByText("Fixture fictive en ligne droite")).toBeVisible();

  await addVariant(page, "invalide.gpx");
  await expect(page.getByRole("alert").filter({ hasText: "n'est pas un GPX lisible" })).toBeVisible();
  await expect(table).toBeVisible();

  await page.getByRole("button", { name: "Retirer la variante" }).click();
  await expect(table).toHaveCount(0);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("comparaison : critères visibles, ce qui manque, cotation de chaque trace, aucun classement", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Objectif");
  await page.getByLabel("Activité").selectOption("alpinisme");
  await goToStep(page, "Itinéraire");
  await addVariant(page, "sans-altitude-fictif.gpx");
  const section = page.getByRole("region", { name: "Variante" });
  const table = page.getByRole("table", { name: "Trace principale et variante" });
  for (const group of ["Difficulté publiée", "Terrain, d’après les fichiers", "Horaire et demi-tour"]) {
    await expect(table.getByRole("columnheader", { name: group })).toBeVisible();
  }
  const rating = table.getByRole("row", { name: /^Cotation publiée/ }).getByRole("cell");
  await expect(rating.first()).toContainText("Non coté");
  await expect(table.getByRole("row", { name: /^Montée/ }).getByRole("cell").nth(1)).toContainText("donnée indisponible");
  await expect(table).toContainText("La variante n’a pas d’altitude");
  await expect(table.getByRole("row", { name: /^Pente la plus forte/ })).toBeVisible();
  await expect(table).toContainText("Règle de marche seule");
  const unchecked = section.getByRole("group", { name: "Ce qu’AlpiSafe n’a vérifié pour aucune des deux" });
  await expect(unchecked.getByRole("listitem").filter({ hasText: "Fermetures officielles" })).toContainText("donnée indisponible");
  await expect(unchecked).toContainText("ne classe pas les deux traces");

  const main = page.getByRole("region", { name: "Cotation" });
  await goToStep(page, "Objectif");
  await main.getByRole("combobox", { name: "Référentiel" }).selectOption("cas-montagne");
  await main.getByLabel("Cotation de ta source").fill("AD");
  await main.getByLabel("D’où elle vient").fill("Topo fictif");
  await main.getByLabel("Année de la source").fill("2019");
  await expect(main.getByText("Information ancienne", { exact: false })).toBeVisible();
  await goToStep(page, "Itinéraire");
  await expect(rating.first()).toContainText("AD");
  await expect(rating.first()).toContainText("information ancienne");
  await expect(rating.first()).toContainText("3 sur 7");
  await expect(rating.nth(1).locator(".steps")).toHaveCount(0);

  await section.getByRole("combobox", { name: "Référentiel de la variante" }).selectOption("ffme-global");
  await section.getByLabel("Cotation de la variante", { exact: true }).fill("PD+");
  await expect(rating.nth(1)).toContainText("PD+");
  await expect(rating.nth(1)).toContainText("à vérifier");
  await expect(table).toContainText("Référentiels différents : ces deux degrés ne se comparent pas.");
  await section.getByLabel("Année de la source de la variante").fill("20");
  await expect(section.getByText("Une année à quatre chiffres", { exact: false })).toBeVisible();

  // La cotation suit sa trace.
  await page.getByRole("button", { name: "En faire le plan principal" }).click();
  await expect(section.getByLabel("Cotation de la variante", { exact: true })).toHaveValue("AD");
  await goToStep(page, "Objectif");
  await expect(main.getByLabel("Cotation de ta source")).toHaveValue("PD+");
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir / }).click();
  await goToStep(page, "Itinéraire");
  await expect(section.getByLabel("Cotation de la variante", { exact: true })).toHaveValue("AD");
  await expect(rating.nth(1)).toContainText("information ancienne");
  await expect(section).not.toContainText(/score|meilleur|recommandé|feu vert/i);
});

test("plan B : l'heure limite dépassée est signalée, sans jamais donner de feu vert", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Point de demi-tour").selectOption({ label: "Col fictif" });
  await page.getByLabel("Heure limite à ce point").fill("09:00");
  const verdict = page.getByTestId("turnaround");
  await expect(verdict).toContainText("Passage estimé vers 9 h 15");
  await expect(verdict).toContainText("atteint ou dépasse ta limite");
  await page.getByLabel("Heure limite à ce point").fill("10:00");
  await expect(verdict).toContainText("Passage estimé vers 9 h 15");
  await expect(verdict).not.toContainText("limite :");
  await expect(verdict).not.toContainText(/dépasse|à temps|dans les temps|OK/i);
  await page.getByLabel("Ton plan B").fill("Retour par le même chemin");
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByLabel("Ton plan B")).toHaveValue("Retour par le même chemin");
});

const saved = (page: import("@playwright/test").Page) => page.getByRole("list", { name: "Sorties enregistrées" }).getByRole("listitem");

test("cotation : « non coté » par défaut, puis la saisie et sa source", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Objectif");
  const shown = page.getByTestId("rating");
  await expect(shown).toContainText("Non coté");
  await expect(shown).toContainText("ne veut pas dire facile");
  await page.getByLabel("Activité").selectOption({ label: "Randonnée" });
  await page.getByLabel("Cotation de ta source").fill("T3");
  await page.getByLabel("D’où elle vient").fill("Topo fictif");
  await expect(shown).toContainText("T3 · Randonnée");
  await expect(shown).toContainText("d’après : Topo fictif");
  await expect(page.getByText("AlpiSafe ne vérifie pas les cotations", { exact: false })).toBeVisible();
});

test("cotation : le référentiel de l'activité, sa date, ses limites et le degré expliqué", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Objectif");
  const section = page.getByRole("region", { name: "Cotation" });
  const shown = page.getByTestId("rating");
  await expect(section.getByText("Choisis l’activité pour voir ses échelles", { exact: false })).toBeVisible();
  await expect(section.getByRole("combobox", { name: "Référentiel" })).toHaveCount(0);

  await page.getByLabel("Activité").selectOption("randonnee");
  await section.getByRole("combobox", { name: "Référentiel" }).selectOption({ label: "CAS, randonnée (T1 à T6)" });
  const scale = section.getByRole("group", { name: "Le référentiel" });
  await expect(scale).toContainText("Club Alpin Suisse (CAS), édition du 8 août 2023. Consulté le 30 novembre 2026.");
  await expect(scale).toContainText("sans neige");
  await expect(scale.getByRole("link", { name: "Lire l’échelle publiée" })).toHaveAttribute("href", /^https:\/\/www\.sac-cas\.ch\//);
  await expect(shown).toContainText("Non coté");

  await section.getByLabel("Cotation de ta source").fill("t4-");
  await expect(shown).toContainText("T4- · Randonnée");
  await expect(shown).toContainText("souvent sans chemin");
  // Code couleur : des crans, et la place écrite en toutes lettres.
  await expect(shown).toContainText("4 sur 6");
  await expect(shown.locator(".steps i")).toHaveCount(6);
  await expect(shown.locator(".steps i[data-on]")).toHaveCount(4);
  await section.getByLabel("Cotation de ta source").fill("PD");
  await expect(section.getByRole("status")).toContainText("À vérifier");
  await expect(shown).not.toContainText("souvent sans chemin");
  await expect(shown.locator(".steps")).toHaveCount(0);
  await expect(shown.locator("strong")).toHaveAttribute("data-state", "vide");
  await scale.getByText("Tous les degrés").click();
  await expect(scale.getByText("T6", { exact: true })).toBeVisible();

  // Une autre activité ne garde pas le référentiel de randonnée.
  await page.getByLabel("Activité").selectOption("ski");
  await expect(section.getByRole("group", { name: "Le référentiel" })).toHaveCount(0);
  await section.getByRole("combobox", { name: "Référentiel" }).selectOption({ label: "CAS, courses à ski (F à EX)" });
  await expect(shown).toContainText("PD · Ski de randonnée");
  await expect(shown).toContainText("Dès 30°");
  await expect(section.getByRole("status")).toHaveCount(0);

  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir / }).click();
  await goToStep(page, "Objectif");
  await expect(page.getByTestId("rating")).toContainText("Dès 30°");
  await expect(section.getByRole("combobox", { name: "Référentiel" })).toHaveValue("cas-ski");
});

test("enregistrer une sortie sur demande, la rouvrir après rechargement, puis la supprimer", async ({ page, network }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Nom du point").fill("Lac fictif");
  await page.getByLabel("Au kilomètre").fill("3");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await page.getByLabel("Ton plan B").fill("Retour par le même chemin");
  await addVariant(page, "ligne-fictive.gpx");
  await goToStep(page, "Objectif");
  await page.getByLabel("Cotation de ta source").fill("T3");
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Sortie d’essai");
  const done = page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ });
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(done).toBeVisible();
  await expect(saved(page)).toHaveCount(1);

  // Un nouvel enregistrement met à jour la même sortie.
  await goToStep(page, "Itinéraire");
  await page.getByLabel("Pauses en tout (minutes)").fill("30");
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer les changements" }).click();
  await expect(done).toBeVisible();
  await expect(saved(page)).toHaveCount(1);

  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(saved(page)).toContainText("Sortie d’essai");
  await page.getByRole("button", { name: "Ouvrir Sortie d’essai" }).click();
  await goToStep(page, "Itinéraire");
  await expect(page.getByLabel("Heure de départ")).toHaveValue("07:00");
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
  await expect(rows(page).filter({ hasText: "Lac fictif" })).toHaveCount(1);
  await expect(rows(page).filter({ hasText: "Col fictif" })).toHaveCount(1);
  await expect(page.getByLabel("Ton plan B")).toHaveValue("Retour par le même chemin");
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toBeVisible();
  await goToStep(page, "Objectif");
  await expect(page.getByTestId("rating")).toContainText("T3");

  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Supprimer Sortie d’essai" }).click();
  await expect(saved(page)).toHaveCount(1);
  await page.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(page.getByText("Aucune sortie enregistrée", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enregistrer sur cet appareil" })).toBeVisible();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("sans demande, aucune trace n'est gardée", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByText("Aucune sortie enregistrée", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/45\.0|Fixture/);
});

test("stockage refusé par le navigateur : la sortie reste à l'écran et l'échec est dit", async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException("refusé", "SecurityError");
    };
  });
  await openOuting(page, "montee-fictive.gpx", "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Impossible d’enregistrer" })).toBeVisible();
  await goToStep(page, "Itinéraire");
  await expect(page.getByTestId("schedule-duration")).toBeVisible();
});

test("la page ne se décale jamais, même tout en bas de l'onglet Sortie", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
});

test("ta sortie : activité, date, jours et participants, gardés avec elle", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Objectif");
  const details = page.getByRole("region", { name: "Ta sortie" });
  await details.getByLabel("Date de départ").fill("2030-07-06");
  await expect(details.getByText("samedi 6 juillet 2030")).toBeVisible();
  await details.getByLabel("Date de départ").fill("2020-07-06");
  await expect(details.getByText("Cette date est passée", { exact: false })).toBeVisible();
  await details.getByLabel("Date de départ").fill("2030-07-06");

  // L'horaire suit l'activité de la sortie.
  await goToStep(page, "Itinéraire");
  await expect(page.getByText("Règle de marche (Club alpin allemand).")).toBeVisible();
  await goToStep(page, "Objectif");
  await details.getByLabel("Activité").selectOption("ski");
  await expect(page.getByTestId("rating")).toContainText("Non coté");
  await goToStep(page, "Itinéraire");
  await expect(page.getByText("Règle : Club alpin allemand, hiver", { exact: false })).toBeVisible();

  await goToStep(page, "Équipe");
  const group = page.getByRole("region", { name: "Participants" });
  const name = group.getByLabel("Ajouter une personne");
  await name.fill("Sam Fictif");
  await name.press("Enter");
  await name.fill("Alix Fictif");
  await group.getByRole("button", { name: "Ajouter", exact: true }).click();
  const party = group.getByRole("list", { name: "Participants" }).getByRole("listitem");
  await expect(party).toHaveCount(2);
  await group.getByRole("button", { name: "Retirer Alix Fictif" }).click();
  await expect(party).toHaveCount(1);

  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  // « Aucune sortie enregistrée sur cet appareil » contient presque la même phrase : on attend la confirmation.
  await expect(page.getByRole("status").filter({ hasText: "Pense à enregistrer de nouveau" })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByRole("list", { name: "Sorties enregistrées" })).toContainText("6 juillet 2030 · Ski de randonnée");
  await page.getByRole("button", { name: /^Ouvrir/ }).click();
  await goToStep(page, "Objectif");
  await expect(details.getByLabel("Date de départ")).toHaveValue("2030-07-06");
  await expect(details.getByLabel("Activité")).toHaveValue("ski");
  await goToStep(page, "Équipe");
  await expect(party).toHaveText([/Sam Fictif/]);
});

test("sur plusieurs jours, aucune heure de passage n'est donnée", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(page.getByTestId("schedule-arrival")).toBeVisible();
  const days = page.getByLabel("Nombre de jours");
  await goToStep(page, "Objectif");
  await days.fill("2");
  await goToStep(page, "Itinéraire");
  await expect(page.getByTestId("schedule-arrival")).toHaveCount(0);
  await expect(page.getByTestId("schedule-duration")).toHaveText("3 h");
  await expect(page.getByText("pas d’heures de passage : AlpiSafe ne sait pas où tu t’arrêtes", { exact: false })).toBeVisible();
  await expect(page.getByRole("list", { name: "Points de passage" })).not.toContainText("vers ");
  await goToStep(page, "Objectif");
  await days.fill("0");
  await expect(page.getByText("Un nombre entier de 1 à 30", { exact: false })).toBeVisible();
  await days.fill("1");
  await goToStep(page, "Itinéraire");
  await expect(page.getByTestId("schedule-arrival")).toContainText("10 h 00");
});


const downloaded = async (page: import("@playwright/test").Page, button: string) => {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  return { name: download.suggestedFilename(), text: Buffer.concat(chunks).toString("utf8") };
};

test("emporter la sortie : GPX avec les points ajoutés et fiche en fichier, sans envoi", async ({ page, network }) => {
  await openOuting(page);
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Nom du point").fill("Lac fictif");
  await page.getByLabel("Au kilomètre").fill("3");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await goToStep(page, "Équipe");
  await page.getByLabel("Ajouter une personne").fill("Sam Fictif");
  await page.getByLabel("Ajouter une personne").press("Enter");
  await goToStep(page, "Fiche");
  await page.getByLabel("Nom de la sortie").fill("Col d’été fictif");

  const gpx = await downloaded(page, "Télécharger le GPX");
  expect(gpx.name).toBe("alpisafe-col-d-ete-fictif.gpx");
  expect(gpx.text).toContain("<name>Lac fictif</name>");
  expect(gpx.text).not.toContain("Sam Fictif");

  const sheet = await downloaded(page, "Télécharger la fiche");
  expect(sheet.name).toBe("alpisafe-fiche-col-d-ete-fictif.html");
  expect(sheet.text).toContain("Lac fictif");
  expect(sheet.text).not.toContain("Sam Fictif");
  await page.getByRole("checkbox", { name: "Mettre les prénoms dans la fiche" }).check();
  expect((await downloaded(page, "Télécharger la fiche")).text).toContain("Sam Fictif");
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);

  // Le fichier exporté se réimporte avec ses points de passage.
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.locator('input[type="file"]').first().setInputFiles({ name: gpx.name, mimeType: "application/gpx+xml", buffer: Buffer.from(gpx.text) });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Itinéraire");
  await expect(rows(page)).toContainText(["Départ", "Col fictif", "Lac fictif", "Arrivée"]);
});

test("partager la fiche passe par le menu de l’appareil, seulement quand il sait le faire", async ({ page }) => {
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    navigator.canShare = () => true;
    navigator.share = async (data) => void shared.push(data!.files![0].name);
  });
  await openOuting(page, "montee-fictive.gpx", "Fiche");
  await page.getByRole("button", { name: "Partager la fiche" }).click();
  expect(await page.evaluate(() => (window as unknown as { shared: string[] }).shared)).toEqual(["alpisafe-fiche-fixture-fictive-montee-et-descente.html"]);
});

test("choisir le plan principal : échanger les deux traces sans perdre ce qui est préparé", async ({ page }) => {
  await openOuting(page);
  await page.getByLabel("Nom du point").fill("Lac fictif");
  await page.getByLabel("Au kilomètre").fill("3");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await page.getByLabel("Ton plan B").fill("Retour par le même chemin");
  await expect(page.getByRole("button", { name: "En faire le plan principal" })).toHaveCount(0);
  await page.getByLabel("Comparer avec une variante").setInputFiles(fixture("ligne-fictive.gpx"));
  const table = page.getByRole("table", { name: "Trace principale et variante" });
  const distance = table.getByRole("row", { name: /Distance/ }).getByRole("cell");
  await expect(distance).toHaveCount(2);
  const [first, second] = await distance.allTextContents();
  expect(first).not.toBe(second);

  await page.getByRole("button", { name: "En faire le plan principal" }).click();
  await expect(distance).toHaveText([second, first]);
  await expect(page.getByRole("list", { name: "Points de passage" })).not.toContainText("Lac fictif");
  await expect(page.getByLabel("Ton plan B")).toHaveValue("Retour par le même chemin");

  // La préparation de l'autre trace est gardée avec la sortie.
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pense à enregistrer de nouveau" })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir/ }).click();
  await goToStep(page, "Itinéraire");
  await page.getByRole("button", { name: "En faire le plan principal" }).click();
  await expect(distance).toHaveText([first, second]);
  await expect(page.getByRole("list", { name: "Points de passage" })).toContainText("Lac fictif");
});

test("fiche près d'un glacier suisse : « Ce qui a changé » reprend les contours GLAMOS", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "glacier-zinal-fictif.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  const loaded = Promise.all([
    page.waitForResponse((response) => response.url().includes("suisse-1973.geojson")),
    page.waitForResponse((response) => response.url().includes("suisse-2023.geojson")),
  ]);
  await goToStep(page, "Fiche");
  await loaded;
  const briefing = page.getByTestId("briefing");
  await expect(briefing).toContainText("Zinal");
  await expect(briefing).toContainText("À vérifier");
  await expect(briefing).toContainText("Glaciers suisses et du Haut-Adige seulement");
  // À l'écran, les 3 plus proches d'abord ; les autres restent à un geste, jamais supprimés.
  const changes = briefing.getByRole("list", { name: "Ce qui a changé" });
  await expect(changes.getByRole("listitem")).toHaveCount(3);
  await expect(changes.getByRole("listitem").first()).toContainText("Glacier de Zinal");
  const more = briefing.getByText(/Voir les \d+ autres glaciers/);
  await expect(more).toBeVisible();
  await more.click();
  await expect(briefing.getByRole("list", { name: "Autres glaciers" }).getByRole("listitem").first()).toBeVisible();
  const sheet = await downloaded(page, "Télécharger la fiche");
  expect(sheet.text).toContain("Ce qui a changé");
  expect(sheet.text).not.toContain("Voir les");
  expect(sheet.text).toContain("Un contour ne dit rien du passage praticable aujourd’hui");
});

test("fiche près du glacier de Morteratsch, dans les Grisons : « Ce qui a changé » le nomme", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "glacier-morteratsch-fictif.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  const briefing = page.getByTestId("briefing");
  await expect(briefing).toContainText("Morteratsch");
  await expect(briefing).toContainText(/[Ff]ront\s*:/);
  await expect(briefing).toContainText("1878");
  await expect(briefing).toContainText("Swiss Glacier Length Change");
});

test("fiche dans le Haut-Adige : « Ce qui a changé » compare 1997 et 2017 et cite le jeu", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "glacier-ortles-fictif.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  const briefing = page.getByTestId("briefing");
  await expect(briefing).toContainText(/Langenferner \/ Vedretta Lunga : 1997 \d+,\d km², 2017 \d+,\d km²/);
  await expect(briefing).toContainText("doi:10.5281/zenodo.7615565, CC BY 4.0");
  await expect(briefing).not.toContainText("GLAMOS");
  const sheet = await downloaded(page, "Télécharger la fiche");
  expect(sheet.text).toContain("doi:10.5281/zenodo.7615565, CC BY 4.0");
});

test("fiche hors des zones des glaciers : aucune donnée n'est branchée", async ({ page }) => {
  await openOuting(page, "montee-fictive.gpx", "Fiche");
  const briefing = page.getByTestId("briefing");
  await expect(briefing).toContainText("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige");
  await expect(briefing).toContainText("À vérifier");
  const sheet = await downloaded(page, "Télécharger la fiche");
  expect(sheet.text).toContain("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige");
});

