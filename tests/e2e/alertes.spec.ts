import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { day, outing, seed } from "./carnet-support";
import { expect, explorer, goToStep, info, openMap, test } from "./support";

/** Trace fictive dans la zone des faux bulletins (46 N, 9,6 E). */
const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="tests" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>Sortie suivie fictive</name></metadata><trk><trkseg><trkpt lat="46.0000" lon="9.6000"><ele>2000</ele></trkpt><trkpt lat="46.0090" lon="9.6000"><ele>2300</ele></trkpt></trkseg></trk></gpx>`;

/** Instant fixe : le faux service n'invente pas une nouvelle date de publication à chaque demande. */
const T0 = Date.now();
const KEY = "alpisafe.suivi.v1";
const bulletinsAsked = (network: { requests: Array<{ url: string }> }) => network.requests.filter((r) => /\/api\/avalanche|open-meteo/.test(r.url));

/** Le jour de la sortie : après-demain, dans la prévision de sept jours du faux service. */
const outingDay = () => {
  const day = new Date(Date.now() + 2 * 86_400_000);
  return new Date(day.getTime() - day.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

async function keepOuting(page: Page) {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "suivie.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill(outingDay());
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
}

/** Les mêmes réponses que le faux réseau, avec un bulletin publié plus tard et des rafales plus fortes. */
async function changeSources(page: Page, { bulletinHoursAgo, gusts, level = 3 }: { bulletinHoursAgo: number; gusts: number; level?: 3 | 4 }) {
  // L'Euregio ne bouge pas : une même date de publication à chaque demande.
  await page.route("**/api/avalanche/euregio", (route) => route.fulfill({
    json: {
      status: "ok", receivedAt: T0,
      bulletins: [{
        id: "fictif-euregio", publishedAt: T0 - 7_200_000, validFrom: T0 - 7_200_000, validTo: T0 + 79_200_000, nextUpdate: null,
        regions: ["Région Fictive du Tyrol"], ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day" }], problems: [],
        rings: [[[[9.5, 45.5], [13, 45.5], [13, 47.5], [9.5, 47.5], [9.5, 45.5]]]],
      }],
    },
  }));
  await page.route("**/api/avalanche/ch", (route) => {
    const hour = 3_600_000;
    const now = T0;
    return route.fulfill({
      json: {
        status: "ok", receivedAt: now,
        bulletins: [{
          id: "fictif", publishedAt: now - bulletinHoursAgo * hour, validFrom: now - bulletinHoursAgo * hour, validTo: now + 22 * hour, nextUpdate: now + 10 * hour,
          regions: ["Région Fictive"], ratings: [{ level, word: level === 3 ? "marqué" : "fort", subdivision: "−", period: "all_day" }], problems: [],
          rings: [[[[8.6, 45.0], [10.6, 45.0], [10.6, 47.0], [8.6, 47.0], [8.6, 45.0]]]],
        }],
      },
    });
  });
  await page.route((url) => url.hostname === "api.open-meteo.com" && url.pathname === "/v1/forecast" && !url.searchParams.get("latitude")?.includes(",") && !url.searchParams.get("models")?.includes(","), (route) => {
    const start = Math.floor(Date.now() / 3_600_000) * 3600 - 3 * 3600;
    const time = Array.from({ length: 168 }, (_, i) => start + i * 3600);
    const column = (value: number) => time.map(() => value);
    return route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        latitude: 46.0, longitude: 9.6, elevation: 2300, timezone: "Europe/Paris",
        hourly_units: { time: "unixtime", temperature_2m: "°C", wind_speed_10m: "km/h", wind_gusts_10m: "km/h", wind_direction_10m: "°", precipitation: "mm", snowfall: "cm", cloud_cover: "%", freezing_level_height: "m", weather_code: "wmo code" },
        hourly: { time, temperature_2m: column(-5), wind_speed_10m: column(15), wind_gusts_10m: column(gusts), wind_direction_10m: column(315), precipitation: column(0.4), snowfall: column(0.2), cloud_cover: column(80), freezing_level_height: column(2730), weather_code: column(73) },
      },
    });
  });
}

/** Rend la dernière comparaison assez ancienne pour qu'une nouvelle ait lieu. */
const makeDue = (page: Page) => page.evaluate((key) => {
  const all = JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, { checkedAt: number }>;
  for (const entry of Object.values(all)) entry.checkedAt = 0;
  localStorage.setItem(key, JSON.stringify(all));
}, KEY);

/** Le bandeau d'une ligne, sur les pages autres que l'accueil. */
const banner = (page: Page) => page.getByTestId("follow-banner");
/** Le détail, à côté de la sortie concernée dans la liste des sorties gardées. */
const alerts = (page: Page) => page.getByRole("region", { name: "Ce qui a changé depuis ta dernière visite : Sortie suivie fictive" });

test("sans sortie suivie, rien n'est demandé aux services et rien ne s'affiche", async ({ page, network }) => {
  await page.goto("/fr/hors-ligne");
  await expect(page.getByRole("heading", { name: "Tes sorties, sans réseau", level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  expect(bulletinsAsked(network)).toEqual([]);
  await expect(alerts(page)).toHaveCount(0);
});

test("suivre une sortie, voir ce qui a changé, puis l'arrêter en un clic", async ({ page, network }) => {
  // Six chargements, dont deux de la carte.
  test.slow();
  await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
  await keepOuting(page);
  // Une seule action principale par sortie : « Ouvrir ». Suivre est une action discrète.
  const follow = page.getByRole("button", { name: "Suivre les changements : Sortie suivie fictive" });
  await expect(follow).toHaveClass(/button-quiet/);
  expect(await follow.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe("rgba(0, 0, 0, 0)");
  await follow.click();
  await expect(page.getByTestId("follow-hint")).toContainText("Rien ne tourne quand le site est fermé");
  await expect(page.getByRole("button", { name: "Ne plus suivre : Sortie suivie fictive" })).toBeVisible();
  // Les réglages et ce qui part restent à un geste, repliés : l'avis tient en deux lignes.
  await expect(page.getByText("Réglages de la comparaison")).toBeHidden();
  expect((await page.getByTestId("follow-hint").boundingBox())!.height).toBeLessThanOrEqual(60);
  await info(page, "Ce qui est comparé et ce qui part").click();
  await expect(page.getByText("Réglages de la comparaison")).toBeVisible();
  // L'instantané de départ est noté avec la date du bulletin et la prévision.
  await expect.poll(() => page.evaluate((key) => Object.values(JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, { observation: { bulletins: object; forecast: object | null } }>)[0]?.observation.forecast !== null, KEY)).toBe(true);

  // Rien n'a changé : rechargement sans alerte.
  await makeDue(page);
  await page.reload();
  await expect(page.getByRole("tab", { name: "Organisation" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(alerts(page)).toHaveCount(0);

  // Republié au même contenu : dit à côté de la sortie, sans alerte ni bandeau.
  await changeSources(page, { bulletinHoursAgo: 1, gusts: 40 });
  await makeDue(page);
  await page.reload();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByTestId("follow-same")).toContainText("sont les mêmes que dans le précédent. Le texte peut avoir changé.");
  await expect(banner(page)).toHaveCount(0);

  // Un degré plus haut et des rafales très différentes.
  await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 120, level: 4 });
  await makeDue(page);
  const before = bulletinsAsked(network).length;
  await page.reload();
  // Bandeau compact : une ligne, qui ne repousse pas le contenu de plus d'une ligne.
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toContainText("1 sortie suivie a changé");
  expect((await banner(page).boundingBox())!.height).toBeLessThanOrEqual(48);
  expect(await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().top)).toBeLessThanOrEqual(130);
  // Rien de plus sur l'accueil.
  await page.goto("/fr");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  await expect(banner(page)).toHaveCount(0);
  await page.goto("/fr/hors-ligne");
  await expect(banner(page)).toBeVisible();
  // « Voir » mène à la sortie concernée, sur « Mes préparations ».
  await banner(page).getByRole("link", { name: "Voir" }).click();
  await expect(page).toHaveURL(/\/fr\/sorties\?suivi=/);
  await expect(alerts(page)).toBeInViewport();
  await expect(page.locator('[id^="suivi-"]')).toBeFocused();
  // L'ancienne adresse marche toujours, sur la carte.
  const id = new URL(page.url()).searchParams.get("suivi")!;
  await page.goto(`/fr/carte/outils?onglet=sortie&suivi=${id}`);
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  const region = alerts(page);
  await expect(region).toBeVisible();
  await expect(page.locator(`#suivi-${id}`)).toBeFocused();
  await expect(region).toContainText(/Bulletin SLF le \d{2}\/\d{2}\/\d{4} à \d{2} h \d{2} : degré différent\. Lis-le en entier\./);
  await expect(region).toContainText(/rafales maximales, de 40 km\/h à 120 km\/h \(source Open-Meteo, modèle DWD ICON, lue le \d{2}\/\d{2}\/\d{4} à \d{2} h \d{2}\)\. Relis-la\./);
  await expect(region).not.toContainText(/sûr|feu vert/i);
  // « depuis ta dernière visite » est dit une fois par sortie, pas à chaque ligne.
  expect((await region.innerText()).match(/depuis ta dernière visite/g)).toHaveLength(1);
  // Lignes lisibles : le texte ne s'étire pas sur toute la largeur de la fenêtre.
  expect((await region.getByRole("listitem").first().boundingBox())!.width).toBeLessThanOrEqual(760);
  expect(bulletinsAsked(network).length).toBeGreaterThan(before);
  // Le détail renvoie vers la sortie : elle s'ouvre.
  await region.getByRole("button", { name: "Ouvrir cette sortie" }).click();
  await goToStep(page, "Fiche");
  await expect(region).toBeVisible();

  // Au plus une alerte par jour : lue, puis un nouveau changement le même jour, pas de nouvelle alerte.
  await region.getByRole("button", { name: "Compris" }).click();
  await expect(alerts(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ne plus suivre : Sortie suivie fictive" })).toBeFocused();
  await changeSources(page, { bulletinHoursAgo: 0.1, gusts: 200, level: 4 });
  await makeDue(page);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(alerts(page)).toHaveCount(0);

  // Un clic suffit pour ne plus suivre, depuis l'alerte elle-même.
  await page.evaluate((key) => {
    const all = JSON.parse(localStorage.getItem(key)!) as Record<string, { alert: unknown; lastAlertDay: string | null }>;
    for (const entry of Object.values(all)) { entry.lastAlertDay = "2000-01-01"; }
    localStorage.setItem(key, JSON.stringify(all));
  }, KEY);
  await makeDue(page);
  await page.reload();
  await expect(alerts(page)).toBeVisible();
  await alerts(page).getByRole("button", { name: "Ne plus suivre cette sortie" }).click();
  await expect(alerts(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Suivre les changements : Sortie suivie fictive" })).toBeFocused();
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
});

test("un stockage indisponible ne casse pas la page", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException("refusé", "SecurityError"); };
  });
  await page.goto("/fr/hors-ligne");
  await expect(page.getByRole("heading", { name: "Tes sorties, sans réseau", level: 1 })).toBeVisible();
});

for (const [width, height] of [[1440, 900], [375, 812]] as const) {
  test(`sur la carte, le bandeau se lit sous l'en-tête et ne fait pas défiler la page (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    await keepOuting(page);
    await page.getByRole("button", { name: "Suivre les changements : Sortie suivie fictive" }).click();
    await expect.poll(() => page.evaluate((key) => Object.values(JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, { observation: { forecast: object | null } }>)[0]?.observation.forecast !== null, KEY)).toBe(true);
    await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 120, level: 4 });
    await makeDue(page);
    await page.reload();
    await expect(banner(page)).toBeVisible();
    const header = (await page.locator(".site-header").boundingBox())!;
    expect((await banner(page).boundingBox())!.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
    await banner(page).getByRole("link", { name: "Voir" }).click({ timeout: 5_000 });
    await expect(page).toHaveURL(/\/fr\/sorties\?suivi=/);
    const first = alerts(page).getByRole("listitem").first();
    await expect(first).toBeInViewport();
    // Sur la carte, les lignes du détail n'héritent pas des traits de la liste des sorties gardées.
    const id = new URL(page.url()).searchParams.get("suivi")!;
    await page.goto(`/fr/carte/outils?onglet=sortie&suivi=${id}`);
    await expect(first).toBeInViewport({ timeout: 30_000 });
    expect(await first.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe("0px");
    expect(await first.evaluate((el) => getComputedStyle(el).listStyleType)).toBe("disc");
    expect(await banner(page).getByRole("button", { name: "Fermer le bandeau" }).evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("none");
  });
}

test("départ en Lombardie : le bulletin AINEVA est suivi, et l'alerte dit sa source et sa licence", async ({ page }) => {
  await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
  const asked = new Set<string>();
  const aineva = (hoursAgo: number, level: 2 | 3) => page.route("**/api/avalanche/it**", (route) => asked.add(new URL(route.request().url()).search) && route.fulfill({
    json: {
      status: "ok", receivedAt: T0,
      bulletins: [{
        id: "fictif-aineva", publishedAt: T0 - hoursAgo * 3_600_000, validFrom: T0 - hoursAgo * 3_600_000, validTo: T0 + 79_200_000, nextUpdate: null,
        regions: ["Zone fictive de Lombardie"], ratings: [{ level, word: "", subdivision: "", period: "all_day" }], problems: [],
        rings: [[[[9, 45.5], [10, 45.5], [10, 46.5], [9, 46.5], [9, 45.5]]]],
      }],
    },
  }));
  await aineva(3, 2);
  await keepOuting(page);
  await page.getByRole("button", { name: "Suivre les changements : Sortie suivie fictive" }).click();
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key) ?? "", KEY)).toContain("AINEVA (ARPA Lombardia, CC BY 4.0)");
  expect([...asked]).toEqual(["?region=IT-25"]);
  await aineva(1, 3);
  await makeDue(page);
  await page.reload();
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(alerts(page)).toContainText(/Bulletin AINEVA \(ARPA Lombardia, CC BY 4\.0\) le .* : degré différent/);
});

const HERE = { kind: "lieu", name: "Col fictif", lat: 46, lng: 9.6 };
const followButton = (page: Page, title: string) => page.getByRole("button", { name: `Suivre les changements : ${title}` });
const stopButton = (page: Page, title: string) => page.getByRole("button", { name: `Ne plus suivre : ${title}` });
type Kept = Record<string, { checkedAt: number; alert: unknown; basis?: { point: string }; observation: { forecast: object | null } }>;
const kept = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}") as Kept, KEY);
/** Suit la sortie et attend son instantané de départ. */
async function followAndWait(page: Page, id: string, title: string) {
  await followButton(page, title).click();
  await expect.poll(async () => (await kept(page))[id]?.observation.forecast ?? null).not.toBeNull();
}
const row = (page: Page, id: string) => page.locator(`#sortie-${id}`);

test.describe("depuis « Mes préparations »", () => {
  test("le bouton est là sans ouvrir « Plus », et l'écran dit quel point est comparé", async ({ page, network }) => {
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    await seed(page, [
      outing({ id: "trace", title: "Avec trace", date: day(2), gpx: GPX, place: HERE }),
      outing({ id: "lieu", title: "Sans trace", date: day(3), place: HERE }),
      outing({ id: "massif", title: "Massif entier", place: { ...HERE, kind: "massif" } }),
      outing({ id: "faite", title: "Faite", status: "faite", date: day(-9), place: HERE }),
      outing({ id: "passee", title: "Passée", date: day(-3), place: HERE }),
    ]);
    for (const title of ["Avec trace", "Sans trace", "Massif entier"]) await expect(followButton(page, title)).toBeVisible();
    for (const title of ["Faite", "Passée"]) await expect(followButton(page, title)).toHaveCount(0);
    expect(bulletinsAsked(network)).toEqual([]);
    await followAndWait(page, "trace", "Avec trace");
    await expect(row(page, "trace").getByTestId("follow-point")).toContainText("comparés au départ de ta trace seulement");
    await followAndWait(page, "lieu", "Sans trace");
    await expect(row(page, "lieu").getByTestId("follow-point")).toContainText("suivis en un seul point : Col fictif.");
    await followButton(page, "Massif entier").click();
    await expect(row(page, "massif").getByTestId("follow-point")).toContainText("Tu as choisi un massif entier");
    // Sans date, aucune prévision n'est demandée : l'écran ne dit pas que la météo est comparée.
    await expect(row(page, "massif").getByTestId("follow-point")).toContainText("Sans date, la météo n’est pas comparée.");
    await expect(row(page, "lieu").getByTestId("follow-point")).not.toContainText("Sans date");
    // Les réglages restent repliés : une phrase par sortie suivie.
    await expect(row(page, "lieu").getByLabel("Massif pour le bulletin de Météo-France")).toBeHidden();
    await row(page, "lieu").getByText("Massif Météo-France et réglages du suivi").click();
    await expect(row(page, "lieu").getByLabel("Massif pour le bulletin de Météo-France")).toBeVisible();
    await expect(row(page, "lieu").getByTestId("follow-hint")).toContainText("aucune notification");
    await expect(page.getByLabel("Massif pour le bulletin de Météo-France")).toHaveCount(3);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
    await stopButton(page, "Sans trace").focus();
    await page.keyboard.press("Enter");
    await expect(followButton(page, "Sans trace")).toBeFocused();
  });

  test("changements sous chaque sortie suivie, « Voir » sur place, puis clavier gardé", async ({ page }) => {
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    await seed(page, [outing({ id: "avant", title: "La prochaine", date: day(1) }), outing({ id: "apres", title: "Plus tard", date: day(2), place: HERE })]);
    await followAndWait(page, "apres", "Plus tard");
    await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 120, level: 4 });
    await makeDue(page);
    await page.reload();
    const detail = row(page, "apres").getByTestId("follow-alert");
    await expect(detail).toContainText("degré différent");
    // L'alerte porte déjà « Ne plus suivre cette sortie ».
    await expect(stopButton(page, "Plus tard")).toHaveCount(0);
    await banner(page).getByRole("link", { name: "Voir" }).click();
    await expect(page.locator("#suivi-apres")).toBeFocused();
    await expect(detail).toBeInViewport();
    // Une seconde fois, l'adresse étant déjà la bonne.
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole("heading", { level: 1 }).click();
    await banner(page).getByRole("link", { name: "Voir" }).click();
    await expect(page.locator("#suivi-apres")).toBeFocused();
    await detail.getByRole("button", { name: "Compris" }).focus();
    await page.keyboard.press("Enter");
    await expect(detail).toHaveCount(0);
    await expect(stopButton(page, "Plus tard")).toBeFocused();
    await page.goto("/fr/sorties?suivi=inconnue");
    await expect(row(page, "apres")).toBeVisible();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("lieu changé : pas de fausse alerte, l'ancienne est retirée et l'écran le dit", async ({ page }) => {
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    const before = outing({ id: "a", title: "Sortie mobile", date: day(2), place: HERE });
    await seed(page, [before]);
    await followAndWait(page, "a", "Sortie mobile");
    await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 120, level: 4 });
    await makeDue(page);
    await page.reload();
    await expect(page.getByTestId("follow-alert")).toBeVisible();
    await changeSources(page, { bulletinHoursAgo: 0.2, gusts: 200, level: 3 });
    await seed(page, [outing({ id: "a", title: "Sortie mobile", date: day(2), place: { ...HERE, lat: 46.1 } })]);
    await expect(page.getByTestId("follow-restarted")).toContainText(/la comparaison repart de zéro depuis le \d{2}\/\d{2}\/\d{4} à \d{2} h \d{2}\./);
    await expect(page.getByTestId("follow-alert")).toHaveCount(0);
    await expect(banner(page)).toHaveCount(0);
    expect((await kept(page)).a.basis?.point).toBe("46.100,9.600");
  });

  test("arrêter pendant le premier relevé, ou sans point à comparer, garde le clavier", async ({ page }) => {
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    let answer = () => {};
    const held = new Promise<void>((resolve) => { answer = resolve; });
    await page.route("**/api/avalanche/ch", async (route) => { await held; await route.fallback(); });
    await page.addInitScript(() => localStorage.getItem("alpisafe.suivi.v1") ?? localStorage.setItem("alpisafe.suivi.v1", JSON.stringify({
      b: { title: "b", followedAt: 1, checkedAt: Date.now(), observation: { bulletins: {}, forecast: null }, lastAlertDay: null, alert: null },
    })));
    await seed(page, [outing({ id: "a", title: "En attente", date: day(1), place: HERE }), outing({ id: "b", title: "Trace abîmée", date: day(2), gpx: "abîmée" })]);
    await followButton(page, "En attente").focus();
    await page.keyboard.press("Enter");
    await expect(stopButton(page, "En attente")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(followButton(page, "En attente")).toBeFocused();
    answer();
    await expect(row(page, "b").getByTestId("follow-point")).toContainText("La trace est illisible");
    await stopButton(page, "Trace abîmée").focus();
    await page.keyboard.press("Enter");
    await expect(row(page, "b").getByRole("link", { name: "Trace abîmée", exact: true })).toBeFocused();
    expect(await kept(page)).toEqual({});
  });

  test("un suivi d'avant reçoit son repère dès l'ouverture : changer de trace ensuite ne crée pas d'alerte", async ({ page }) => {
    await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 200, level: 4 });
    await page.addInitScript((date) => localStorage.getItem("alpisafe.suivi.v1") ?? localStorage.setItem("alpisafe.suivi.v1", JSON.stringify({
      a: { title: "a", followedAt: 1, checkedAt: Date.now(), observation: { bulletins: {}, forecast: { day: date, freezingMax: 1000, gustsMax: 10, precipitation: 0, askedAt: 1 } }, lastAlertDay: null, alert: null },
    })), day(2));
    await seed(page, [outing({ id: "a", title: "Ancien suivi", date: day(2), gpx: GPX })]);
    await expect.poll(async () => (await kept(page)).a?.basis?.point).toBe("46.000,9.600");
    await seed(page, [outing({ id: "a", title: "Ancien suivi", date: day(2), gpx: GPX.replace('lat="46.0000"', 'lat="46.2000"') })]);
    await expect(page.getByTestId("follow-restarted")).toBeVisible();
    await expect(page.getByTestId("follow-alert")).toHaveCount(0);
  });

  test("date passée encore suivie : seulement « Ne plus suivre »", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("alpisafe.suivi.v1", JSON.stringify({
      a: { title: "a", followedAt: 1, checkedAt: Date.now(), observation: { bulletins: {}, forecast: null }, lastAlertDay: null, alert: null },
    })));
    await seed(page, [outing({ id: "a", title: "Hier", date: day(-3), place: HERE })]);
    await expect(row(page, "a").getByTestId("follow-hint")).toHaveCount(0);
    await stopButton(page, "Hier").click();
    await expect(stopButton(page, "Hier")).toHaveCount(0);
    await expect(followButton(page, "Hier")).toHaveCount(0);
    await expect(row(page, "a").getByRole("link", { name: "Hier", exact: true })).toBeFocused();
  });

  test("à 412 px, un titre long ne fait pas défiler en largeur", async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 900 });
    await changeSources(page, { bulletinHoursAgo: 2, gusts: 40 });
    const title = "Grandetraverséefictiveaunominterminable".repeat(3).slice(0, 110);
    await seed(page, [outing({ id: "a", title: "Courte", date: day(1) }), outing({ id: "b", title, date: day(2), place: { ...HERE, name: title } })]);
    await followAndWait(page, "b", title);
    await changeSources(page, { bulletinHoursAgo: 0.5, gusts: 120, level: 4 });
    await makeDue(page);
    await page.reload();
    await expect(page.getByTestId("follow-alert")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
