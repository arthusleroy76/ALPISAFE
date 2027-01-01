import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { day, outing, seed, stored } from "./carnet-support";
import { expect, test, type Network } from "./support";

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="test"><trk><name>Trace fictive</name><trkseg>${[1500, 2400, 3336, 2400, 1600]
  .map((ele, i) => `<trkpt lat="${45 + i * 0.009}" lon="6"><ele>${ele}</ele></trkpt>`)
  .join("")}</trkseg></trk></gpx>`;
const points = [
  { id: "ajout-1", index: 1, name: "Cabane fictive", origin: "ajout" },
  { id: "ajout-2", index: 2, name: "Sommet fictif de la très longue arête du nord-est", origin: "ajout" },
];

function prepared({ start = "08:00", days = "", nights = [] as string[], dayStarts = [] as string[] } = {}) {
  return {
    ...outing({ id: "h1", title: "Sortie fictive", date: day(1), days, gpx: GPX }),
    timing: { start, pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
    checkpoints: points, nights, dayStarts,
  };
}

const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const passages = (page: Page) => page.getByRole("region", { name: "Aux heures de passage" }).filter({ visible: true });
const meteo = (network: Network) => network.requests.filter((r) => r.url.includes("api.open-meteo.com"));
const grouped = (network: Network) => meteo(network).filter((r) => new URL(r.url).searchParams.get("latitude")?.includes(","));
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

async function read(page: Page, saving = prepared()) {
  await seed(page, [saving]);
  await page.goto("/fr/preparer/meteo?sortie=h1");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(passages(page).getByRole("listitem").first()).toBeVisible();
}

test("une journée : chaque point à son heure, puis Relire et le papier, sans demande de plus", async ({ page, network }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await read(page);
  const lines = passages(page).getByRole("listitem");
  await expect(lines).toHaveCount(4);
  await expect(lines.first()).toContainText("Départ");
  await expect(lines.first()).toContainText("Départ noté : 8 h.");
  await expect(lines.first()).toContainText("Prévision de 8 h à 9 h.");
  await expect(lines.first()).toContainText("Lue au point bas de ta trace, à 1 500 m, la même altitude que ce point.");
  await expect(lines.first().getByRole("definition").first()).toHaveText("à −15 °C");
  await expect(lines.first().getByRole("term")).toHaveText(["Température", "Vent", "Rafales", "Précipitations", "Neige fraîche", "Orage"]);
  await expect(passages(page)).toContainText("Seules les heures de chaque passage sont lues, pas le temps entre deux points.");
  await expect(passages(page).getByText("cela ne dit pas qu’il n’y en aura pas")).toHaveCount(1);
  await expect(passages(page)).toContainText("Prévision lue ");
  await expect(lines.nth(2)).toContainText("Lue au point haut de ta trace, à 3 336 m, la même altitude que ce point.");
  await expect(passages(page)).toContainText("Heures estimées par AlpiSafe. Valeurs prévues par un modèle, pas mesurées.");
  await expect(passages(page)).toContainText("pas pour une crête, un couloir ou un versant");
  await expect(passages(page)).not.toContainText(/\bsûre?s?\b|feu vert|favorable|beau temps|au pire|CAPE/i);
  // La ligne du point haut donne l’heure de « Passage estimé au point haut ».
  const high = (await lines.nth(2).textContent())!.match(/Passage estimé (?:entre (.+?) et (.+?)|vers (.+?))\./)!;
  const block = page.getByRole("region", { name: "Au point haut de ta trace" });
  for (const clock of high.slice(1).filter(Boolean)) await expect(block.getByText(/Passage estimé au point haut/)).toContainText(clock);
  expect(grouped(network)).toHaveLength(1);
  expect((await new AxeBuilder({ page }).include(".passages").analyze()).violations).toEqual([]);

  await expect(saved(page)).toBeVisible();
  const asked = meteo(network).length;
  const first = await lines.allTextContents();
  await page.reload();
  await expect(passages(page).getByRole("listitem")).toHaveText(first);
  await step(page, "Relire").click();
  await expect(passages(page).getByRole("listitem")).toHaveText(first);
  await page.emulateMedia({ media: "print" });
  await expect(passages(page).getByRole("listitem")).toHaveText(first);
  await expect(passages(page)).toContainText("Pluie, neige et rafales portent sur l’heure écoulée.");
  await expect(passages(page).locator("details")).toBeHidden();
  expect(meteo(network)).toHaveLength(asked);
});

test("trois jours : un titre par jour, la nuit en deux lignes, le départ non noté le dit", async ({ page }) => {
  await read(page, prepared({ days: "3", nights: ["ajout-1", "ajout-2"], dayStarts: ["07:00", "06:00"] }));
  const block = passages(page);
  await expect(block.getByRole("heading", { level: 5 })).toHaveText([/^Jour 1, /, /^Jour 2, /, /^Jour 3, /]);
  await expect(block.getByRole("listitem")).toHaveCount(4);
  await expect(block.getByRole("listitem").nth(2)).toContainText("Départ · Cabane fictive");
  await expect(block.getByRole("listitem").nth(2)).toContainText("Départ noté : 6 h.");
  await expect(block).toContainText("Départ du jour 3 non noté : aucune heure pour ce jour.");
  await expect(block.getByRole("link", { name: "Noter le départ à l’étape « Repli »" })).toBeVisible();
});

test("départ modifié : les heures gardées sont à relire, dans Météo et dans Relire, puis suivent la nouvelle lecture", async ({ page, network }) => {
  await read(page);
  await expect(saved(page)).toBeVisible();
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ", { exact: true }).fill("09:00");
  await expect.poll(async () => (await stored(page) as unknown as { timing: { start: string } }[])[0].timing.start).toBe("09:00");
  await step(page, "Relire").click();
  await expect(passages(page)).toContainText("les heures de passage ne sont plus montrées");
  await expect(passages(page).getByRole("listitem")).toHaveCount(0);
  // La réponse est encore en mémoire : les heures suivent tout de suite, et le bloc dit de relire pour les garder.
  await step(page, "Météo").click();
  await expect(passages(page)).toContainText("Touche « Relire aux altitudes » pour garder ces passages avec la sortie.");
  await expect(passages(page).getByRole("listitem").first()).toContainText("Départ noté : 9 h.");
  // Sans elle, la copie d’un autre départ n’est plus montrée.
  await page.reload();
  await expect(passages(page)).toContainText("les heures de passage ne sont plus montrées");
  await expect(passages(page).getByRole("listitem")).toHaveCount(0);
  await page.getByRole("button", { name: "Relire aux altitudes" }).click();
  await expect(passages(page).getByRole("listitem").first()).toContainText("Départ noté : 9 h.");
  expect(grouped(network)).toHaveLength(2);
});

test("départ manquant : ce qui manque est dit, avec le lien vers l'étape", async ({ page }) => {
  await seed(page, [prepared({ start: "" })]);
  await page.goto("/fr/preparer/meteo?sortie=h1");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(passages(page)).toContainText("Pas d’heure de départ : aucune heure de passage.");
  await expect(passages(page).getByRole("listitem")).toHaveCount(0);
  await passages(page).getByRole("link", { name: "Noter le départ à l’étape « Repli »" }).click();
  await expect(page).toHaveURL(/\/fr\/preparer\/repli\?sortie=h1/);
});

test("pause impossible : « pas d’horaire » se dit aussi après rechargement et sur Relire", async ({ page }) => {
  await read(page);
  await expect(saved(page)).toBeVisible();
  await step(page, "Repli").click();
  await page.getByLabel("Pauses en tout (minutes)").fill("9999");
  await expect.poll(async () => (await stored(page) as unknown as { timing: { pause: string } }[])[0].timing.pause).toBe("9999");
  for (const path of ["meteo", "relire"]) {
    await page.goto(`/fr/preparer/${path}?sortie=h1`);
    await expect(passages(page)).toContainText("Pas d’horaire estimé : aucune heure de passage.");
    await expect(passages(page).getByRole("listitem")).toHaveCount(0);
  }
});

test("copie abîmée : Relire s’ouvre, sans les lignes", async ({ page }) => {
  await read(page);
  await expect(saved(page)).toBeVisible();
  const [copy] = await stored(page) as unknown as { prep: { top: { passages: { days: number } } } }[];
  copy.prep.top.passages.days = 1e10;
  await page.goto("/fr/sources");
  await seed(page, [copy]);
  await page.goto("/fr/preparer/relire?sortie=h1");
  await expect(passages(page)).toContainText("Pour voir les valeurs aux heures de passage, relis la prévision à l’étape Météo.");
  await expect(passages(page).getByRole("listitem")).toHaveCount(0);
});

test("sans réseau, Relire montre les mêmes lignes", async ({ page, context }) => {
  await read(page);
  await expect(saved(page)).toBeVisible();
  const first = await passages(page).getByRole("listitem").allTextContents();
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await context.setOffline(true);
  try {
    await page.goto("/fr/preparer/relire?sortie=h1");
    await expect(passages(page).getByRole("listitem")).toHaveText(first);
    await expect(passages(page).getByRole("link")).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

for (const width of [320, 412]) {
  test(`à ${width} px, aucun défilement horizontal`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await read(page, prepared({ days: "3", nights: ["ajout-1", "ajout-2"], dayStarts: ["07:00", "06:00", "06:00"] }));
    expect(await overflow(page)).toBe(0);
    await expect(saved(page)).toBeVisible();
    await page.goto("/fr/preparer/relire?sortie=h1");
    await expect(passages(page).getByRole("listitem").first()).toBeVisible();
    expect(await overflow(page)).toBe(0);
  });
}
