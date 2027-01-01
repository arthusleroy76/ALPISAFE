import type { Page } from "@playwright/test";
import { expect, test } from "./support";
import { packPoints } from "../../src/features/refuges/logique/catalogue/points";
import type { Structure } from "../../src/features/refuges/logique/catalogue/structure";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });

for (const width of [360, 375]) {
  test(`${width} px : ni débordement ni libellé coupé, sur les six pages`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/fr/preparer");
    await page.getByRole("button", { name: "Alpes valaisannes" }).click();
    await page.getByRole("radio", { name: "Une période" }).check();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    const id = new URL(page.url()).searchParams.get("sortie");
    for (const [path, name] of [["", "1 / 6 · Lieu et date"], ["/meteo", "2 / 6 · Météo"], ["/conditions", "3 / 6 · Conditions"], ["/organisation", "4 / 6 · Organisation"], ["/repli", "5 / 6 · Repli"], ["/relire", "6 / 6 · Relire"]]) {
      await page.goto(`/fr/preparer${path}?sortie=${id}`);
      await expect(bar(page).getByText(name)).toBeVisible();
      await expect(page.getByText("Ouverture de la préparation…")).toHaveCount(0);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
      for (const box of [await bar(page).getByText(name).boundingBox(), await bar(page).getByRole("button", { name: "Toutes les étapes" }).boundingBox()]) {
        expect(box!.height, `${path} sur une seule ligne`).toBeLessThanOrEqual(46);
      }
    }
  });
}

test("la météo lue tient à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Soir/ })).toBeVisible();
  await page.getByText("Heure par heure", { exact: true }).first().click();
  await expect(page.getByTestId("weather-timeline")).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Relire/ }).click();
  await expect(page.getByRole("region", { name: "Prévision gardée" })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("à 375 px, le lieu et la date tiennent sans défiler", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.evaluate(() => window.scrollTo(0, 0));
  const barTop = (await bar(page).boundingBox())!.y;
  for (const part of [page.getByRole("heading", { name: "Ton lieu : Vanoise" }), page.getByLabel("Jour de la sortie"), page.getByRole("button", { name: "Changer de lieu" })]) {
    const box = (await part.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(barTop);
  }
});

test("la barre s'efface quand un champ est en cours de saisie", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(bar(page)).toBeVisible();
  await page.getByRole("searchbox").focus();
  await expect(bar(page)).toBeHidden();
  await page.getByRole("searchbox").blur();
  await expect(bar(page)).toBeVisible();
});

test("« Toutes les étapes » : six étapes et leur état, Échap rend le focus", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  const all = bar(page).getByRole("button", { name: "Toutes les étapes" });
  await all.click();
  const sheet = page.getByRole("dialog", { name: "Toutes les étapes" });
  await expect(sheet.getByRole("listitem")).toHaveCount(6);
  await expect(sheet).toContainText("Vanoise · date pas encore fixée");
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(all).toBeFocused();
  await all.click();
  await expect(sheet.getByRole("link", { name: /Lieu et date/ })).toContainText("Tu es ici");
  await expect(sheet.getByRole("link", { name: /Relire/ })).not.toContainText("pas encore ouverte");
  await sheet.getByRole("link", { name: /Relire/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Relire la préparation");
});

for (const width of [360, 375]) {
  test(`${width} px : Conditions, Organisation et Repli, la question se voit et rien ne passe sous la barre`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/fr/preparer");
    await page.getByRole("button", { name: "Vanoise", exact: true }).click();
    await expect(page).toHaveURL(/sortie=/);
    await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
    const id = new URL(page.url()).searchParams.get("sortie");
    const pages = [
      ["conditions", () => page.getByRole("button", { name: "Lire le bulletin" })],
      ["organisation", () => page.getByRole("radio", { name: "Non", exact: true }).locator("..")],
      ["repli", () => page.getByRole("textbox", { name: "Ce qui ferait changer le plan" })],
    ] as const;
    for (const [path, question] of pages) {
      await page.goto(`/fr/preparer/${path}?sortie=${id}`);
      await expect(question()).toBeVisible();
      const barTop = (await bar(page).boundingBox())!.y;
      const box = (await question().boundingBox())!;
      expect(box.y + box.height, `${path} : la question`).toBeLessThanOrEqual(barTop);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
      // La petite carte est là d'office, sans repousser la question hors de l'écran.
      await expect(page.locator(".prep-mini-map:visible .prep-map")).toHaveCount(1);
    }
    await page.goto(`/fr/preparer/organisation?sortie=${id}`);
    await page.getByRole("radio", { name: "Oui", exact: true }).check();
    await page.getByRole("button", { name: "Lister les refuges proches" }).click();
    await expect(page.getByRole("button", { name: "Choisir Gîte Imaginaire" })).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.goto(`/fr/preparer/conditions?sortie=${id}`);
    await page.getByLabel("Massif").selectOption({ label: "Vanoise" });
    await page.getByRole("button", { name: "Lire le bulletin" }).click();
    await expect(page.getByText("Pentes les plus dangereuses", { exact: false })).toBeVisible();
    await page.getByRole("button", { name: "Ajouter un retour" }).click();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("à 375 px, la source, la limite et une première valeur tiennent dans l'écran ; aucun mot coupé dans la copie", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await page.getByRole("radio", { name: "Une date" }).check();
  const tomorrow = new Date(Date.now() + 86_400_000);
  await page.getByLabel("Jour de la sortie").fill(`${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`);
  await page.getByRole("button", { name: "Continuer", exact: true }).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();

  await page.evaluate(() => scrollTo(0, 0));
  const bottom = async (locator: ReturnType<Page["locator"]>) => locator.evaluate((element) => element.getBoundingClientRect().bottom);
  const limit = await bar(page).evaluate((element) => element.getBoundingClientRect().top);
  const slot = page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: /Nuit/ }) });
  const value = await bottom(slot.getByRole("definition").first());
  expect(value).toBeLessThan(limit);
  for (const line of [page.getByRole("link", { name: /^Open-Meteo/ }).first(), page.getByText("Calcul de modèle, pas une mesure.", { exact: false }), page.getByText("centre approximatif du massif", { exact: false })]) {
    expect(await bottom(line)).toBeLessThan(value);
  }

  await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Relire/ }).click();
  const copy = page.getByRole("table", { name: /^La journée du/ });
  await expect(copy).toBeVisible();
  const cut = await copy.evaluate((table) => [...table.querySelectorAll<HTMLElement>("th, td")].filter((cell) => {
    cell.style.overflowWrap = "normal";
    return cell.scrollWidth > cell.clientWidth;
  }).map((cell) => cell.textContent));
  expect(cut).toEqual([]);
});

test("un lieu choisi sur téléphone : aucun bloc vide sous la carte", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ton lieu : Vanoise" })).toBeVisible();
  expect((await page.locator(".prep-below").boundingBox())?.height ?? 0).toBe(0);
});

test("la fiche avec un bulletin lu tient à 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Conditions/ }).click();
  await page.getByRole("button", { name: "Lire le bulletin" }).click();
  await expect(page.getByText(/^Degré \d sur 5/).filter({ visible: true }).first()).toBeVisible();
  await bar(page).getByRole("button", { name: "Toutes les étapes" }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Relire/ }).click();
  await expect(page.getByRole("region", { name: "Bulletin d’avalanche" })).toContainText(/Degré \d sur 5/);
  await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("l'enregistrement de la sortie ne décale pas la page sous le doigt", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click({ trial: true });
  // Hauteurs relevées à chaque image, du choix du lieu jusqu'à la ligne « Gardée sur cet appareil ».
  const heights = await page.evaluate(async () => {
    const seen = new Set<number>();
    [...document.querySelectorAll("button")].find((button) => button.textContent === "Vanoise")!.click();
    for (let saved = false; !saved; ) {
      await new Promise((done) => requestAnimationFrame(done));
      const actions = document.querySelector(".prep-actions");
      if (!actions || !document.querySelector(".prep-chosen")) continue;
      seen.add(actions.getBoundingClientRect().height);
      saved = !!actions.textContent?.includes("Gardée sur cet appareil");
    }
    return [...seen];
  });
  expect(heights).toHaveLength(1);
});

test("itinéraires de la zone à 360 px : chaque fiche camptocamp a son lien, d'un seul tenant", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  const rows = zone.getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  const c2c = rows.filter({ has: page.getByRole("button", { name: /camptocamp ·/ }) });
  const links = zone.getByRole("link", { name: /^Fiche camptocamp \(nouvel onglet\)/ });
  expect(await c2c.count()).toBeGreaterThan(0);
  await expect(links).toHaveCount(await c2c.count());
  for (const row of await c2c.all()) {
    const link = row.getByRole("link");
    await expect(link).toHaveAttribute("href", /^https:\/\/www\.camptocamp\.org\/routes\/\d+$/);
    await expect(link).toHaveAttribute("target", "_blank");
    expect(await link.evaluate((a) => { const range = document.createRange(); range.selectNodeContents(a); return range.getClientRects().length; })).toBe(1);
  }
  await expect(zone).toContainText("© contributeurs de camptocamp.org (CC BY-SA)");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("320 px : les refuges autour du tracé se lisent et se choisissent sans déborder", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const fiche = { id: "r1", name: "Refuge fictif au nom très long des Aiguilles imaginaires", otherNames: [], category: "refuge", lat: 45.9275, lng: 6.8751, altitude: 1900, countries: ["FR"], region: null, massif: null, references: [], claims: [], missingSince: "2026-12-01" };
  await page.route("**/data/refuges/**", (route) => route.fulfill({ json: route.request().url().endsWith("index.json") ? { cells: { N45E006: 1 }, dataDate: "2026-12-23" } : { structures: [fiche] } }));
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await page.goto(`/fr/preparer/organisation?sortie=${new URL(page.url()).searchParams.get("sortie")}`);
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  const block = page.getByRole("region", { name: "Refuges et abris autour du tracé" });
  const choose = block.getByRole("button", { name: `Choisir ${fiche.name}` });
  await expect(choose).toBeVisible();
  for (const target of [choose, block.getByRole("link", { name: /^Voir la fiche/ }), block.getByRole("radio", { name: "500 m" }).locator("..")]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("320 px : un refuge noté au nom long tient sans débordement", async ({ page }) => {
  const nom = `Refuge-imaginaire-${"tres-long-".repeat(8)}du-col`;
  await page.route("https://www.refuges.info/api/bbox**", (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ type: "Feature", geometry: { type: "Point", coordinates: [6.83, 45.38] }, properties: { id: 1, nom, type: { valeur: "gîte d'étape" }, lien: "https://www.refuges.info/point/1/fictif/", coord: { alt: 2100 }, places: { valeur: 12 }, etat: { valeur: "" } } }] },
  }));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/sortie=/);
  const saved = page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
  await expect(saved).toBeVisible();
  const id = new URL(page.url()).searchParams.get("sortie");
  await page.goto(`/fr/preparer/organisation?sortie=${id}`);
  const fold = page.locator("details.prep-hutsnotes");
  await fold.locator("summary").click();
  await fold.getByRole("button", { name: "Lister les refuges proches" }).click();
  await fold.getByRole("button", { name: /^Noter dans ma sortie/ }).click();
  await expect(fold.getByRole("button", { name: /^Retirer/ })).toBeVisible();
  await expect(saved).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await page.goto(`/fr/preparer/relire?sortie=${id}`);
  await expect(page.getByRole("region", { name: "Refuges et abris notés" })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("320 px : un lieu du catalogue au nom long se note au doigt et tient sans débordement", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const name = `Refuge-imaginaire-${"tres-long-".repeat(8)}du-col`;
  const fiche = { id: "r000000000005", name, otherNames: [], category: "refuge", lat: 45.381, lng: 6.83, altitude: 1900, countries: ["FR"], region: null, massif: null, references: [], claims: [], missingSince: null };
  await page.route("**/data/refuges/**", (route) => route.fulfill({ json: route.request().url().endsWith("index.json") ? { cells: { N45E006: 1 }, dataDate: "2026-12-23" } : route.request().url().endsWith("points.json") ? packPoints([fiche as Structure]) : { structures: [fiche] } }));
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/sortie=/);
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await page.goto(`/fr/preparer/organisation?sortie=${new URL(page.url()).searchParams.get("sortie")}`);
  const fold = page.locator("details.prep-hutsnotes:visible");
  await fold.locator("summary").click();
  const open = fold.getByRole("button", { name: "Chercher un lieu par son nom" });
  expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await open.click();
  await fold.getByRole("searchbox").fill("refuge-imaginaire");
  const pick = fold.getByRole("button", { name: /^Noter dans ma sortie/ });
  expect((await pick.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await pick.click();
  await expect(fold.getByRole("button", { name: /^Retirer/ })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

for (const width of [360, 375]) {
  test(`${width} px : le filtre ouvert des itinéraires de la zone tient à l'écran, cibles d'au moins 44 px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto("/fr/preparer");
    await page.getByRole("button", { name: "Vanoise", exact: true }).click();
    await page.getByRole("button", { name: /autour de Vanoise/ }).click();
    const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
    await zone.getByRole("button", { name: /Filtrer les résultats/ }).click();
    await zone.getByLabel("Cotation à filtrer").selectOption("cotation globale");
    await zone.getByLabel("Cotation jusqu’à").selectOption("PD");
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    for (const target of [zone.getByRole("button", { name: /Filtrer les résultats/ }), zone.getByLabel("Activité de l’itinéraire"), zone.getByLabel("Cotation à filtrer"), zone.getByLabel("Dénivelé positif minimum (m)"), zone.locator(".route-filters .check-line").first(), zone.getByRole("button", { name: "Réinitialiser les filtres" })]) {
      expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("au doigt, une trace sans altitude reçoit celles du relief et son profil", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").tap();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/sans-altitude-fictif.gpx");
  const slider = page.getByRole("slider", { name: "Position sur le profil altimétrique" });
  await page.getByRole("button", { name: "Lire les altitudes du relief" }).tap();
  await expect(slider).toHaveCount(0);
  await page.getByRole("radio", { name: "Altitudes du relief" }).tap();
  await expect(slider).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
