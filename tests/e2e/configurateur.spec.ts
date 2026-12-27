import type { Page } from "@playwright/test";
import { ROUTES_WARNING } from "../../src/features/itineraires/logique/routes";
import { expect, expectSameFraming, explorer, importTrack, openMap, readCenter, searchZone, test } from "./support";

/**
 * Configurateur de sortie (/fr/carte, 22/12/2026) : les sept parcours demandés. Les itinéraires viennent des réponses
 * enregistrées de camptocamp (`tests/fixtures/routes`) ; « avec tracé » et « sans tracé » sont deux fiches de ces fixtures.
 */
const bar = (page: Page) => page.getByRole("searchbox", { name: "Rechercher un sommet, un lieu ou un itinéraire" });
const named = (page: Page) => page.getByRole("list", { name: "Itinéraires camptocamp trouvés" }).getByRole("button");
const sheet = (page: Page) => page.getByRole("article");
const WITH_TRACE = "Refuge Adèle Planchard : depuis le Col du Lautaret";
const WITHOUT_TRACE = "Pic de Neige Cordier : Itinéraire bis";

async function searchName(page: Page, query: string) {
  await bar(page).fill(query);
  await bar(page).press("Enter");
}

test("1. premier écran : où chercher, ce que montre la carte, l'action suivante, sans défiler", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openMap(page);
  const rail = page.getByRole("tablist", { name: "Parcours de la sortie" });
  await expect(rail.getByRole("tab")).toHaveText([/^Sortie/, /^Conditions/, /^Organisation/, /^Récapitulatif/]);
  await expect(rail.getByRole("tab", { name: "Sortie" })).toHaveAttribute("aria-selected", "true");
  await expect(rail.getByRole("tab", { name: "Sortie" })).toContainText("À choisir");
  for (const text of await rail.getByRole("tab").allTextContents()) expect(text).not.toMatch(/sûr|prêt|valid|score|\d+ ?%/i);
  const box = await bar(page).boundingBox();
  expect(box!.y + box!.height, "la recherche est dans le premier écran").toBeLessThan(900);
  // Panneau à gauche, carte à droite, alignés en haut sous l'en-tête.
  const panel = (await page.locator(".panel").boundingBox())!;
  const map = (await page.locator(".map-area").boundingBox())!;
  expect(Math.abs(panel.y - map.y)).toBeLessThanOrEqual(1);
  expect(map.x).toBeGreaterThanOrEqual(panel.x + panel.width - 1);
  expect(panel.width / 1440).toBeGreaterThan(0.3);
  expect(panel.width / 1440).toBeLessThan(0.5);
  // Un seul bouton principal dans le panneau : « Chercher ».
  await expect(page.locator(".panel .button-primary:visible")).toHaveText(["Chercher"]);
  // Des points de départ réels : les massifs du site, rien d'inventé.
  await expect(page.getByRole("heading", { name: "Partir d’un massif" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Écrins", exact: true })).toBeVisible();
});

test("2. recherche : résultats, aucun résultat, erreur de source, au clavier", async ({ page, network }) => {
  await openMap(page);
  await bar(page).focus();
  await page.keyboard.type("face");
  await page.keyboard.press("Enter");
  await expect(named(page).first()).toBeVisible();
  // Chaque ligne compare : nom, source, activité, tracé ou non, chiffres de la source.
  const row = named(page).filter({ hasText: WITH_TRACE });
  await expect(row).toContainText("camptocamp");
  await expect(row).toContainText("avec tracé");
  await expect(row).toContainText("D+");
  await expect(named(page).filter({ hasText: WITHOUT_TRACE })).toContainText("fiche sans tracé");
  // IGN ou OpenStreetMap ne change que les lieux : le choix est à côté d'eux, et le dit.
  const places = page.getByRole("region", { name: "Lieux" });
  await expect(places.getByRole("group", { name: "Lieux cherchés dans" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "France (IGN)" })).toBeChecked();

  // Aucun lieu : une phrase d'état, pas une alerte.
  await searchName(page, "rien du tout");
  await expect(places.getByRole("status")).toContainText("rien du tout");
  await expect(places.getByRole("alert")).toHaveCount(0);

  // Erreur de source : une alerte, jamais un « aucun résultat ».
  network.down.add("search");
  network.down.add("c2c");
  await searchName(page, "face nord");
  await expect(places.getByRole("alert")).toContainText("n’a pas répondu");
  await expect(page.getByRole("region", { name: "Itinéraires" }).getByRole("alert")).toContainText("camptocamp n’a pas répondu");
  await expect(page.getByText(/Rien trouvé|Aucun lieu/)).toHaveCount(0);
});

test("3. fiche puis retour : la requête, les résultats et le clavier reviennent", async ({ page }) => {
  await openMap(page);
  await searchName(page, "face");
  await named(page).filter({ hasText: WITH_TRACE }).click();
  await expect(sheet(page).getByRole("heading", { name: WITH_TRACE })).toBeFocused();
  // La fiche prend la place des résultats, la barre garde la requête.
  await expect(named(page)).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Sortie" })).toContainText("Fiche ouverte");
  await sheet(page).getByRole("button", { name: "Revenir aux résultats" }).click();
  await expect(bar(page)).toHaveValue("face");
  await expect(named(page).filter({ hasText: WITH_TRACE })).toBeFocused();
});

test("3 bis. liste de la zone : le filtre d'activité reste au retour, « Voir toutes les activités » le lève sans surprise", async ({ page, network }) => {
  await openMap(page);
  await expect(page.getByRole("button", { name: "Rechercher dans cette zone" }), "rien avant un changement de cadrage").toHaveCount(0);
  await searchZone(page);
  const section = page.getByRole("region", { name: "Itinéraires en ligne" });
  const activity = section.getByRole("combobox", { name: "Activité cherchée" });
  await activity.selectOption({ label: "Randonnée" });
  await expect(section.getByText("Liste limitée à : Randonnée")).toBeVisible();
  const asked = () => network.requests.filter((r) => r.url.includes("/api/itineraires/c2c") && r.url.includes("bbox")).length;
  const before = asked();
  await section.getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button").first().click();
  await expect(activity).toBeHidden();
  await sheet(page).getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(activity).toHaveValue("randonnee");
  expect(asked()).toBe(before);
  await section.getByRole("button", { name: "Voir toutes les activités" }).click();
  await expect(activity).toHaveValue("");
  await expect(section.getByText("Liste limitée à")).toHaveCount(0);
});

test("4. fiche avec tracé et fiche sans tracé : un message et des actions différents", async ({ page }) => {
  await openMap(page);
  await searchName(page, "face");
  await named(page).filter({ hasText: WITH_TRACE }).click();
  await expect(sheet(page)).toHaveAttribute("data-trace", "contributeurs");
  await expect(sheet(page)).toContainText(ROUTES_WARNING);
  await expect(sheet(page)).not.toContainText("Aucun tracé fourni");
  await expect(sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" })).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: "Voir sur la carte" })).toBeVisible();

  await sheet(page).getByRole("button", { name: "Revenir aux résultats" }).click();
  await named(page).filter({ hasText: WITHOUT_TRACE }).click();
  await expect(sheet(page)).toHaveAttribute("data-trace", "aucun");
  await expect(sheet(page)).toContainText("Aucun tracé fourni");
  await expect(sheet(page)).not.toContainText(ROUTES_WARNING);
  await expect(sheet(page).getByRole("button", { name: "Ouvrir cet itinéraire" })).toHaveCount(0);
  await expect(sheet(page).getByRole("link", { name: /Voir ou corriger sur camptocamp/ })).toBeVisible();
  await expect(sheet(page).getByText("Importer un GPX")).toBeVisible();
  // La date dite est celle de la fiche chez sa source, rien d'autre.
  await expect(sheet(page)).toContainText(/Fiche modifiée le|Date de modification inconnue/);
});

test("5. carte agrandie : ouverture, fermeture, la fiche et le cadrage restent", async ({ page }) => {
  await openMap(page);
  await searchName(page, "face");
  await named(page).filter({ hasText: WITH_TRACE }).click();
  await sheet(page).getByRole("button", { name: "Voir sur la carte" }).click();
  // Cadrage posé : trois lectures identiques à 800 ms d'écart (l'ouverture de la fiche et l'aperçu cadrent l'un après l'autre).
  const seen: string[] = [];
  await expect.poll(async () => {
    seen.push(JSON.stringify(await readCenter(page)));
    return seen.length >= 3 && seen.slice(-3).every((value) => value === seen.at(-1)) && JSON.parse(seen.at(-1)!).zoom > 9;
  }, { intervals: [800], timeout: 30_000 }).toBe(true);
  const framed = await readCenter(page);
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  await expect(explorer(page)).toHaveAttribute("data-map", "large");
  await expect(page.locator(".panel")).toBeHidden();
  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  await expect(explorer(page)).toHaveAttribute("data-map", "side");
  await expect(sheet(page).getByRole("heading", { name: WITH_TRACE })).toBeVisible();
  await expectSameFraming(page, framed);
});

for (const [name, viewport] of [["360 px", { width: 360, height: 800 }], ["ordinateur", { width: 1280, height: 800 }]] as const) {
  test(`6. ${name} : aucun débordement horizontal, focus visible`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openMap(page);
    await searchName(page, "face");
    await named(page).filter({ hasText: WITH_TRACE }).click();
    await expect(sheet(page)).toBeVisible();
    const overflow = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth - window.innerWidth,
      panel: Math.max(...[...document.querySelectorAll(".panel, #panel-content")].map((el) => el.scrollWidth - el.clientWidth)),
    }));
    expect(overflow.page).toBeLessThanOrEqual(0);
    expect(overflow.panel).toBeLessThanOrEqual(0);
    await bar(page).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const outline = await bar(page).evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe("none");
  });
}

test("7. textes du parcours : ni feu vert, ni incitation, ni capitales de remplissage", async ({ page }) => {
  await openMap(page);
  const start = await page.locator("#panel-content").innerText();
  for (const word of ["sûr", "prêt à partir", "validé", "!", "solution", "expérience"]) expect(start.toLowerCase(), word).not.toContain(word);
  for (const selector of [".rail-label", ".sortie-start h2", ".trace-search label"]) {
    expect(await page.locator(selector).first().evaluate((el) => getComputedStyle(el).textTransform), selector).toBe("none");
  }
});

for (const width of [360, 375, 412]) {
  test(`à ${width} px, l’heure de la prévision demandée se lit en entier dans la barre du bas`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await openMap(page);
    await page.getByRole("tab", { name: "Conditions" }).click();
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await page.getByRole("button", { name: "Demander la prévision" }).click();
    const state = page.getByRole("tab", { name: /^Conditions/ }).locator(".rail-state");
    await expect(state).toContainText("Prévision demandée à");
    expect(await state.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
    const [tab, text] = [(await page.getByRole("tab", { name: /^Conditions/ }).boundingBox())!, (await state.boundingBox())!];
    expect(text.y + text.height).toBeLessThanOrEqual(tab.y + tab.height);
    // « 14 h 05 » ne se coupe pas en fin de ligne.
    const lines = await state.evaluate((element) => {
      const time = /\d+\sh\s\d\d/.exec(element.textContent!)!;
      const range = document.createRange();
      range.setStart(element.firstChild!, time.index);
      range.setEnd(element.firstChild!, time.index + time[0].length);
      return range.getClientRects().length;
    });
    expect(lines).toBe(1);
  });
}

test("sur tablette, le nom de chaque case de la barre tient dans sa case", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await openMap(page);
  const spilling = await page.locator(".rail button").evaluateAll((tabs) => tabs.flatMap((tab) => {
    const box = tab.getBoundingClientRect();
    const name = document.createRange();
    name.selectNodeContents(tab.querySelector(".rail-label")!);
    return [...name.getClientRects()].some((line) => line.right > box.right - 2) ? [tab.textContent] : [];
  }));
  expect(spilling).toEqual([]);
});

for (const width of [360, 375]) {
  test(`à ${width} px, avec une trace, chaque case de la barre du bas montre son état en entier`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await expect(page.getByRole("tab", { name: /^Organisation/ })).toContainText("points à renseigner");
    const cut = await page.locator(".rail button").evaluateAll((tabs) => tabs.flatMap((tab) => {
      const box = tab.getBoundingClientRect();
      const state = tab.querySelector(".rail-state")!;
      const inside = state.getBoundingClientRect();
      return state.scrollHeight > state.clientHeight + 1 || inside.bottom > box.bottom || tab.getBoundingClientRect().top > tab.querySelector(".rail-label")!.getBoundingClientRect().top ? [tab.textContent] : [];
    }));
    expect(cut).toEqual([]);
  });
}
