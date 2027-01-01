import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { day, seed, stored } from "./carnet-support";
import { expect, fixture, test } from "./support";

const GPX = readFileSync(fixture("montee-fictive.gpx"), "utf8");
const NO_ALTITUDE = GPX.replace(/<ele>\d+<\/ele>/g, "");
const points = [
  { id: "ajout-1", index: 1, name: "Cabane fictive", origin: "ajout" },
  { id: "ajout-2", index: 3, name: "Replat fictif", origin: "ajout" },
];
const outing = (more: { days?: string; text?: string | null; checkpoints?: object[]; nights?: string[]; dayStarts?: string[]; start?: string } = {}) => {
  const { days = "3", text = GPX, checkpoints = points, nights = [], dayStarts = [], start = "" } = more;
  return {
    version: 1, id: "n1", savedAt: "2026-12-31T08:00:00.000Z", title: "Sortie fictive", status: "preparation",
    main: text && { fileName: "montee.gpx", text, demo: false },
    details: { area: "Massif fictif", date: day(3), days, participants: [], checks: {} },
    timing: { start, pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
    checkpoints, nights, dayStarts,
    prep: { place: { kind: "gpx", name: "Montée fictive", where: "", lat: 45, lng: 6, zoom: 12, source: "gpx", url: null } },
  };
};

type Kept = { nights: string[]; dayStarts: string[]; timing: { start: string }; checkpoints: { id: string }[] };
const kept = async (page: Page) => (await stored(page))[0] as unknown as Kept;

async function open(page: Page, saved: object, step = "repli") {
  await seed(page, [saved]);
  await page.goto(`/fr/preparer/${step}?sortie=n1`);
}
const stages = (page: Page) => page.getByRole("region", { name: "Étapes par jour" }).filter({ visible: true });
const night = (page: Page, name: string) => stages(page).getByRole("checkbox", { name: new RegExp(name) });
const dayStart = (page: Page, n: number) => stages(page).getByLabel(`Heure de départ du jour ${n}`);
const rows = (page: Page) => stages(page).locator("tbody tr");
const sun = (page: Page) => page.getByTestId("daylight").filter({ visible: true });
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include(".prep-horaire").analyze()).violations).toEqual([]);
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });

test("cocher les nuits, noter les départs, soleil qui suit, puis recharger et Relire", async ({ page }) => {
  await open(page, outing());
  await expect(stages(page)).toContainText("AlpiSafe ne sait pas si on peut y dormir");
  await expect(stages(page)).toContainText("3 jours notés, 0 nuit choisie : il en faut 2");
  await expect(rows(page)).toHaveCount(0);
  await expect(stages(page).getByRole("status")).toContainText("il en faut 2");
  await expect(page.getByLabel("Heure limite", { exact: true })).toHaveAccessibleDescription("Sur plusieurs jours, cette heure n’est pas comparée à l’horaire.");
  await expect(sun(page)).not.toContainText("au point Cabane fictive");

  await night(page, "Cabane fictive").focus();
  await page.keyboard.press("Space");
  await expect(night(page, "Cabane fictive")).toBeFocused();
  await expect(stages(page)).toContainText("1 nuit choisie");
  await night(page, "Replat fictif").check();
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).first()).toContainText("à Cabane fictive");
  await expect(sun(page)).toContainText("au point Cabane fictive");
  await expect(sun(page)).toContainText("au point Replat fictif");

  await dayStart(page, 1).fill("07:00");
  await expect(page.getByLabel("Heure de départ", { exact: true })).toHaveValue("07:00");
  await dayStart(page, 2).fill("23:30");
  await expect(sun(page)).toContainText("Jour 2 : départ noté après la fin du crépuscule civil");
  await dayStart(page, 2).fill("08:00");
  await expect(sun(page)).not.toContainText("Jour 2 :");
  await expect(stages(page).getByRole("listitem").nth(1)).toContainText(/Arrivée estimée \d|Arrivée estimée entre|Arrivée estimée vers/);
  await axe(page);
  await expect.poll(async () => (await kept(page)).dayStarts).toEqual(["07:00", "08:00"]);

  await page.reload();
  await expect(night(page, "Cabane fictive")).toBeChecked();
  await expect(dayStart(page, 2)).toHaveValue("08:00");

  await step(page, "Relire").click();
  const filled = page.getByRole("region", { name: "Renseigné" });
  await expect(filled).toContainText("De Départ à Cabane fictive");
  await expect(filled).toContainText("à Cabane fictive. Départ 7 h 00. Arrivée estimée");
  await expect(filled).toContainText("Jour 2");
  await expect(filled).toContainText("Chaque journée est comptée à part");
});

test("retirer le point qui porte une nuit le dit", async ({ page }) => {
  await open(page, outing({ nights: ["ajout-1", "ajout-2"] }));
  await page.getByRole("button", { name: "Retirer Cabane fictive" }).click();
  const said = page.getByRole("status").filter({ hasText: "La nuit notée à « Cabane fictive » est retirée avec ce point." });
  await expect(said).toBeFocused();
  await expect(said).toBeInViewport();
  await expect(night(page, "Cabane fictive")).toHaveCount(0);
  await expect(stages(page)).toContainText("1 nuit choisie");
  await expect.poll(async () => (await kept(page)).nights).toEqual(["ajout-2"]);
});

test("un départ du jour 1, lu et écrit des deux côtés ; l'ancienne heure n'est pas réécrite à l'ouverture", async ({ page }) => {
  await open(page, outing({ start: "07:00", dayStarts: ["05:30"] }), "organisation");
  const start = page.getByLabel("Heure de départ", { exact: true }).filter({ visible: true });
  await expect(start).toHaveValue("05:30");
  await expect(page.getByText("Sur plusieurs jours, c’est le départ du jour 1.")).toBeVisible();
  expect((await kept(page)).timing.start).toBe("07:00");

  await start.fill("06:15");
  await step(page, "Repli").click();
  await expect(dayStart(page, 1)).toHaveValue("06:15");
  await dayStart(page, 1).fill("06:45");
  await step(page, "Organisation").click();
  await expect(start).toHaveValue("06:45");
  await expect.poll(async () => { const { timing, dayStarts } = await kept(page); return [timing.start, dayStarts[0]]; }).toEqual(["06:45", "06:45"]);
});

test("trop de nuits pour les jours : la phrase le dit, et rien n'est perdu", async ({ page }) => {
  await open(page, outing({ days: "2", nights: ["ajout-1", "ajout-2"] }));
  await expect(stages(page).getByRole("status")).toContainText("2 jours notés, 2 nuits choisies : il en faut 1");
  await expect(stages(page)).not.toContainText("décoches-en");
  await expect(rows(page)).toHaveCount(0);
  await expect(stages(page).getByRole("listitem")).toHaveCount(2);
  await expect(stages(page).getByRole("listitem").first()).toContainText("Arrivée : départ non noté");
  await night(page, "Replat fictif").uncheck();
  await expect(rows(page)).toHaveCount(2);
  await expect(stages(page)).toContainText("1 nuit choisie : décoches-en une");
});

test("un seul jour : pas de bloc", async ({ page }) => {
  await open(page, outing({ days: "", nights: ["ajout-1"], dayStarts: ["05:00", "06:00"] }));
  await expect(page.getByRole("heading", { name: "Points de passage" })).toBeVisible();
  await expect(stages(page)).toHaveCount(0);
  await expect(sun(page)).not.toContainText("Jour 1");
});

test("sans point de passage, le bloc le dit", async ({ page }) => {
  await open(page, outing({ checkpoints: [] }));
  await expect(stages(page)).toContainText("Aucun point de passage pour une nuit");
  await expect(stages(page).getByRole("checkbox")).toHaveCount(0);
  await axe(page);
});

for (const [name, text] of [["sans trace", null], ["sans altitude", NO_ALTITUDE]] as const) {
  test(`${name} : pas de bloc`, async ({ page }) => {
    await open(page, outing({ text, nights: ["ajout-1"] }));
    await expect(page.getByText(/pas d’horaire/)).toBeVisible();
    await expect(stages(page)).toHaveCount(0);
  });
}

test.describe("téléphone", () => {
  test.use({ viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true });

  test("cocher au doigt, sans débordement, le retrait reste à l'écran", async ({ page }) => {
    await open(page, outing());
    await night(page, "Cabane fictive").tap();
    await night(page, "Replat fictif").tap();
    await expect(rows(page)).toHaveCount(3);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Retirer Replat fictif" }).tap();
    await expect(page.getByRole("status").filter({ hasText: "est retirée avec ce point" })).toBeInViewport();
  });
});
