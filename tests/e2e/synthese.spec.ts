import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, goToStep, importTrack, openMap, openSearch, test, type Network } from "./support";

const synthesis = (page: Page) => page.getByTestId("synthesis");
const line = (page: Page, id: string) => page.getByTestId(`synthesis-${id}`);
const gather = (page: Page) => synthesis(page).getByRole("button", { name: "Rassembler les infos" });
const sentOut = (network: Network) => network.requests.filter((r) => /open-meteo\.com\/v1\/forecast|\/api\/avalanche|\/api\/webcams/.test(r.url));

const toggle = (page: Page) => synthesis(page).getByRole("button", { name: /^Synthèse de la sortie/ });
const openSynthesis = async (page: Page) => {
  await toggle(page).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
};

async function openPrepare(page: Page) {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await openSynthesis(page);
}

test("sans trace, pas de synthèse ; avec une trace, rien n'est chargé ni envoyé avant le clic", async ({ page, network }) => {
  await openMap(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(synthesis(page)).toHaveCount(0);

  await page.getByRole("tab", { name: "Sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(synthesis(page)).toBeVisible();
  await expect(toggle(page)).toContainText("rubriques non chargées");
  await openSynthesis(page);
  for (const id of ["weather", "avalanche", "webcams"]) await expect(line(page, id)).toContainText("Non chargé");
  await expect(line(page, "huts")).toContainText("Aucun refuge ajouté");
  await expect(synthesis(page).getByText("Rien ne part avant ton clic", { exact: false })).toBeVisible();
  await expect(synthesis(page).getByText("hauteur de neige mesurée", { exact: false })).toBeVisible();
  await expect(synthesis(page).getByText("À vérifier par toi")).toBeVisible();
  await page.waitForTimeout(600);
  expect(sentOut(network)).toEqual([]);
});

test("rassembler les infos : chaque rubrique dit sa source, sa date, et ce qu'elle ne trouve pas", async ({ page, network }) => {
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await expect(gather(page)).toBeEnabled();
  await gather(page).click();

  await expect(line(page, "weather")).toContainText("Prévision du point 45.0000, 6.0000");
  await expect(line(page, "weather")).toContainText("Derniers calculs des modèles");
  await expect(line(page, "weather")).toContainText("Open-Meteo");

  const avalanche = line(page, "avalanche");
  await expect(avalanche).toContainText("Météo-France : Belledonne");
  await expect(avalanche).toContainText("Risque 3 sur 5");
  await expect(avalanche).toContainText("Diffusé le");
  await expect(avalanche).toContainText("Valable jusqu’au");
  await expect(avalanche).toContainText("Orientations citées par le bulletin : N, NE, NO");
  await expect(avalanche).toContainText("Ta trace va de 1000 à 1600 m");
  await expect(avalanche).toContainText("À croiser toi-même");
  // Le bulletin suisse ne couvre pas ce point : le dire, jamais le combler.
  await expect(avalanche).toContainText("SLF : aucun bulletin pour ce point");
  await expect(avalanche).not.toContainText(/\bsûr\b|feu vert/i);

  await expect(line(page, "webcams")).toContainText("Windy");
  await expect(line(page, "webcams")).not.toContainText("Non chargé");

  const forecasts = network.requests.filter((r) => r.url.includes("/v1/forecast") && !new URL(r.url).searchParams.get("models")?.includes(","));
  expect(forecasts).toHaveLength(1);
  expect(Object.fromEntries(new URL(forecasts[0].url).searchParams)).toMatchObject({ latitude: "45.0000", longitude: "6.0000" });
});

test("bulletin périmé : dit périmé, sans reprendre le niveau", async ({ page, network }) => {
  network.down.add("bra-expired");
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await gather(page).click();
  await expect(line(page, "avalanche")).toContainText("Bulletin périmé");
  await expect(line(page, "avalanche")).not.toContainText("Risque 3 sur 5");
  await expect(line(page, "avalanche").getByText("Périmé", { exact: true })).toBeVisible();
});

test("récits : un lien de recherche camptocamp, aucun récit recopié ni date inventée", async ({ page }) => {
  await openPrepare(page);
  const stories = line(page, "stories");
  await expect(stories.getByRole("link", { name: /camptocamp/ })).toHaveAttribute("href", /^https:\/\/www\.camptocamp\.org\//);
  await expect(stories).toContainText("ne recopie aucun récit");
  await expect(stories).toContainText("Lien seulement");
});

test("une recherche de webcams faite ailleurs ne s'affiche pas comme celle du départ de la trace", async ({ page }) => {
  await openPrepare(page);
  await openSearch(page, "Webcams");
  await page.getByRole("region", { name: "Webcams" }).getByRole("button", { name: "Voir les webcams autour du centre" }).click();
  await expect(page.getByRole("region", { name: "Webcams" }).getByText("demande du", { exact: false })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(line(page, "webcams")).toContainText("Non chargé");
});

test("la synthèse est accessible, boutons de 44 px au moins", async ({ page }) => {
  await openPrepare(page);
  const box = await gather(page).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  // Le contraste se mesure une fois les apparitions en fondu finies : au milieu, le texte est encore à demi transparent.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  const results = await new AxeBuilder({ page }).include("[data-testid=synthesis]").analyze();
  expect(results.violations).toEqual([]);
});

test("fermée par défaut, la synthèse laisse la barre d'étapes dans le premier écran ; elle s'ouvre au clavier et reste ouverte d'une étape à l'autre", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(gather(page)).toBeHidden();

  await toggle(page).focus();
  await page.keyboard.press("Enter");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(gather(page)).toBeVisible();
  await goToStep(page, "Itinéraire");
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(gather(page)).toBeVisible();
});

for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`la barre d'étapes reste sous 55 % de la fenêtre à ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
    const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
    await expect(bar).toBeVisible();
    expect((await bar.boundingBox())!.y).toBeLessThan(size.height * 0.55);
    expect((await toggle(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}
