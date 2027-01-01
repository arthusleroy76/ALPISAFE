import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, type Network } from "./support";

const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const gpx = (elevations: (number | null)[]) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Trace fictive</name><trkseg>${elevations
    .map((ele, i) => `<trkpt lat="${45 + i * 0.009}" lon="6">${ele === null ? "" : `<ele>${ele}</ele>`}</trkpt>`)
    .join("")}</trkseg></trk></gpx>`;
/** Cinq points pour trois étages : la demande ne doit pas emporter la trace. */
const TRACE = [1500, 1800, 2400, 2900, 3336];
const pastRequests = (network: Network) => network.requests.filter((r) => r.url.includes("past_days=13"));
const fold = (page: Page) => page.locator("summary", { hasText: "Les 14 derniers jours, d’après le modèle" });
const block = (page: Page) => page.getByTestId("past-days");
const ask = (page: Page) => block(page).getByRole("button", { name: "Voir les 14 derniers jours" }).click();

async function meteoWithTrace(page: Page, elevations: (number | null)[] = TRACE) {
  await page.goto("/fr/preparer");
  await page.locator('input[type="file"]').setInputFiles({ name: "trace-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(elevations)) });
  await expect(page).toHaveURL(/\?sortie=/);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(tomorrow());
  await expect(saved(page)).toBeVisible();
  await step(page, "Météo").click();
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toBeVisible();
}

for (const width of [412, 768, 1280]) {
  test(`à ${width} px : rien avant le clic, puis les 14 jours aux altitudes de la trace`, async ({ page, network }) => {
    // Sans le fondu d’entrée de la page, qu’axe mesurerait à mi-course.
    await page.emulateMedia({ reducedMotion: "reduce" });
    // La préparation se fait en grand : sur téléphone, le menu des étapes est replié.
    await meteoWithTrace(page);
    await page.setViewportSize({ width, height: 900 });
    await expect(block(page)).toHaveCount(0);
    await fold(page).click();
    await expect(block(page).getByText("des points de ta trace partent", { exact: false })).toContainText("45.0000, 6.0000");
    expect(pastRequests(network)).toEqual([]);

    await ask(page);
    await expect(block(page).getByRole("listitem").filter({ hasText: "mini" })).toHaveCount(14);
    expect(pastRequests(network)).toHaveLength(1);
    const url = new URL(pastRequests(network)[0].url);
    expect(url.searchParams.get("elevation")).toBe("1500,2400,3336");
    expect(url.searchParams.get("latitude")!.split(",")).toHaveLength(3);
    expect(url.searchParams.get("past_days")).toBe("13");
    expect(pastRequests(network)[0].method).toBe("GET");

    await expect(block(page)).toContainText(/Dernière chute d’après le modèle : 9 cm du .+ au .+\./);
    await expect(block(page)).toContainText("Calcul d’un modèle, pas une mesure.");
    await expect(block(page)).toContainText("Open-Meteo (CC BY 4.0)");
    await expect(block(page).getByRole("heading", { level: 3, name: /Jour par jour à 3 336 m/ })).toBeVisible();

    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await block(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).include("[data-testid=past-days]").analyze()).violations).toEqual([]);
  });
}

test("lire la prévision et changer de jour gardent le résultat, sans autre demande", async ({ page, network }) => {
  await meteoWithTrace(page);
  await fold(page).click();
  await ask(page);
  await expect(block(page)).toContainText("Dernière chute");

  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(block(page)).toContainText("Dernière chute");
  await page.locator(".prep-days label").nth(3).click();
  await expect(block(page)).toContainText("Dernière chute");
  expect(pastRequests(network)).toHaveLength(1);
});

for (const [down, message] of [["weather-busy", "Trop de demandes au service météo"], ["weather", "Les derniers jours n’ont pas pu être lus. Rien n’est affiché à la place."]] as const) {
  test(`${down === "weather" ? "panne" : "429"} : le message, aucune valeur`, async ({ page, network }) => {
    await meteoWithTrace(page);
    await fold(page).click();
    network.down.add(down);
    await ask(page);
    await expect(block(page).getByRole("alert")).toContainText(message);
    await expect(block(page).getByRole("listitem")).toHaveCount(0);
    await expect(block(page)).not.toContainText("Dernière chute");
  });
}

for (const [name, elevations] of [["sans altitude", [null, null, null]], ["trop plate", [1500, 1550, 1600]]] as const) {
  test(`trace ${name} : pas de bloc`, async ({ page }) => {
    await meteoWithTrace(page, [...elevations]);
    await expect(page.getByRole("region", { name: "Au point haut de ta trace" })).toBeVisible();
    await expect(fold(page)).toHaveCount(0);
  });
}
