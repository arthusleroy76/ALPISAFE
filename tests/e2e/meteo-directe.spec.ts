import type { Page } from "@playwright/test";
import { expect, type Network, test } from "./support";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const main = (page: Page) => page.getByRole("navigation", { name: "Navigation principale" });
/** Tiret et espace insécables : le suffixe ne se coupe qu’avant « BERA ». */
const BERA_ENTRY = "Avalanche (Météo\u2011France) —\u00a0BERA";
const categories = (page: Page) => page.getByRole("navigation", { name: "Catégories météo" });
const weatherCalls = (network: Network) => network.requests.filter(({ url }) => url.includes("api.open-meteo.com/v1/forecast"));
const adding = (page: Page) => page.getByRole("region", { name: "Ajouter à une sortie enregistrée" });
const DEMANDER = /^Demander (la prévision|une prévision à jour)$/;

const chooseMassif = (page: Page, name: string) => page.getByLabel("Ou un massif").selectOption({ label: name });

/** Une sortie gardée, sur la Vanoise, avec sa note et, au besoin, sa date. */
async function savedOuting(page: Page, date = "") {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  if (date) {
    await page.getByRole("radio", { name: "Une date" }).check();
    await page.getByLabel("Jour de la sortie").fill(date);
  }
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await page.getByLabel("Ce que je surveille").fill("Le vent au col");
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  return new URL(page.url()).searchParams.get("sortie")!;
}

const kept = (page: Page, id: string) =>
  page.evaluate((key) => new Promise<{ read: { askedAt: number; day: string } | null; note: string }>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const got = request.result.transaction("sorties").objectStore("sorties").get(key);
      got.onsuccess = () => resolve(got.result.prep.weather);
    };
  }), id);

/** Retouche la sortie gardée, pour poser un cas que les écrans ne produisent pas à la demande. */
const alterKept = (page: Page, id: string, change: "rafale" | "sans-copie" | "sans-base" | "autre-lieu") =>
  page.evaluate(([key, what]) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const store = request.result.transaction("sorties", "readwrite").objectStore("sorties");
      const got = store.get(key);
      got.onsuccess = () => {
        const { prep } = got.result;
        if (what === "rafale") for (const slot of prep.weather.read.copy.slots) slot.strongestGust.value = 17;
        if (what === "sans-copie") prep.weather.read.copy = null;
        if (what === "sans-base") delete prep.basis.meteo;
        if (what === "autre-lieu") prep.basis.meteo = { ...prep.basis.meteo, place: "ailleurs", placeName: "Lieu Fictif" };
        const put = store.put(got.result);
        put.onsuccess = () => resolve();
      };
    };
  }), [id, change] as const);

/** Une sortie datée dont la prévision a déjà été lue et gardée. */
async function outingWithForecast(page: Page) {
  const id = await savedOuting(page, day(1));
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
  return id;
}

const keptGroup = (page: Page) => adding(page).getByRole("group", { name: /^Prévision gardée : lue le/ });
const newGroup = (page: Page) => adding(page).getByRole("group", { name: /^Nouvelle prévision : lue le/ });
const placeTitle = (page: Page, name: string) => page.getByRole("heading", { name: `Lieu : ${name}` });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

async function pickOuting(page: Page) {
  await page.goto("/fr/meteo");
  await adding(page).getByLabel("Sortie").selectOption({ index: 1 });
}

test("le menu mène à la météo sans charger la carte, et rien ne part avant un geste", async ({ page, network }) => {
  await page.goto("/fr/sources");
  await main(page).getByRole("link", { name: "Météo" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Météo en montagne");
  await expect(main(page).getByRole("link", { name: "Météo" })).toHaveAttribute("aria-current", "page");
  await chooseMassif(page, "Vanoise");
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(0);
  expect(network.requests.filter(({ url }) => /openfreemap|data\.geopf\.fr|mapterhorn/.test(url))).toHaveLength(0);
  await expect(page.getByRole("link", { name: "Ouvrir sur la carte" })).toHaveCount(0);

  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(1);
  await expect(page).toHaveURL(/\/fr\/meteo$/);
  await page.getByText("Heure par heure", { exact: true }).click();
  await page.getByRole("button", { name: "Comparer les modèles" }).click();
  await expect(page.getByRole("table", { name: /^Comparaison heure par heure/ })).toBeVisible();
});

test("la recherche de lieu ne part qu’au bouton", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  const searches = () => network.requests.filter(({ url }) => url.includes("geocodage") || url.includes("photon"));
  await page.getByRole("searchbox").fill("Col Fictif");
  expect(searches()).toHaveLength(0);
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).click();
  await expect(page.getByRole("heading", { name: "Lieu : Col Fictif" })).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("camptocamp"))).toHaveLength(0);
});

test("le lieu reste choisi d’une catégorie à l’autre", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await categories(page).getByRole("link", { name: "Avalanche" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/avalanche$/);
  await expect(categories(page).getByRole("link", { name: "Avalanche" })).toHaveAttribute("aria-current", "page");
  await expect(main(page).getByRole("link", { name: "Météo" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Bulletin d’avalanche" })).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("/api/avalanche"))).toHaveLength(0);

  await categories(page).getByRole("link", { name: "Retours" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/retours$/);
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
  await expect(page.getByRole("link", { name: "camptocamp" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Préparer une sortie pour noter un retour" })).toHaveAttribute("href", "/fr/preparer");

  await categories(page).getByRole("link", { name: "Météo", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Lieu : Vanoise" })).toBeVisible();
});

test("ajouter une prévision : les deux heures, rien d’écrit avant de confirmer, note gardée", async ({ page, network }) => {
  const id = await savedOuting(page, day(1));
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
  const before = (await kept(page, id)).read!.askedAt;

  await pickOuting(page);
  await expect(adding(page).getByText(/^Prévision gardée : lue le/)).toBeVisible();
  const sent = weatherCalls(network).length;
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(adding(page).getByText(/^Nouvelle prévision : lue le/)).toBeVisible();
  expect(weatherCalls(network)).toHaveLength(sent + 1);
  expect((await kept(page, id)).read!.askedAt).toBe(before);

  await adding(page).getByRole("button", { name: "Remplacer la prévision gardée" }).click();
  await expect(adding(page).getByText("Prévision enregistrée dans la sortie.")).toBeVisible();
  const after = await kept(page, id);
  expect(after.read!.askedAt).toBeGreaterThan(before);
  expect(after.read!.day).toBe(day(1));
  expect(after.note).toBe("Le vent au col");
});

test("la demande part au lieu de la sortie, pas au point affiché", async ({ page, network }) => {
  await savedOuting(page);
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Mont-Blanc");
  await adding(page).getByLabel("Sortie").selectOption({ index: 1 });
  expect(weatherCalls(network)).toHaveLength(0);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(adding(page).getByText(/^Nouvelle prévision : lue le/)).toBeVisible();
  const latitude = new URL(weatherCalls(network).at(-1)!.url).searchParams.get("latitude");
  await adding(page).getByRole("button", { name: "Ne rien ajouter" }).click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  expect(latitude).toBe(new URL(weatherCalls(network).at(-1)!.url).searchParams.get("latitude"));
});

for (const [name, offset, message] of [["passée", -1, "La date de cette sortie est passée"], ["au-delà de sept jours", 12, "La prévision s’arrête à 7 jours"]] as const) {
  test(`date ${name} : aucune demande`, async ({ page, network }) => {
    await savedOuting(page, day(offset));
    await pickOuting(page);
    await expect(adding(page).getByText(message, { exact: false })).toBeVisible();
    // Rien n'est gardé dans cette sortie : l'écran ne parle pas d'une prévision gardée restée en place.
    await expect(adding(page)).toContainText("Aucune prévision gardée dans cette sortie.");
    await expect(adding(page)).not.toContainText("n’a pas changé");
    await expect(adding(page).getByRole("button", { name: DEMANDER })).toHaveCount(0);
    expect(weatherCalls(network)).toHaveLength(0);
  });
}

test("échec du réseau : l’ancien bulletin reste et l’écran le dit", async ({ page, network }) => {
  const id = await savedOuting(page, day(1));
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
  const before = (await kept(page, id)).read;

  await pickOuting(page);
  network.down.add("weather");
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(adding(page).getByRole("alert")).toContainText("La prévision gardée n’a pas changé.");
  expect((await kept(page, id)).read).toEqual(before);
});

test("à 375 px de large, les trois pages ne débordent pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  const menu = await categories(page).evaluate((nav) => ({ inside: nav.scrollWidth - nav.clientWidth, height: nav.getBoundingClientRect().height }));
  expect(menu.inside, "aucune entrée ne sort du menu").toBeLessThanOrEqual(0);
  expect(menu.height).toBeLessThanOrEqual(54);
  for (const name of ["Avalanche", "Retours"]) {
    await categories(page).getByRole("link", { name }).click();
    await expect(categories(page).getByRole("link", { name })).toHaveAttribute("aria-current", "page");
    expect(await overflow()).toBeLessThanOrEqual(0);
  }
});

test("l’entrée Avalanche annonce le BERA, sauf pour un lieu suivi par un autre service", async ({ page }) => {
  const entry = (name: string) => categories(page).getByRole("link", { name, exact: true });
  await page.goto("/fr/meteo");
  await expect(entry(BERA_ENTRY)).toHaveAttribute("href", "/fr/meteo/avalanche");
  await expect(entry("Météo")).toHaveAttribute("aria-current", "page");
  await chooseMassif(page, "Vanoise");
  await expect(entry(BERA_ENTRY)).toBeVisible();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await chooseMassif(page, "Oberland bernois");
  await expect(entry("Avalanche")).toBeVisible();
  await expect(categories(page)).not.toContainText("BERA");
});

test("Avalanche et Retours mènent à l’étape Conditions de la sortie gardée", async ({ page }) => {
  const id = await savedOuting(page);
  for (const [address, name] of [["avalanche", "Lire et garder le bulletin dans « Vanoise »"], ["retours", "Noter un retour dans « Vanoise »"]]) {
    await page.goto(`/fr/meteo/${address}`);
    await expect(page.getByRole("link", { name })).toHaveAttribute("href", `/fr/preparer/conditions?sortie=${id}`);
  }
});

test("une prévision météo n'est pas appelée « bulletin » : le mot reste aux bulletins officiels", async ({ page }) => {
  await savedOuting(page, day(1));
  await pickOuting(page);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(adding(page).getByRole("button", { name: "Ajouter à la sortie" })).toBeVisible();
  // Seules les limites de la prévision renvoient au bulletin d'avalanche, qui en est bien un.
  expect((await adding(page).innerText()).replace("lis le bulletin.", "")).not.toMatch(/bulletin/i);
});

test("sans lieu, l'avalanche ne renvoie pas à une carte absente de la page", async ({ page }) => {
  await page.goto("/fr/meteo/avalanche");
  const bulletin = page.getByRole("region", { name: "Bulletin d’avalanche" });
  await expect(bulletin).toContainText("Choisis un lieu ou un massif");
  await expect(bulletin).not.toContainText("carte");
});

test("recherche sans réponse : aucun renvoi à une carte ou à des massifs absents", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  network.down.add("search");
  await page.getByRole("searchbox").fill("col fictif");
  await page.getByRole("searchbox").press("Enter");
  const alert = page.getByRole("search").getByRole("alert");
  await expect(alert).toContainText("La recherche n’a pas répondu.");
  await expect(alert).not.toContainText(/carte|massifs/);
});

test("retours : ce qu'AlpiSafe ne fait pas des récits est dit une fois, avant les liens", async ({ page }) => {
  await page.goto("/fr/meteo/retours");
  await chooseMassif(page, "Vanoise");
  await expect(page.locator(".meteo-lede")).not.toContainText("AlpiSafe");
  await expect(page.locator(".meteo-stories")).toContainText("AlpiSafe ne les note pas");
});

test("changer de lieu puis de catégorie : la recherche se referme, la réponse revient en haut", async ({ page }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await categories(page).getByRole("link", { name: "Retours" }).click();
  await expect(page.getByRole("link", { name: "camptocamp" })).toBeVisible();
  await expect(page.getByRole("searchbox")).toHaveCount(0);
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("le choix de la source et son « i » tiennent sur une ligne", async ({ page }) => {
    await page.goto("/fr/meteo");
    const choice = (await page.locator(".meteo-source .segmented").boundingBox())!;
    const info = (await page.locator(".meteo-source .info-button").boundingBox())!;
    expect(choice.height).toBeLessThanOrEqual(64);
    expect(info.y + info.height / 2).toBeGreaterThan(choice.y);
    expect(info.y + info.height / 2).toBeLessThan(choice.y + choice.height);
  });

  test("la zone d'annonce vide ne laisse pas un double blanc sous les catégories", async ({ page }) => {
    await page.goto("/fr/meteo");
    await chooseMassif(page, "Vanoise");
    const nav = (await categories(page).boundingBox())!;
    const ask = (await page.locator(".prep-ask").boundingBox())!;
    expect(ask.y - (nav.y + nav.height)).toBeLessThanOrEqual(30);
  });

  test("avalanche : pas de titre répété, le « i » à côté du champ, le degré dans le premier écran", async ({ page }) => {
    await page.goto("/fr/meteo/avalanche");
    await chooseMassif(page, "Vanoise");
    const title = page.getByRole("heading", { name: "Bulletin d’avalanche", exact: true });
    expect((await title.boundingBox())!.width).toBeLessThanOrEqual(1);
    const source = page.getByLabel("Source du bulletin");
    const info = page.getByRole("button", { name: /^Choix de la source/ });
    expect((await info.boundingBox())!.y).toBeLessThan((await source.boundingBox())!.y);
    await page.getByRole("button", { name: "Voir le bulletin du massif" }).click();
    const level = page.locator(".meteo-bulletin .danger-level").first();
    await expect(level).toBeVisible();
    await expect(level).toBeInViewport({ ratio: 1 });
  });

  test("avalanche : massif au nom long, écrit une fois, degré entier dans le premier écran, « i » à côté de la licence", async ({ page }) => {
    await page.goto("/fr/meteo/avalanche");
    await chooseMassif(page, "Belledonne");
    const licence = page.getByRole("link", { name: "Licence Ouverte 2.0" });
    const tip = page.getByRole("button", { name: /^Présentation du bulletin/ });
    const linked = (await licence.boundingBox())!;
    const info = (await tip.boundingBox())!;
    expect(info.y + info.height / 2, "le « i » est sur la ligne de la licence").toBeLessThan(linked.y + linked.height);
    await page.getByRole("button", { name: "Voir le bulletin du massif" }).click();
    const level = page.locator(".meteo-bulletin .danger-level").first();
    await expect(level).toBeInViewport({ ratio: 1 });
    // La liste « Massif », juste au-dessus, le nomme déjà.
    await expect(page.locator(".meteo-bulletin dt", { hasText: "Massif" })).toHaveCount(0);
    await expect(page.locator(".meteo-bulletin dt", { hasText: "Validité" })).toHaveCount(1);
  });

  test("après la demande, la nouvelle prévision est à l’écran avant d’ajouter", async ({ page }) => {
    const id = await savedOuting(page, day(1));
    await page.getByRole("button", { name: "Lire la prévision" }).click();
    await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
    await pickOuting(page);
    await adding(page).getByRole("button", { name: DEMANDER }).click();
    await expect(newGroup(page).getByRole("table")).toBeInViewport({ ratio: 1 });
  });

  test("demander une prévision à jour tient sur une ligne", async ({ page }) => {
    const id = await savedOuting(page, day(1));
    await page.getByRole("button", { name: "Lire la prévision" }).click();
    await expect.poll(async () => (await kept(page, id)).read?.askedAt ?? 0).toBeGreaterThan(0);
    await pickOuting(page);
    const button = adding(page).getByRole("button", { name: DEMANDER });
    await expect(button).toHaveText("Demander une prévision à jour");
    expect((await button.boundingBox())!.height).toBeLessThanOrEqual(52);
  });
});

test("frise sans sortie datée : pas de ligne « Sortie » vide", async ({ page }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await page.getByText("Heure par heure", { exact: true }).click();
  const timeline = page.getByTestId("weather-timeline");
  await expect(timeline.locator(".wx-keys")).toContainText("Rafales");
  await expect(timeline.locator(".wx-keys")).not.toContainText("Sortie");
  expect((await timeline.locator(".wx-names").first().boundingBox())!.height).toBeLessThanOrEqual(1);
});

test("avant d’ajouter : les valeurs qui seront gardées, leur source et leurs limites, rien d’écrit", async ({ page }) => {
  const id = await savedOuting(page, day(1));
  await pickOuting(page);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  const fresh = newGroup(page);
  await expect(fresh.getByRole("table")).toBeVisible();
  await expect(fresh.getByRole("cell", { name: /42\skm\/h/ })).toHaveCount(4);
  await expect(fresh.getByRole("cell", { name: /[-−]5\s°C/ })).toHaveCount(4);
  await expect(fresh).toContainText(/Heure du calcul : .+Source : Open-Meteo/);
  await expect(adding(page)).toContainText("pas un feu vert");
  await expect(adding(page)).toContainText("centre approximatif du massif");
  await expect(adding(page).getByRole("status")).toContainText("Aperçu affiché");
  await expect(adding(page)).toContainText("Aucune prévision gardée dans cette sortie.");
  await expect(adding(page).getByRole("table")).toHaveCount(1);
  expect((await kept(page, id)).read).toBeNull();

  await adding(page).getByRole("button", { name: "Ne rien ajouter" }).click();
  await expect(adding(page).getByRole("table")).toHaveCount(0);
  expect((await kept(page, id)).read).toBeNull();
});

test("avant de remplacer : les valeurs gardées et les nouvelles, séparées ; garder l’ancienne laisse tout", async ({ page }) => {
  const id = await outingWithForecast(page);
  await alterKept(page, id, "rafale");
  const before = (await kept(page, id)).read;

  await pickOuting(page);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(keptGroup(page).getByRole("cell", { name: /17\skm\/h/ })).toHaveCount(4);
  await expect(newGroup(page).getByRole("cell", { name: /42\skm\/h/ })).toHaveCount(4);
  await expect(keptGroup(page).getByRole("cell", { name: /42\skm\/h/ })).toHaveCount(0);
  await expect(adding(page).getByText(/^Prévision gardée : lue le/)).toHaveCount(1);
  expect((await kept(page, id)).read).toEqual(before);

  await adding(page).getByRole("button", { name: "Garder l’ancienne" }).click();
  await expect(adding(page).getByRole("table")).toHaveCount(0);
  await expect(adding(page).getByText(/^Prévision gardée : lue le/)).toBeVisible();
  expect((await kept(page, id)).read).toEqual(before);
});

for (const [name, change, message] of [
  ["valeurs non gardées", "sans-copie", "Les valeurs de cette prévision n’ont pas été gardées."],
  ["lieu de lecture inconnu", "sans-base", "Le lieu de cette lecture n’est pas connu"],
] as const) {
  test(`aperçu, ${name} : une phrase, pas de tableau vide`, async ({ page }) => {
    const id = await outingWithForecast(page);
    await alterKept(page, id, change);
    await pickOuting(page);
    await adding(page).getByRole("button", { name: DEMANDER }).click();
    await expect(keptGroup(page)).toContainText(message);
    await expect(keptGroup(page).getByRole("table")).toHaveCount(0);
    await expect(newGroup(page).getByRole("table")).toBeVisible();
  });
}

test("aperçu, lieu changé depuis la lecture : la raison est dite, les valeurs restent", async ({ page }) => {
  const id = await outingWithForecast(page);
  await alterKept(page, id, "autre-lieu");
  await pickOuting(page);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(keptGroup(page)).toContainText("Prévision lue pour Lieu Fictif. Ton lieu est maintenant Vanoise.");
  await expect(keptGroup(page).getByRole("table")).toBeVisible();
});

test("ajout au clavier : le focus va à l’aperçu, revient au bouton, puis au lien de la sortie", async ({ page, network }) => {
  await savedOuting(page, day(1));
  await pickOuting(page);
  const request = adding(page).getByRole("button", { name: DEMANDER });
  const preview = adding(page).getByRole("group", { name: "Aperçu avant de confirmer" });

  network.down.add("weather");
  await request.press("Enter");
  await expect(adding(page).getByRole("alert")).toBeVisible();
  await expect(request).toBeFocused();
  network.down.delete("weather");

  await request.press("Enter");
  await expect(preview).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(adding(page).getByRole("button", { name: "Ajouter à la sortie" })).toBeFocused();
  await adding(page).getByRole("button", { name: "Ne rien ajouter" }).press("Enter");
  await expect(request).toBeFocused();

  await request.press("Enter");
  await adding(page).getByRole("button", { name: "Ajouter à la sortie" }).press("Enter");
  await expect(adding(page).getByRole("link", { name: "Ouvrir la météo de la sortie" })).toBeFocused();
});

test("aperçu reçu pendant qu’on est ailleurs : le focus ne bouge pas", async ({ page }) => {
  await savedOuting(page, day(1));
  await pickOuting(page);
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route(/api\.open-meteo\.com\/v1\/forecast/, async (route) => {
    await held;
    await route.fallback();
  });
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await page.getByRole("searchbox").focus();
  answer();
  await expect(newGroup(page)).toBeVisible();
  await expect(page.getByRole("searchbox")).toBeFocused();
});

test("changer de lieu puis annuler : lieu et prévision restent, aucune requête, le focus suit", async ({ page, network }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  // Les fichiers de la page elle-même ne comptent pas : seuls les relais et les services extérieurs.
  const calls = () => network.requests.filter(({ url }) => !/^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname) || url.includes("/api/")).length;
  const sent = calls();
  const change = page.getByRole("button", { name: "Changer de lieu" });
  const cancel = page.getByRole("button", { name: "Annuler" });
  const stays = async () => {
    await expect(change).toBeFocused();
    await expect(page.getByRole("searchbox")).toHaveCount(0);
    await expect(placeTitle(page, "Vanoise")).toBeVisible();
    await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  };

  await change.press("Enter");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Enter");
  await stays();

  await change.click();
  await expect(page.getByRole("searchbox")).toBeFocused();
  await cancel.click();
  await stays();
  expect(calls()).toBe(sent);
});

test("un lieu choisi prend le focus sur son titre, un changement de catégorie ne le prend pas", async ({ page }) => {
  await page.goto("/fr/meteo");
  await chooseMassif(page, "Vanoise");
  await expect(placeTitle(page, "Vanoise")).toBeFocused();

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await chooseMassif(page, "Mont-Blanc");
  await expect(placeTitle(page, "Mont-Blanc")).toBeFocused();

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("searchbox").fill("Col Fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).click();
  await expect(placeTitle(page, "Col Fictif")).toBeFocused();
  await expect(placeTitle(page, "Col Fictif")).toHaveCSS("outline-style", "none");

  await categories(page).getByRole("link", { name: "Retours" }).click();
  await expect(page).toHaveURL(/\/fr\/meteo\/retours$/);
  await expect(page.getByRole("link", { name: "camptocamp" })).toBeVisible();
  await expect(placeTitle(page, "Col Fictif")).not.toBeFocused();
});

test("à 375 px de large, l’aperçu d’un remplacement ne déborde pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await outingWithForecast(page);
  await pickOuting(page);
  await adding(page).getByRole("button", { name: DEMANDER }).click();
  await expect(adding(page).getByRole("table")).toHaveCount(2);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
