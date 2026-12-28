import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, importTrack, openMap, searchZone, settled, test } from "./support";

const file = (name: string) => readFileSync(`tests/fixtures/traces/${name}`, "utf8");
const headers = { "access-control-allow-origin": "*" };

/** geo.admin.ch simulé ; `down` : la demande rejette, comme une coupure du réseau. */
async function swiss(page: Page, down: ReadonlySet<"list" | "closures"> = new Set()) {
  const asked: URL[] = [];
  await page.route("https://api3.geo.admin.ch/**", (route) => {
    const url = new URL(route.request().url());
    asked.push(url);
    const layers = url.searchParams.get("layers") ?? "";
    if (url.pathname.endsWith("/legend")) return route.fulfill({ headers, body: file("swiss-legend.html"), contentType: "text/html" });
    if (url.pathname.endsWith("/identify")) {
      const closures = layers.includes("sperrungen");
      if (down.has(closures ? "closures" : "list")) return route.abort();
      return route.fulfill({ headers, body: file(closures ? "swiss-closures.json" : "swiss-list.json"), contentType: "application/json" });
    }
    return route.fulfill({ headers, body: file("swiss-feature.json"), contentType: "application/json" });
  });
  return asked;
}

async function openSwissTrack(page: Page) {
  await openMap(page);
  await importTrack(page, "traces/trace-suisse.gpx");
}

const closuresToggle = (page: Page) => page.getByRole("button", { name: "Fermetures et déviations (Suisse)" });
const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });

async function noAxeViolation(page: Page) {
  await settled(page);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
}

test("trace en Suisse : rien ne part sans clic, puis le texte entier des signalements proches", async ({ page, network }) => {
  const asked = await swiss(page);
  await openSwissTrack(page);
  await closuresToggle(page).click();
  const button = page.getByRole("button", { name: "Chercher les signalements" });
  await expect(button).toBeVisible();
  expect(asked).toEqual([]);
  await button.click();
  const block = page.locator(".closures");
  await expect(block.getByRole("status")).toHaveText("1 signalement à moins de 100 m de la ligne de ce tracé.");
  await expect(button).toBeFocused();
  await expect(block).toContainText("La partie du tracé hors de Suisse et du Liechtenstein n’est pas couverte.");
  await expect(block).toContainText("La gorge de Choleren n'est pas accessible en hiver.");
  await expect(block).toContainText("jusqu'au printemps");
  await expect(block).toContainText("lue le");
  await expect(block.getByRole("link", { name: /Voir sur map\.geo\.admin\.ch/ }).first()).toHaveAttribute("href", /sperrungen_umleitungen=2123406/);
  await expect(block.getByText("2 autres signalements dans le rectangle du tracé, à plus de 100 m")).toBeVisible();
  expect((await block.getByText("Texte allemand d’origine").first().boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(block.getByRole("heading", { level: 3, name: "Adelboden: Cholerenschlucht" })).toBeVisible();
  await noAxeViolation(page);
  // Replié puis rouvert : la réponse est là, rien ne repart.
  await closuresToggle(page).click();
  await closuresToggle(page).click();
  await expect(block.getByRole("status")).toContainText("1 signalement");
  expect(asked.map((url) => url.searchParams.get("geometry"))).toHaveLength(1);
  expect(network.unexpected).toEqual([]);
});

test("trace en Suisse, réseau coupé : l'échec est dit, jamais « aucune fermeture »", async ({ page }) => {
  await swiss(page, new Set(["closures"]));
  await openSwissTrack(page);
  await closuresToggle(page).click();
  await page.getByRole("button", { name: "Chercher les signalements" }).click();
  await expect(page.locator(".closures").getByRole("alert")).toContainText("les signalements n’ont pas été lus");
  await expect(page.locator(".closures").getByRole("status")).toHaveText("");
  await expect(page.locator(".closures")).not.toContainText("Aucun signalement");
});

test("trace hors de Suisse : pas de bloc des fermetures", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByRole("button", { name: "Zones protégées" })).toBeVisible();
  await expect(closuresToggle(page)).toHaveCount(0);
});

test("trace à Chamonix : dans le rectangle suisse, mais pas en Suisse, donc pas de bloc des fermetures", async ({ page }) => {
  const asked = await swiss(page);
  await openMap(page);
  await importTrack(page, "traces/trace-chamonix.gpx");
  await expect(page.getByRole("button", { name: "Zones protégées" })).toBeVisible();
  await expect(closuresToggle(page)).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("« Préparer » dit à qui part le rectangle avant la recherche", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("près de la Suisse, France comprise, aussi à geo.admin.ch")).toBeVisible();
});

test("La Suisse à pied dans la zone : liste sans tracé, puis fiche officielle datée avec sa longueur", async ({ page }) => {
  const asked = await swiss(page);
  await openSwissTrack(page);
  await searchZone(page);
  const list = section(page).getByRole("list", { name: "Itinéraires trouvés" });
  const row = list.getByRole("button").filter({ hasText: "5-Seenweg Zermatt" });
  await expect(row).toContainText("La Suisse à pied");
  await expect(row).toContainText("dans la zone cherchée");
  expect(asked.map((url) => url.searchParams.get("returnGeometry"))).toEqual(["false"]);
  await row.click();
  const card = section(page).getByRole("article");
  await expect(card).toContainText("Tracé officiel publié par l'OFROU");
  await expect(card).toContainText("Couche à jour au 25 février 2026");
  await expect(card).toContainText("calculée sur le tracé reçu");
  await expect(card).toContainText("Calculée à plat sur la ligne reçue");
  await expect(card.getByRole("heading", { name: "Fermetures et déviations (Suisse)" })).toBeVisible();
  await expect(card.getByRole("link", { name: "© OFROU, canton, SuisseMobile (Opendata BY)" })).toBeVisible();
  await noAxeViolation(page);
});

test("geo.admin.ch coupé : la liste dit ce qui manque et garde les autres sources", async ({ page }) => {
  await swiss(page, new Set(["list"]));
  await openSwissTrack(page);
  await searchZone(page);
  await expect(section(page).getByText("les itinéraires de La Suisse à pied manquent à la liste")).toBeVisible();
  await expect(section(page).getByRole("list", { name: "Itinéraires trouvés" })).toContainText("GR 54");
});

test("zone chargée : copies masquées et coupes dites, dans l'Explorer et dans « Préparer »", async ({ page }) => {
  await page.route("https://api3.geo.admin.ch/**", (route) => route.fulfill({ headers, json: { results: Array.from({ length: 60 }, (_, i) => ({ featureId: `${i + 1}.00`, properties: { chmobil_title: `Itinéraire inventé ${i + 1}` } })) } }));
  const way = (id: number, source?: string) => ({ type: "way", id, tags: { "piste:type": "skitour", ...(source ? { source } : {}) }, geometry: [{ lat: 46.02, lon: 7.75 }, { lat: 46.021, lon: 7.75 }] });
  await page.route("**/api/osm?**", (route) => route.fulfill({ json: { status: "ok", data: { elements: [...Array.from({ length: 60 }, (_, i) => way(i + 1)), way(999, "camptocamp.org")] } } }));
  await openSwissTrack(page);
  await searchZone(page);
  await expect(section(page).getByText("il y en a plus que la liste n’en montre")).toBeVisible();
  await expect(section(page).getByText("60 itinéraires dans la zone, seuls 50 sont dans la liste")).toBeVisible();
  await expect(section(page).getByText("1 tracé OpenStreetMap recopié de camptocamp est masqué.")).toBeVisible();

  await page.goto("/fr/preparer");
  await expect(page.getByText("Autour d’un point : un rectangle part à")).toBeVisible();
  await page.getByRole("button", { name: "Alpes valaisannes" }).click();
  await page.getByRole("button", { name: /^Itinéraires autour de/ }).click();
  await expect(page.getByText("60 itinéraires dans la zone, 50 reçus.")).toBeVisible();
  await expect(page.getByText("il y en a plus que la liste n’en montre")).toBeVisible();
  await expect(page.getByText("1 tracé OpenStreetMap recopié de camptocamp est masqué.")).toBeVisible();
});

test("filtre de longueur : les tracés mesurés sont filtrés, les autres comptés à part", async ({ page }) => {
  await page.route("**/api/osm?**", (route) => route.fulfill({ json: { status: "ok", data: JSON.parse(file("overpass-ways.json")) } }));
  await openMap(page);
  await searchZone(page);
  const list = section(page).getByRole("list", { name: "Itinéraires trouvés" });
  await expect(list).toContainText("Via Ferrata des Evettes");
  await expect(list).toContainText("pour ce seul chemin");
  await expect(section(page).getByText("Calculée à plat sur la ligne reçue")).toBeVisible();
  await expect(section(page).getByText("1 tracé OpenStreetMap recopié de camptocamp est masqué.")).toBeVisible();
  await section(page).getByRole("button", { name: /Filtrer les résultats/ }).click();
  await section(page).getByRole("spinbutton", { name: "Longueur maximum (km)" }).fill("0.1");
  await expect(section(page).getByText("Via Ferrata des Evettes")).toHaveCount(0);
  await expect(section(page).getByRole("checkbox", { name: /sans longueur dans la liste reçue/ })).toBeVisible();
});
