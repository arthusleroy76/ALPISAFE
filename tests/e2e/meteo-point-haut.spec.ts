import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Network } from "./support";

const tomorrow = () => {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const gpx = (elevations: (number | null)[], lat = 45, lon = 6) =>
  `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Trace fictive</name><trkseg>${elevations
    .map((ele, i) => `<trkpt lat="${lat + i * 0.009}" lon="${lon}">${ele === null ? "" : `<ele>${ele}</ele>`}</trkpt>`)
    .join("")}</trkseg></trk></gpx>`;
const grouped = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com/v1/forecast") && new URL(r.url).searchParams.get("latitude")!.includes(","));
const block = (page: Page) => page.getByRole("region", { name: "Au point haut de ta trace" });

async function meteoWithTrace(page: Page, elevations: (number | null)[]) {
  await page.goto("/fr/preparer");
  await page.locator('input[type="file"]').setInputFiles({ name: "trace-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx(elevations)) });
  await expect(page).toHaveURL(/\?sortie=/);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(tomorrow());
  await expect(saved(page)).toBeVisible();
  await step(page, "Météo").click();
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toBeVisible();
}

test("trace avec altitudes : l'écart est dit avant la lecture, puis les valeurs du point haut se gardent", async ({ page, network }) => {
  // Sans le fondu d’entrée de la page, qu’axe mesurerait à mi-course.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await meteoWithTrace(page, [1500, 2400, 3336]);
  await expect(block(page)).toContainText("Le point haut de ta trace est à 3 336 m");
  await expect(page.getByText("des points de ta trace partent aussi chez Open-Meteo", { exact: false })).toContainText("45.0180, 6.0000");
  expect(grouped(network)).toEqual([]);

  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(block(page)).toContainText("La prévision du lieu vaut à 3 135 m. Le point haut de ta trace est à 3 336 m : 201 m plus haut.");
  const values = block(page).getByTestId("point-haut");
  await expect(values).toContainText("Indice de refroidissement éolien (calculé, sans unité)");
  await expect(values).toContainText("Point bas, 1 500 m");
  // Sans heure de départ, aucun passage n’est estimé.
  await expect(values).toContainText("Passage au point haut non estimé : valeurs du ");
  await expect(values).toContainText("De 18 h à 06 h 00, heure du lieu.");
  await expect(values).toContainText("Ce n’est pas une observation du regel. Vérifie la surface sur place.");
  await expect(values).toContainText("Aucun orage annoncé par ce modèle aux points lus.");
  await expect(values).toContainText("Un orage local peut n’être annoncé par aucun modèle.");
  await expect(values).not.toContainText(/\bsûre?s?\b|feu vert|favorable|bon regel/i);
  expect(grouped(network)).toHaveLength(1);
  expect(new URL(grouped(network)[0].url).searchParams.get("past_days")).toBe("1");

  await page.locator("summary", { hasText: "Heure par heure aux altitudes" }).click();
  await expect(page.getByRole("table", { name: /Prévision heure par heure à trois altitudes/ })).toBeVisible();
  expect(grouped(network)).toHaveLength(1);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);

  await expect(saved(page)).toBeVisible();
  await page.reload();
  await expect(block(page).getByTestId("point-haut")).toContainText("au point haut (3 336 m)");
  await step(page, "Relire").click();
  await expect(page.getByRole("region", { name: "Au point haut de ta trace" })).toContainText("La nuit d’avant");
});

test("départ le soir : passage à cheval sur minuit, deux jours datés et nuit arrêtée au passage", async ({ page }) => {
  await meteoWithTrace(page, [1500, 2400, 3336]);
  // À ski, les deux allures placent le passage au point haut de part et d’autre de minuit.
  await step(page, "Lieu et date").click();
  await page.getByLabel("Activité").selectOption("ski");
  await expect(saved(page)).toBeVisible();
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ").fill("19:00");
  await expect(saved(page)).toBeVisible();
  await step(page, "Météo").click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  const values = block(page).getByTestId("point-haut");
  await expect(values).toContainText("Ton passage estimé tombe autour de minuit");
  await expect(values.getByRole("heading", { name: /au point haut \(3 336 m\)/ })).toHaveCount(2);
  await expect(values).toContainText("De 18 h à 01 h 20, heure du lieu. Arrêtée à ton passage estimé.");
  await expect(values).toContainText("Pendant ta sortie estimée (19 h 00 à 1 h 20 le ");
  await expect(values).not.toContainText("Ton horaire a changé");

  // Une heure de départ qui sort le passage de minuit change les jours : la copie est dite périmée.
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ").fill("01:00");
  await expect(saved(page)).toBeVisible();
  await page.reload();
  await step(page, "Météo").click();
  await expect(block(page)).toContainText("relis la prévision");
});

test("panne des seuls étages : la prévision du lieu reste, la dernière copie aussi", async ({ page }) => {
  let down = true;
  await page.route("https://api.open-meteo.com/v1/forecast**", (route) =>
    (down && new URL(route.request().url()).searchParams.get("latitude")!.includes(",") ? route.abort() : route.fallback()));
  await meteoWithTrace(page, [1500, 2400, 3336]);
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(block(page).getByRole("alert")).toContainText("La lecture aux altitudes de la trace ne répond pas");
  await expect(block(page)).toContainText("Valeurs pas lues aux altitudes de la trace.");
  await expect(block(page).getByTestId("point-haut")).toHaveCount(0);

  down = false;
  await block(page).getByRole("button", { name: "Relire aux altitudes" }).click();
  await expect(block(page).getByTestId("point-haut")).toBeVisible();
  down = true;
  await block(page).getByRole("button", { name: "Relire aux altitudes" }).click();
  await expect(block(page).getByRole("alert")).toBeVisible();
  await expect(block(page).getByTestId("point-haut")).toContainText("Lu ");
});

test("un jour non couvert par la lecture aux altitudes ne laisse pas sa mention sur les autres", async ({ page }) => {
  // Les étages ne répondent que pour les douze prochaines heures : les jours suivants ne sont pas couverts.
  await page.route("https://api.open-meteo.com/v1/forecast**", (route) => {
    const url = new URL(route.request().url());
    if (!url.searchParams.get("latitude")!.includes(",")) return route.fallback();
    const time = Array.from({ length: 12 }, (_, i) => Math.floor(Date.now() / 3_600_000) * 3600 + i * 3600 - 12 * 3600);
    return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: url.searchParams.get("elevation")!.split(",").map(() => ({
      latitude: 45, longitude: 6, timezone: "Europe/Paris", hourly_units: { time: "unixtime", temperature_2m: "°C" }, hourly: { time, temperature_2m: time.map(() => -5) },
    })) });
  });
  await meteoWithTrace(page, [1500, 2400, 3336]);
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  const off = block(page).getByRole("alert").filter({ hasText: "ne couvre pas" });
  await expect(off).toBeVisible();
  await page.locator(".prep-days label").first().click();
  await expect(off).toHaveCount(0);
  await expect(block(page).getByTestId("point-haut")).toContainText("h sans valeur sur");
});

test("trace sans altitude : la prévision du lieu seule, avec l'altitude à laquelle elle vaut", async ({ page, network }) => {
  await meteoWithTrace(page, [null, null, null]);
  await expect(block(page)).toContainText("Ta trace n’a aucune altitude");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(block(page)).toContainText("La prévision vaut à 3 135 m");
  await expect(block(page).getByTestId("point-haut")).toHaveCount(0);
  expect(grouped(network)).toEqual([]);
});

for (const [what, path, lat, lon, title] of [
  ["AINEVA", "**/api/avalanche/it**", 46.3, 10.3, "AINEVA, Italie"],
  ["Val d’Aran", "**/api/avalanche/aran", 42.7, 0.8, "Val d’Aran"],
] as const) {
  test(`un bulletin ${what} lu à Conditions est gardé et se relit`, async ({ page }) => {
    const now = Date.now();
    await page.route(path, (route) => route.fulfill({ json: { status: "ok", receivedAt: now, bulletins: [{
      id: "fictif", publishedAt: now - 3_600_000, validFrom: now - 3_600_000, validTo: now + 48 * 3_600_000, nextUpdate: null, regions: ["Zone fictive"],
      attribution: [], ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day", elevation: "au-dessus de 2000 m" }], problems: [], sections: [],
      rings: [[[[-1, 41], [15, 41], [15, 48], [-1, 48], [-1, 41]]]],
    }] } }));
    await page.goto("/fr/preparer");
    await page.locator('input[type="file"]').setInputFiles({ name: "trace-fictive.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx([1500, 2400, 2900], lat, lon)) });
    await expect(page).toHaveURL(/\?sortie=/);
    await step(page, "Conditions").click();
    // La lecture passe par le bouton de l'étape : son libellé remplace celui de chaque source.
    await expect(page.getByLabel("Source du bulletin").locator("option").first()).toContainText(what, { timeout: 20_000 });
    await page.getByRole("region", { name: "Bulletin d’avalanche" }).getByRole("button", { name: "Lire le bulletin" }).click();
    await expect(page.getByRole("region", { name: "Bulletin d’avalanche" })).toContainText("Degré 2 sur 5");
    await expect(saved(page)).toBeVisible();
    await page.reload();
    await step(page, "Relire").click();
    const kept = page.getByRole("region", { name: "Bulletin d’avalanche" });
    await expect(kept.getByRole("heading", { name: title })).toBeVisible();
    await expect(kept).toContainText("Degré 2 sur 5 : limité");
    await expect(kept).toContainText("heure d’Europe centrale");
    await expect(kept).toContainText("licence CC BY 4.0");
  });
}
