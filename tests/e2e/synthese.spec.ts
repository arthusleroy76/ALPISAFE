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
  await expect(synthesis(page).getByText("La neige sur ton itinéraire", { exact: false })).toBeVisible();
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
  await expect(avalanche).toContainText("Météo-France (BERA) : Belledonne");
  await expect(avalanche).toContainText("Degré 3 sur 5");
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

test("neige : les altitudes du bulletin à côté du départ, sans comparaison, et rien sans bulletin en cours", async ({ page, network }) => {
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await gather(page).click();
  await expect(line(page, "avalanche")).toContainText("Degré 3 sur 5");
  const snow = line(page, "snow");
  await snow.getByRole("button", { name: "Neige" }).click();
  // Le départ de la trace est en Oisans : le bulletin de Belledonne est dit tel, sans comparaison ni profil.
  await expect(snow).toContainText("Ton départ est dans le massif Oisans : les valeurs ci-dessous sont celles du massif Belledonne.");
  await expect(snow).not.toContainText("Ton départ est à");
  await expect(snow.getByRole("img")).toHaveCount(0);
  await snow.getByRole("button", { name: "Lire le bulletin du massif Oisans" }).click();
  await expect(snow).toContainText(/Ton départ est à 1000 m\. Bulletin Oisans du .+ : altitude d’enneigement continu \d+ m en versant nord/);
  // Le bouton a disparu : le clavier reste sur les valeurs qu'il vient de changer.
  await expect(snow.getByRole("list")).toBeFocused();
  await expect(snow).toContainText("Enneigement : situation du");
  await expect(snow).toContainText("épaisseur moyenne hors piste");
  await expect(snow).toContainText("Elles ne disent pas si l’on peut chausser");
  await expect(snow.getByRole("img", { name: /^Profil de ta trace/ })).toBeVisible();
  await expect(snow).not.toContainText(/à pied|portage/);
  expect((await new AxeBuilder({ page }).include("[data-testid=synthesis-snow]").analyze()).violations).toEqual([]);

  network.down.add("bra-none");
  await gather(page).click();
  await expect(snow).toContainText("Aucun bulletin en cours pour ce massif.");
  await expect(snow.getByRole("img")).toHaveCount(0);
});

test("bulletin périmé : dit périmé, sans reprendre le niveau", async ({ page, network }) => {
  network.down.add("bra-expired");
  await openPrepare(page);
  await synthesis(page).getByLabel("Massif pour le bulletin français").selectOption({ label: "Belledonne" });
  await gather(page).click();
  await expect(line(page, "avalanche")).toContainText("Bulletin périmé");
  await expect(line(page, "avalanche")).not.toContainText("Degré 3 sur 5");
  await expect(line(page, "avalanche").getByText("Périmé", { exact: true })).toBeVisible();
});

test("récits : un lien de recherche camptocamp, aucun récit recopié ni date inventée", async ({ page }) => {
  await openPrepare(page);
  const stories = line(page, "stories");
  await expect(stories.getByRole("link", { name: /camptocamp/ })).toHaveAttribute("href", /^https:\/\/www\.camptocamp\.org\//);
  await expect(stories).toContainText("ne recopie aucun récit");
  await expect(stories).toContainText("Lien seulement");
});

test("récits : les commentaires de refuges.info près de la trace, lus à la demande, datés", async ({ page, network }) => {
  await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
  await openPrepare(page);
  const stories = line(page, "stories");
  const button = stories.getByRole("button", { name: "Lire les commentaires de refuges.info" });
  await expect(button).toBeVisible();
  expect(network.requests.filter((r) => r.url.includes("refuges.info/api"))).toEqual([]);

  await button.click();
  await expect(stories.getByRole("heading", { name: "Derniers commentaires sur refuges.info à moins de 5 km de ta trace, à vol d’oiseau" })).toBeVisible();
  await expect(stories).toContainText("Aucun commentaire daté sur refuges.info, à moins de 5 km de ta trace, depuis le 12 août 2026. Cela ne dit rien du terrain.");
  await expect(stories).toContainText("Gîte Imaginaire : commentaire écrit le 12 août 2026 (il y a 138 jours) par Pseudo Inventé.");
  await expect(stories).toContainText("à refaire un jour.");
  await expect(stories.getByRole("link", { name: "Voir le message sur refuges.info (nouvel onglet)" }).first()).toHaveAttribute("href", "https://www.refuges.info/point/1/fictif/#C48086");
  await expect(stories).toContainText("pas forcément celle de la visite");
  await expect(stories).not.toContainText(/passage écrit|derniers passages/i);
  await expect(button).toHaveCount(0);
});

test("récits : refuges.info en panne n'est pas « aucun commentaire », et le bouton reste", async ({ page, network }) => {
  network.down.add("refuges-comments");
  await openPrepare(page);
  const stories = line(page, "stories");
  const button = stories.getByRole("button", { name: "Lire les commentaires de refuges.info" });
  await button.click();
  await expect(stories.getByRole("alert")).toHaveText("refuges.info n’a pas répondu : les commentaires ne sont pas lus.");
  await expect(stories).not.toContainText("Aucun commentaire");
  await expect(button).toBeEnabled();
});

/** 61 points inventés au départ de la trace : un de plus que ce qui est lu. */
for (const [what, comments, phrase] of [
  ["aucun commentaire", {}, "Aucun commentaire sur refuges.info dans les 60 points lus."],
  ["des commentaires anciens et une date illisible", {
    0: { id_point: 1, id_commentaire: 1, date_commentaire: "2026-08-12 10:00:00+02", texte_commentaire: "Texte inventé.", auteur_commentaire: "" },
    1: { id_point: 1, id_commentaire: 2, date_commentaire: "", texte_commentaire: "Autre texte inventé.", auteur_commentaire: "" },
  }, "Aucun commentaire daté sur refuges.info, dans les 60 points lus, depuis le 12 août 2026. Cela ne dit rien du terrain."],
] as const) {
  test(`récits : tous les points ne sont pas lus, ${what} : la phrase ne parle que des points lus`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-28T12:00:00Z"));
    await page.route("https://www.refuges.info/api/**", (route) => {
      const points = Array.from({ length: 61 }, (_, i) => ({ geometry: { coordinates: [6, 45] }, properties: { id: i + 1, nom: `Point inventé ${i + 1}` } }));
      const json = route.request().url().includes("/api/bbox") ? { features: points } : { ...comments, copyright: "Données inventées." };
      return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json });
    });
    await openPrepare(page);
    const stories = line(page, "stories");
    await stories.getByRole("button", { name: "Lire les commentaires de refuges.info" }).click();
    await expect(stories).toContainText(phrase);
    await expect(stories).not.toContainText("à moins de 5 km de ta trace.");
    await expect(stories).not.toContainText("à moins de 5 km de ta trace, depuis");
    if (what !== "aucun commentaire") await expect(stories).toContainText("Point inventé 1 : commentaire (date illisible), auteur non indiqué.");
  });
}

test("une recherche de webcams faite ailleurs ne s'affiche pas comme celle du départ de la trace", async ({ page }) => {
  await openPrepare(page);
  await openSearch(page, "Webcams");
  await page.getByRole("region", { name: "Webcams" }).getByRole("button", { name: "Voir les webcams autour du centre" }).click();
  await expect(page.getByRole("region", { name: "Webcams" }).getByText("demande du", { exact: false })).toBeVisible();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(line(page, "webcams")).toContainText("Non chargé");
});

/** Réponses fictives du relais Hub'Eau et du modèle : les adresses demandées sont rendues, rien ne sort. */
async function offSnowAnswers(page: Page) {
  const asked: string[] = [];
  await page.route("**/api/hydro/fr**", (route) => {
    asked.push(route.request().url());
    const measuredAt = Math.floor(Date.now() / 1000) - 1800;
    return route.fulfill({
      json: {
        status: "ok", radiusKm: 15, receivedAt: Date.now(),
        stations: [{
          code: "X0015010", label: "Torrent fictif au Pont Fictif", river: "Torrent fictif", commune: "FICTIVE", lat: 45.01, lng: 6.01, influenceNote: null, distanceKm: 3.2,
          height: { value: 411, measuredAt, method: "Mesurée" }, flow: { value: 1170, measuredAt, method: "Calculée" },
        }],
      },
    });
  });
  await page.route("**/api/hydro/fr/vigilance**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ json: { status: "none", publishedAt: Math.floor(Date.now() / 1000), radiusKm: 15, receivedAt: Date.now() } });
  });
  await page.route("https://api.open-meteo.com/**", (route) => {
    if (!new URL(route.request().url()).searchParams.has("past_days")) return route.fallback();
    asked.push(route.request().url());
    const end = Math.floor(Date.now() / 3_600_000) * 3600 + 24 * 3600;
    const time = Array.from({ length: 192 }, (_, i) => end - (192 - i) * 3600);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: { elevation: 1010, hourly_units: { time: "unixtime", temperature_2m: "°C" }, hourly: { time, temperature_2m: time.map((_, i) => (i % 24 < 12 ? -6 : 1)) } },
    });
  });
  return asked;
}
const offSnow = (page: Page) => page.getByTestId("synthesis-off-snow");
const openOffSnow = (page: Page) => offSnow(page).getByRole("button", { name: "Débits et repère de gel, à la demande" }).click();

test("débits et gel : repliés, rien ne part avant leurs boutons, puis le départ de la trace et son altitude", async ({ page }) => {
  const asked = await offSnowAnswers(page);
  await openPrepare(page);
  await expect(offSnow(page)).toContainText("Débits et repère de gel, à la demande");
  await expect(page.getByTestId("off-snow-conditions")).toHaveCount(0);
  await openOffSnow(page);
  await expect(offSnow(page).getByRole("button", { name: "Chercher les stations proches" })).toBeVisible();
  expect(asked).toEqual([]);

  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-list")).toContainText("À 3,2 km du départ");
  await expect(page.getByTestId("hydro-list")).toContainText("Débit : 1,17 m³/s, mesure du");
  await expect(page.getByTestId("hydro-section")).toContainText("Une station en aval ne dit pas le débit dans le canyon");
  await offSnow(page).getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByTestId("frost-result")).toContainText("Température calculée à 1010 m, l’altitude de ton départ. Si la cascade est plus haute ou plus basse");
  await expect(page.getByTestId("frost-section")).toContainText("Il ne dit pas si la glace est formée, ni si elle tient");

  // Un lien ouvert dans le même onglet ferait perdre une préparation pas encore enregistrée.
  for (const link of await offSnow(page).getByRole("link").all()) await expect(link).toHaveAttribute("target", "_blank");

  expect(asked).toHaveLength(3);
  const [hydro, vigilance, ice] = asked.map((url) => Object.fromEntries(new URL(url).searchParams));
  expect(hydro).toMatchObject({ lat: "45", lng: "6" });
  expect(vigilance).toMatchObject({ lat: "45", lng: "6" });
  expect(ice).toMatchObject({ latitude: "45.0000", longitude: "6.0000", elevation: "1000" });
});

test("débits et gel : les réponses restent quand on replie ou change d'étape ; « Rassembler les infos » ne les demande pas", async ({ page }) => {
  const asked = await offSnowAnswers(page);
  await openPrepare(page);
  await gather(page).click();
  await expect(line(page, "weather")).toContainText("Derniers calculs des modèles");
  expect(asked).toEqual([]);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  await openOffSnow(page);
  await expect(page.getByTestId("hydro-list")).toBeHidden();
  await goToStep(page, "Itinéraire");
  await openOffSnow(page);
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  expect(asked).toHaveLength(2);
});

test("débits et gel : ouverts avec leurs résultats, accessibles et sans débordement à 375 px", async ({ page }) => {
  await offSnowAnswers(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await openPrepare(page);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  await offSnow(page).getByRole("button", { name: "Calculer le repère de gel" }).click();
  await expect(page.getByTestId("hydro-list")).toBeVisible();
  const scroll = page.getByTestId("frost-result").locator(".table-scroll");
  await expect(scroll).toBeVisible();
  expect(await scroll.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
  const results = await new AxeBuilder({ page }).include("[data-testid=synthesis-off-snow]").analyze();
  expect(results.violations).toEqual([]);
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

test("vigilance crues : une sortie dans trois jours ne reprend pas le niveau du jour", async ({ page }) => {
  await offSnowAnswers(page);
  const now = Math.floor(Date.now() / 1000);
  await page.route("**/api/hydro/fr/vigilance**", (route) =>
    route.fulfill({ json: { status: "ok", publishedAt: now, radiusKm: 15, receivedAt: Date.now(), sections: [{ code: "AN41", name: "Arc fictif", level: 3, distanceKm: 1.4 }] } }));
  await openPrepare(page);
  await openOffSnow(page);
  await offSnow(page).getByRole("button", { name: "Chercher les stations proches" }).click();
  const vigilance = page.getByTestId("vigilance-result");
  await expect(vigilance).toContainText("niveau 3 sur 4 (orange)");

  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill(new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10));
  await expect(vigilance).toContainText("ne couvre pas ton départ");
  await expect(page.getByTestId("hydro-list")).toContainText("Ta sortie est prévue après ces mesures");
  await expect(vigilance).not.toContainText(/sur 4|orange/);
});

const PARKINGS = "Parkings et transports";
const ROADS = "Routes et cols";
const ZONES = "Zones protégées";
const rubric = (page: Page, key: "parkings" | "roads" | "zones") => page.getByTestId(`synthesis-${key}`);
const head = (page: Page, key: "parkings" | "roads" | "zones", title: string) => rubric(page, key).getByRole("button", { name: new RegExp(`^${title}`) });
const toc = (page: Page) => page.getByRole("navigation", { name: "Sommaire de la synthèse" });
const nearbyAsked = (network: Network) => network.requests.filter((r) => /\/api\/osm|\/api\/routes\/|\/wfs\/|opendatahub|geo\.admin\.ch\/rest/.test(r.url));
const searchParkings = (scope: ReturnType<Page["getByTestId"]>) => scope.getByRole("button", { name: "Chercher les parkings" }).click();

test("accès, routes et zones : repliés, « pas demandé », rien ne part à l'ouverture ni avec « Rassembler les infos »", async ({ page, network }) => {
  await openPrepare(page);
  // Le compte ne porte que sur les rubriques d'origine : météo, avalanche, webcams.
  await expect(toggle(page)).toContainText("3 rubriques non chargées");
  for (const [key, title] of [["parkings", PARKINGS], ["roads", ROADS], ["zones", ZONES]] as const) {
    await expect(head(page, key, title)).toHaveAttribute("aria-expanded", "false");
    await expect(head(page, key, title)).toContainText("pas demandé");
    await head(page, key, title).click();
    await expect(head(page, key, title)).toHaveAttribute("aria-expanded", "true");
  }
  await expect(rubric(page, "parkings").getByRole("button", { name: "Chercher les parkings" })).toBeVisible();
  await expect(rubric(page, "roads").getByRole("button", { name: "Chercher les événements routiers" })).toBeVisible();
  await expect(rubric(page, "zones").getByRole("list", { name: "Ce que cette liste ne couvre pas" })).toBeVisible();
  await gather(page).click();
  await expect(line(page, "weather")).toContainText("Derniers calculs des modèles");
  expect(nearbyAsked(network)).toEqual([]);
  await expect(toggle(page)).not.toContainText("non chargée");
});

test("une recherche faite dans l'onglet Sortie s'affiche dans la synthèse sans nouvelle demande, et inversement", async ({ page, network }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("button", { name: PARKINGS }).click();
  await page.getByRole("region", { name: PARKINGS }).getByRole("button", { name: "Chercher les parkings" }).click();
  await expect(page.getByRole("list", { name: "Parkings trouvés" })).toBeVisible();
  const asked = nearbyAsked(network).length;

  await page.getByRole("tab", { name: "Organisation" }).click();
  await openSynthesis(page);
  await expect(head(page, "parkings", PARKINGS)).toContainText(/Parkings : réponse le .+ à \d{2}:\d{2} · Transports : pas demandé/);
  await head(page, "parkings", PARKINGS).click();
  await expect(rubric(page, "parkings").getByRole("list", { name: "Parkings trouvés" })).toBeVisible();
  expect(nearbyAsked(network)).toHaveLength(asked);

  await head(page, "roads", ROADS).click();
  await rubric(page, "roads").getByRole("button", { name: "Chercher les événements routiers" }).click();
  await expect(head(page, "roads", ROADS)).toContainText(/réponse le .+ à \d{2}:\d{2}/);
  const after = nearbyAsked(network).length;
  await page.getByRole("tab", { name: "Sortie" }).click();
  await page.getByRole("button", { name: ROADS }).click();
  await expect(page.getByRole("region", { name: "Événements publiés par Bison Futé" })).toBeVisible();
  expect(nearbyAsked(network)).toHaveLength(after);
  // La synthèse et ses rubriques restent ouvertes au retour.
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  await expect(head(page, "roads", ROADS)).toHaveAttribute("aria-expanded", "true");
});

test("échec des sources : dit « échec », jamais une liste vide ni un compte", async ({ page, network }) => {
  for (const source of ["bison", "ign-wfs", "osm"] as const) network.down.add(source);
  await openPrepare(page);
  await head(page, "roads", ROADS).click();
  await rubric(page, "roads").getByRole("button", { name: "Chercher les événements routiers" }).click();
  await expect(head(page, "roads", ROADS)).toContainText("échec");
  await head(page, "parkings", PARKINGS).click();
  await searchParkings(rubric(page, "parkings"));
  await expect(head(page, "parkings", PARKINGS)).toContainText("Parkings : échec · Transports : pas demandé");
  await expect(toc(page).getByRole("button", { name: /^Routes/ })).toContainText("Échec");
  await expect(toggle(page)).not.toContainText("toutes");
});

for (const size of [{ width: 1280, height: 800 }, { width: 768, height: 900 }, { width: 412, height: 839 }]) {
  test(`sommaire au clavier à ${size.width} px : ouvre la rubrique, place le titre sous la barre des étapes`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPrepare(page);
    const items = toc(page).getByRole("button");
    await expect(items).toHaveText([/^Météo/, /^Avalanche/, /^Refuges/, /^Webcams/, /^Récits/, /^Neige/, /^Parkings/, /^Routes/, /^Zones/, /^Débits/, /^Inconnues/, /^À vérifier/]);
    // 44 px au toucher. La mesure du navigateur peut rendre 43,99997 pour un bouton de 44 px pile.
    for (const item of await items.all()) expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(43.99);
    expect((await toc(page).boundingBox())!.height).toBeLessThanOrEqual(260);

    for (const [entry, title] of [["Avalanche", "Bulletin d’avalanche"], ["Routes", ROADS], ["Débits", "Débits et repère de gel"], ["Zones", ZONES]]) {
      await toc(page).getByRole("button", { name: new RegExp(`^${entry}`) }).focus();
      await page.keyboard.press("Enter");
      const heading = synthesis(page).getByRole("heading", { level: 3, name: new RegExp(`^${title}`) }).first();
      await expect(heading).toBeFocused();
      const bar = (await page.getByRole("navigation", { name: "Étapes de la préparation" }).boundingBox())!;
      await expect.poll(async () => (await heading.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
      await expect(heading).toBeInViewport();
    }
    await expect(head(page, "roads", ROADS)).toHaveAttribute("aria-expanded", "true");
    await expect(head(page, "zones", ZONES)).toHaveAttribute("aria-expanded", "true");
    await expect(head(page, "parkings", PARKINGS)).toHaveAttribute("aria-expanded", "false");
    // Le focus ne fait défiler que le panneau : la page et la carte ne bougent pas.
    expect(await page.evaluate(() => [window.scrollY, document.querySelector(".explorer")!.scrollTop, document.documentElement.scrollWidth - window.innerWidth])).toEqual([0, 0, 0]);
  });

  test(`montrer un parking depuis la synthèse à ${size.width} px : la carte se voit, et le retour retrouve la rubrique`, async ({ page }) => {
    await page.setViewportSize(size);
    await openPrepare(page);
    // À l'étape Équipe, la carte est masquée.
    await goToStep(page, "Équipe");
    await head(page, "parkings", PARKINGS).click();
    await searchParkings(rubric(page, "parkings"));
    // Une hauteur différente de celle du départ (« full ») : le retour doit la retrouver, pas la valeur initiale.
    const panelHeight = () => page.locator(".explorer").getAttribute("data-sheet");
    if (size.width < 768) {
      await page.getByRole("button", { name: "Réduire le panneau" }).click();
      expect(await panelHeight()).toBe("half");
    }
    await rubric(page, "parkings").getByRole("button", { name: /Voir Parking fictif du Pré sur la carte/ }).click();
    await expect(page.locator(".place-marker")).toBeInViewport();
    if (size.width < 768) {
      expect(await panelHeight()).toBe("peek");
      await page.getByRole("button", { name: "Revenir à la préparation" }).first().click();
      expect(await panelHeight()).toBe("half");
    }
    await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
    await expect(rubric(page, "parkings").getByRole("list", { name: "Parkings trouvés" })).toBeVisible();
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`synthèse avec ses rubriques ouvertes, thème ${scheme === "light" ? "clair" : "sombre"} : accessible`, async ({ page, network }) => {
    network.down.add("osm");
    await page.emulateMedia({ colorScheme: scheme });
    await openPrepare(page);
    for (const [key, title] of [["parkings", PARKINGS], ["roads", ROADS], ["zones", ZONES]] as const) await head(page, key, title).click();
    await searchParkings(rubric(page, "parkings"));
    await rubric(page, "roads").getByRole("button", { name: "Chercher les événements routiers" }).click();
    await expect(head(page, "roads", ROADS)).toContainText("réponse le");
    await expect(head(page, "parkings", PARKINGS)).toContainText("échec");
    await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity));
    const results = await new AxeBuilder({ page }).include("[data-testid=synthesis]").analyze();
    expect(results.violations).toEqual([]);
  });
}

test("montrer une zone depuis la synthèse, carte masquée : la carte revient avec son repère", async ({ page }) => {
  const [lng, lat] = [6, 45];
  const ring = [[lng - 0.01, lat - 0.01], [lng + 0.01, lat - 0.01], [lng + 0.01, lat + 0.01], [lng - 0.01, lat + 0.01], [lng - 0.01, lat - 0.01]];
  const biotope = { id: "apb.1", geometry: { type: "MultiPolygon", coordinates: [[ring]] }, properties: { nom_site: "Biotope Fictif", modif_geo: "2018-03-02Z", url_fiche: "https://inpn.mnhn.fr/espace/protege/FR3800999" } };
  await page.route("https://data.geopf.fr/wfs/**", (route) =>
    route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { type: "FeatureCollection", features: route.request().url().includes("patrinat_apb") ? [biotope] : [] } }));
  await openPrepare(page);
  await goToStep(page, "Équipe");
  await head(page, "zones", ZONES).click();
  await rubric(page, "zones").getByRole("button", { name: /Chercher/ }).click();
  await rubric(page, "zones").getByRole("button", { name: /Voir Biotope Fictif sur la carte/ }).click();
  await expect(page.getByRole("img", { name: "Repère : Biotope Fictif" })).toBeInViewport();
  await expect(rubric(page, "zones").getByRole("button", { name: "Retirer le repère de la zone" })).toBeVisible();
});
