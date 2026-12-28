import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { parseC2cRoute } from "../../src/features/itineraires/logique/c2c";
import { ROUTES_WARNING } from "../../src/features/itineraires/logique/routes";
import { expect, fixture, isUncovered, openMap, settled, test, type Network, searchZone } from "./support";

const LAUTARET = "Refuge Adèle Planchard : depuis le Col du Lautaret";
const GR54 = "GR 54 · Tour de l'Oisans et Écrins";
const SANS_TRACE = "Pic de Neige Cordier : Itinéraire bis";

const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });
const list = (page: Page) => section(page).getByRole("list", { name: "Itinéraires trouvés" });
const box = (page: Page, name: string) => list(page).getByRole("checkbox", { name: `Comparer : ${name}`, exact: true });
const table = (page: Page) => page.getByRole("table", { name: "Itinéraires côte à côte" });
const line = (page: Page, label: string) => table(page).getByRole("row").filter({ has: page.getByRole("rowheader", { name: label, exact: true }) }).getByRole("cell");
const forecasts = (network: Network) => network.requests.filter((r) => r.url.startsWith("https://api.open-meteo.com"));

async function openList(page: Page) {
  await openMap(page);
  await searchZone(page);
  await expect(box(page, LAUTARET)).toBeVisible();
}

async function compare(page: Page, names: string[]) {
  for (const name of names) await box(page, name).check();
  await section(page).getByRole("button", { name: `Comparer ces ${names.length} itinéraires` }).click();
  await expect(table(page)).toBeVisible();
}

test("de deux à quatre itinéraires, dans l'ordre des choix", async ({ page, network }) => {
  await openList(page);
  await box(page, GR54).check();
  await expect(section(page).getByRole("button", { name: "Comparer", exact: true })).toBeDisabled();
  const boxes = list(page).getByRole("checkbox");
  await box(page, LAUTARET).check();
  await box(page, SANS_TRACE).check();
  await boxes.and(page.locator(":not(:checked)")).first().check();
  await expect(section(page)).toContainText("4 sur 4 cochés.");
  await expect(boxes.and(page.locator(":not(:checked)")).first()).toBeDisabled();
  await section(page).getByRole("button", { name: "Tout décocher" }).click();
  await expect(boxes.and(page.locator(":checked"))).toHaveCount(0);

  await compare(page, [GR54, LAUTARET, SANS_TRACE]);
  const heads = table(page).getByRole("columnheader");
  await expect(heads).toHaveText(["Critère", GR54, LAUTARET, SANS_TRACE]);
  await expect(line(page, "Source")).toHaveText(["OpenStreetMap", "camptocamp", "camptocamp"]);
  await expect(line(page, "Cotation (échelle de la source)").nth(0)).toHaveText("non fourni");
  await expect(line(page, "Cotation (échelle de la source)").nth(1)).toContainText("T3");
  await expect(line(page, "Dénivelé positif").nth(1)).toHaveText("1 450 m");
  await expect(line(page, "Dénivelé positif").nth(0)).toHaveText("non fourni");
  await expect(line(page, "Distance de l’itinéraire").nth(1)).toContainText("13");
  await expect(line(page, "Distance de l’itinéraire").nth(1)).toContainText("annoncée par la source");
  // La partie du GR 54 reçue ne passe pas dans la zone cherchée : pas de tracé, seule la distance écrite dans la relation.
  await expect(line(page, "Distance de l’itinéraire").nth(0)).toHaveText("186,0 kmannoncée par la source, sans préciser aller simple ou aller-retour");
  await expect(line(page, "Fiche modifiée").nth(1)).toContainText("6 novembre 2020");
  await expect(line(page, "Retours récents").nth(0)).toHaveText("non fourni");
  await expect(line(page, "Retours récents").nth(1).getByRole("link", { name: /Sorties sur camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/outings?r=845733");
  await expect(line(page, "Page de l’itinéraire").nth(0).getByRole("link")).toHaveAttribute("href", "https://www.openstreetmap.org/relation/2909096");
  await expect(section(page)).toContainText(ROUTES_WARNING);
  const text = (await section(page).innerText()).toLowerCase();
  for (const word of [/\bsûr/, /meilleur/, /recommand/, /feu vert/, /score/, /conseillé/]) expect(text).not.toMatch(word);
  // Rien n'est demandé à la météo sans le geste de la personne.
  expect(forecasts(network)).toEqual([]);

  await settled(page);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);

  await section(page).getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(section(page).getByRole("button", { name: "Comparer ces 3 itinéraires" })).toBeFocused();
  await expect(box(page, GR54)).toBeChecked();
});

test("météo et neige au point haut, à la demande, en une seule prévision", async ({ page, network }) => {
  await openList(page);
  await compare(page, [LAUTARET, SANS_TRACE]);
  await section(page).getByRole("button", { name: "Demander la météo au point haut" }).click();
  await expect(line(page, "Point haut lu sur le relief").nth(0)).toContainText("1 500 m (relief)");
  await expect(line(page, "Point haut lu sur le relief").nth(1)).toHaveText("pas de tracé : point haut inconnu");
  await expect(line(page, "Température").nth(0)).toContainText("°C");
  await expect(line(page, "Neige au sol à 12 h (modèle)").nth(1)).toHaveText("pas de tracé : point haut inconnu");
  await expect(section(page)).toContainText("Prévision Open-Meteo (modèle DWD ICON) reçue le");
  expect(forecasts(network).filter((r) => r.url.includes("/v1/forecast"))).toHaveLength(1);
});

test("une fiche ou la prévision qui manque n'efface pas le reste", async ({ page, network }) => {
  await openList(page);
  network.down.add("osm");
  await compare(page, [LAUTARET, GR54]);
  await expect(section(page).getByRole("alert")).toContainText(`Fiche non reçue pour : ${GR54}`);
  await expect(line(page, "Distance de l’itinéraire").nth(1)).toHaveText("fiche non reçue");
  await expect(line(page, "Distance de l’itinéraire").nth(0)).toContainText("13");
  network.down.add("weather");
  await section(page).getByRole("button", { name: "Demander la météo au point haut" }).click();
  await expect(line(page, "Température").nth(0)).toHaveText("prévision non reçue");
  await expect(line(page, "Température").nth(1)).toHaveText("fiche non reçue");
  network.down.delete("osm");
  await section(page).getByRole("button", { name: "Redemander les fiches manquantes" }).click();
  await expect(line(page, "Distance de l’itinéraire").nth(1)).toContainText("annoncée par la source");
  await expect(section(page).getByRole("alert")).toHaveCount(0);
});

test("un tracé incomplet : la réserve est écrite dans sa colonne", async ({ page }) => {
  await openList(page);
  // La fiche enregistrée, donnée comme coupée et trouée, à la forme du relais.
  const read = (name: string): unknown => JSON.parse(readFileSync(fixture(`routes/${name}.json`), "utf8"));
  const sheet = { ...parseC2cRoute(read("c2c-itineraire"), read("c2c-historique")), cut: true, gaps: true };
  await page.route(/\/api\/itineraires\/c2c\?id=845733/, (route) => route.fulfill({ json: { status: "ok", route: sheet } }));
  await compare(page, [LAUTARET, SANS_TRACE]);
  await section(page).getByRole("button", { name: "Demander la météo au point haut" }).click();
  for (const label of ["Point haut lu sur le relief", "Température", "Neige au sol à 12 h (modèle)"]) {
    await expect(line(page, label).nth(0)).toContainText("point haut peut être ailleurs");
  }
});

test("redemander des fiches efface la météo déjà reçue", async ({ page, network }) => {
  await openList(page);
  network.down.add("osm");
  await compare(page, [LAUTARET, GR54]);
  await section(page).getByRole("button", { name: "Demander la météo au point haut" }).click();
  await expect(line(page, "Température").nth(0)).toContainText("°C");
  network.down.delete("osm");
  await section(page).getByRole("button", { name: "Redemander les fiches manquantes" }).click();
  await expect(table(page).getByRole("rowheader", { name: "Température" })).toHaveCount(0);
  await expect(section(page)).toContainText("redemande la météo");
});

test("un itinéraire coché puis masqué par un filtre se décoche quand même", async ({ page }) => {
  await openList(page);
  await box(page, LAUTARET).check();
  await section(page).getByRole("button", { name: "Filtrer les résultats" }).click();
  await section(page).getByRole("spinbutton", { name: "Dénivelé positif minimum (m)" }).fill("1500");
  await expect(box(page, LAUTARET)).toHaveCount(0);
  await section(page).getByRole("button", { name: `Décocher : ${LAUTARET}` }).click();
  await expect(section(page).getByRole("button", { name: "Comparer" })).toHaveCount(0);
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true });

  test("le bouton « Comparer » reste à portée pendant qu'on coche", async ({ page }) => {
    await openList(page);
    const free = list(page).getByRole("checkbox").and(page.locator(":not(:checked)"));
    await free.first().check();
    // Tout en bas de la liste : le bouton doit avoir suivi.
    await free.last().check();
    await expect.poll(() => isUncovered(section(page).getByRole("button", { name: "Comparer ces 2 itinéraires" }))).toBe(true);
  });

  test("seul le tableau défile de côté, les intitulés restent en place", async ({ page }) => {
    await openList(page);
    await compare(page, [LAUTARET, GR54, SANS_TRACE]);
    const scroller = section(page).getByRole("region", { name: "Itinéraires côte à côte" });
    const head = table(page).getByRole("rowheader", { name: "Source", exact: true });
    await head.scrollIntoViewIfNeeded();
    const before = (await head.boundingBox())!.x;
    const moved = await scroller.evaluate((el) => {
      el.scrollLeft = 200;
      return el.scrollLeft;
    });
    expect(moved).toBeGreaterThan(100);
    expect((await head.boundingBox())!.x).toBeCloseTo(before, 0);
    const overflow = await page.getByRole("tabpanel").evaluate((el) => ({ panel: el.scrollWidth - el.clientWidth, page: document.documentElement.scrollWidth - window.innerWidth }));
    expect(overflow).toEqual({ panel: 0, page: 0 });
  });
});

for (const [width, height] of [[1440, 900], [375, 812]] as const) {
  test(`à l'ouverture, le tableau commence dans la fenêtre, la météo vient après (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openList(page);
    await compare(page, [LAUTARET, SANS_TRACE]);
    await expect(table(page).getByRole("row").nth(1)).toBeInViewport();
    // Le titre n'est pas caché sous les onglets ou la poignée du panneau.
    const covered = await section(page).getByRole("heading", { name: "Comparer les itinéraires" }).evaluate((el) => {
      const box = el.getBoundingClientRect();
      return !el.contains(document.elementFromPoint(box.x + 4, box.y + box.height / 2));
    });
    expect(covered).toBe(false);
    const ask = section(page).getByRole("button", { name: "Demander la météo au point haut" });
    expect((await ask.boundingBox())!.y).toBeGreaterThan((await table(page).boundingBox())!.y);
  });
}
