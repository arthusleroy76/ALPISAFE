import type { BrowserContext, Locator, Page, Request } from "@playwright/test";
import { expect, importTrack, openExplorer, openFold, openLayers, openMap, openSearch, test } from "./support";

/** Téléphone étroit. Toutes les observations de ce parcours sont inventées. */
test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, serviceWorkers: "allow" });

const ALERT = "Ceci n’alerte personne. Accident ou personne ensevelie : appelle le 112.";
const RECALL_LIMIT = "D’après ton carnet seul. S’il n’y a rien, ça ne veut pas dire qu’il ne s’est rien passé.";
const NOW = new Date(2026, 11, 27, 10, 20);
const NOT_KEPT = "Le brouillon n’a pas pu être gardé (navigation privée, stockage plein ou refusé).";

const form = (page: Page) => page.getByRole("region", { name: "Nouvelle observation" });
const screenTitle = (page: Page) => form(page).getByRole("heading", { level: 2 });
const group = (page: Page, name: string | RegExp) => form(page).getByRole("group", { name });
const next = (page: Page) => form(page).getByRole("button", { name: "Suivant" }).click();
const card = (page: Page) => page.getByRole("article", { name: "Ton observation, gardée sur cet appareil" });
const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Tout ce qui part : adresse (sans le fragment, jamais envoyé par HTTP), corps et en-têtes. */
function sent(context: BrowserContext) {
  const list: string[] = [];
  context.on("request", (request: Request) => {
    const url = new URL(request.url());
    list.push(`${url.origin}${url.pathname}${url.search} ${request.postData() ?? ""} ${JSON.stringify(request.headers())}`);
  });
  return list;
}

async function noSharing(page: Page) {
  await expect(page.getByRole("button", { name: /Envoyer|Publier/ })).toHaveCount(0);
}

/** Photo de bruit fabriquée dans la page, à laquelle on ajoute un bloc EXIF portant une latitude GPS. */
async function photoWithGps(page: Page) {
  const { base64, lowest } = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 1200;
    const context = canvas.getContext("2d")!;
    const noise = context.createImageData(1600, 1200);
    for (let i = 0; i < noise.data.length; i++) noise.data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
    context.putImageData(noise, 0, 0);
    // Encore trop lourd à la qualité la plus basse : la réduction d'échelle doit servir aussi.
    return { base64: canvas.toDataURL("image/jpeg", 0.95).split(",")[1], lowest: (canvas.toDataURL("image/jpeg", 0.55).length * 3) / 4 };
  });
  expect(lowest, "la qualité seule ne suffit pas").toBeGreaterThan(600_000);
  const jpeg = Buffer.from(base64, "base64");
  // TIFF petit-boutiste : un répertoire avec un pointeur GPS, puis la référence de latitude « N ».
  const tiff = Buffer.from([
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x25, 0x88, 0x04, 0x00, 0x01, 0x00, 0x00, 0x00, 0x1a, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x01, 0x00, 0x02, 0x00, 0x02, 0x00, 0x00, 0x00, 0x4e, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  const body = Buffer.concat([Buffer.from("Exif\0\0", "latin1"), tiff]);
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, (body.length + 2) >> 8, (body.length + 2) & 0xff]), body]);
  return { name: "photo-fictive.jpg", mimeType: "image/jpeg", buffer: Buffer.concat([jpeg.subarray(0, 2), app1, jpeg.subarray(2)]) };
}

const storedPhotos = (page: Page) =>
  page.evaluate(() => new Promise<Array<{ size: number; exif: boolean; side: number }>>((resolve) => {
    const open = indexedDB.open("alpisafe-carnet");
    open.onsuccess = () => {
      const read = open.result.transaction("observations").objectStore("observations").getAll();
      read.onsuccess = async () => {
        const photos = (read.result[0]?.photos ?? []) as Blob[];
        resolve(await Promise.all(photos.map(async (blob) => {
          const bitmap = await createImageBitmap(blob);
          return { size: blob.size, exif: new TextDecoder("latin1").decode(await blob.arrayBuffer()).includes("Exif"), side: Math.max(bitmap.width, bitmap.height) };
        })));
      };
    };
  }));

type Seed = { id: string; hoursAgo: number; lat: number; lng: number; signs?: Record<string, string>; difficulties?: string[] };

/** Écrit un carnet inventé, au même format que la page, sans passer par le formulaire. */
async function seed(page: Page, list: Seed[]) {
  await page.goto("/fr/observation");
  await expect(page.getByText("Ton carnet est vide.")).toBeVisible();
  await page.evaluate((list) => new Promise<void>((resolve) => {
    const open = indexedDB.open("alpisafe-carnet");
    open.onsuccess = () => {
      const transaction = open.result.transaction("observations", "readwrite");
      for (const { id, hoursAgo, lat, lng, signs = { woum: "yes", avalanche: "no" }, difficulties = [] } of list) {
        transaction.objectStore("observations").put({
          id, observedAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(), mode: "near", point: { lat, lng }, altitudeM: 2350, aspect: "NE", massif: null,
          signs, avalanche: { type: "unknown", size: "unknown", age: "unknown", trigger: "unknown" },
          windSlab: [], wet: [], snow: { cm: null, since: "unknown" }, visibility: null, wind: "strong", difficulties, note: "", trained: false, photos: [],
        });
      }
      transaction.oncomplete = () => {
        localStorage.setItem("alpisafe:carnet", String(list.length));
        resolve();
      };
    };
  }), list);
}

/** La recherche de lieu rend un seul lieu inventé, au point demandé. */
const routePlace = (page: Page, lat: number, lng: number) =>
  page.route(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/, (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ geometry: { type: "Point", coordinates: [lng, lat] }, properties: { toponym: "Col Fictif", name: "Col Fictif", category: ["sommet"], osm_key: "natural", osm_value: "peak" } }] },
  }));

async function searchPlace(page: Page, path: string, lat: number, lng: number) {
  await routePlace(page, lat, lng);
  await page.goto(path);
  await page.getByRole("searchbox").fill("Col Fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).first().click();
}

/** Les scripts reçus qui contiennent le texte du rappel : aucun quand le carnet est vide. */
function recallScripts(page: Page) {
  const found: string[] = [];
  page.on("response", (response) => {
    if (!response.url().endsWith(".js")) return;
    void response.text().then((text) => {
      if (text.includes("Ouvrir le carnet")) found.push(response.url());
    }, () => {});
  });
  return found;
}

test("cinq écrans jusqu'à « Garder sur cet appareil », sans que le point parte nulle part", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.setFixedTime(NOW);
  const requests = sent(context);
  await page.goto("/fr/observation#45.923456,6.870444");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tes observations, gardées sur cet appareil");
  await expect(form(page).getByText(ALERT)).toBeVisible();
  await expect(form(page).getByRole("link", { name: "112" })).toHaveAttribute("href", "tel:112");
  await expect(page).toHaveURL(/\/fr\/observation$/);
  await expect(screenTitle(page)).toHaveText("Quand et comment");
  await expect(screenTitle(page)).toBeFocused();
  await next(page);
  await expect(form(page).getByRole("alert")).toContainText("Indique quand tu as observé.");
  await expect(form(page).getByRole("alert")).toContainText("Indique comment tu as observé.");
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de loin").click();
  await noSharing(page);
  await next(page);

  await expect(screenTitle(page)).toHaveText("Où");
  await expect(screenTitle(page)).toBeFocused();
  await expect(form(page).getByText(ALERT)).toBeVisible();
  await expect(form(page).getByText("Point : 45.923, 6.870")).toBeVisible();
  await expect(form(page).getByText("Massif : Mont-Blanc")).toBeVisible();
  // Relief simulé à 1 500 m.
  await expect(form(page).getByLabel("Altitude (m)")).toHaveValue("1500");
  await expect(form(page).locator(".obs-map")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await form(page).getByLabel("Altitude (m)").fill("2338");
  await group(page, "Orientation de la pente").getByText("NE", { exact: true }).click();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await next(page);

  await expect(screenTitle(page)).toHaveText("Ce que tu as observé");
  await next(page);
  await expect(form(page).getByRole("alert")).toContainText("Renseigne au moins une ligne");
  const avalanche = group(page, "Avalanche récente");
  await expect(avalanche.getByRole("radio", { name: "pas regardé" })).toBeChecked();
  await avalanche.getByText("oui", { exact: true }).click();
  await group(page, "Type").getByText("plaque : cassure en ligne").click();
  await group(page, "Quelle taille, à peu près ?").getByText("Moyenne : 50 à 200 m", { exact: false }).click();
  await group(page, "Partie quand ?").getByText("aujourd’hui").click();
  await group(page, "Départ").getByText("partie toute seule").click();
  const windSlab = group(page, "Neige soufflée (déplacée par le vent)");
  await windSlab.getByText("oui", { exact: true }).click();
  await windSlab.getByText("neige emportée en ce moment").click();
  await group(page, /Woum/).getByText("non", { exact: true }).click();
  await group(page, /^Fissures/).getByText("non", { exact: true }).click();
  await group(page, "Visibilité").getByText("Moyenne : tu vois le terrain proche", { exact: false }).click();
  await group(page, "Vent ressenti").getByText("Fort : il siffle", { exact: false }).click();
  await group(page, "Neige fraîche").getByText("oui", { exact: true }).click();
  // Les choix passent à la ligne plutôt que de se tasser.
  expect((await group(page, "Tombée depuis").getByText("3 jours ou plus").boundingBox())!.height).toBeLessThan(50);
  await group(page, "Neige fraîche").getByText("pas regardé").click();
  for (const label of await form(page).locator(".obs-choices label").all()) {
    expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(45);
    // Aucun libellé ne déborde sur le choix voisin.
    expect(await label.evaluate((element) => element.scrollWidth - element.clientWidth), await label.innerText()).toBeLessThanOrEqual(0);
  }
  // Une case vide ne porte aucune marque : le point de la pilule du site se lisait « déjà coché ».
  const empty = group(page, "Difficulté sur l’itinéraire").getByRole("checkbox", { name: "portage" });
  expect(await empty.evaluate((box) => getComputedStyle(box, "::after").opacity)).toBe("0");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await next(page);

  await expect(screenTitle(page)).toHaveText("Photos et mot (facultatif)");
  await expect(form(page).getByText("La position enregistrée dans la photo est retirée.", { exact: false })).toBeVisible();
  await form(page).getByLabel("Ajouter des photos (3 au plus)").setInputFiles({ name: "illisible.heic", mimeType: "image/heic", buffer: Buffer.from("pas une image") });
  await expect(form(page).getByText("« illisible.heic » : ce navigateur ne lit pas ce format.")).toBeVisible();
  await form(page).getByLabel("Ajouter des photos (3 au plus)").setInputFiles(await photoWithGps(page));
  await expect(form(page).getByRole("img", { name: "Photo 1" })).toBeVisible();
  await next(page);

  await expect(screenTitle(page)).toHaveText("Relire");
  const preview = page.getByRole("article", { name: "Aperçu : pas encore gardé sur cet appareil" });
  await expect(preview).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  await expect(preview.getByRole("listitem")).toHaveText([
    "Avalanche récente : plaque, moyenne, partie toute seule, aujourd’hui",
    "« Woum » : pas entendu sur mon passage",
    "Fissures : pas vu sur mon passage",
    "Neige soufflée : emportée en ce moment",
    "Visibilité : moyenne",
    "Vent ressenti : fort",
  ]);
  await expect(preview).toContainText("observé le 27/12 vers 10 h 15");
  await expect(preview).toContainText("Mont-Blanc · 45.923, 6.870");
  await expect(preview).toContainText("env. 2350 m · pente NE · vu de loin");
  await expect(form(page).getByText("L’altitude s’écarte de plus de 200 m de celle du relief au point.")).toBeVisible();
  await noSharing(page);

  // Retour : rien n'est perdu.
  await form(page).getByRole("button", { name: "Retour" }).click();
  await expect(form(page).getByRole("img", { name: "Photo 1" })).toBeVisible();
  await next(page);
  await form(page).getByRole("button", { name: "Garder sur cet appareil" }).click();

  await expect(page.getByRole("status").filter({ hasText: "Observation gardée sur cet appareil." })).toBeFocused();
  await expect(page.getByText("Ce carnet reste sur cet appareil : personne d’autre ne le voit. Pour prévenir tes partenaires, copie le texte et envoie-le toi-même.")).toBeVisible();
  await expect(page.getByText("Si tu vides les données de ton navigateur, le carnet est perdu.")).toBeVisible();
  await noSharing(page);
  const photos = await storedPhotos(page);
  expect(photos).toHaveLength(1);
  expect(photos[0].exif).toBe(false);
  // Réduite sous 1 600 px : la qualité seule n'a pas suffi.
  expect(photos[0].side).toBeLessThan(1600);
  expect(photos[0].size).toBeLessThanOrEqual(600_000);

  await card(page).getByRole("button", { name: "Copier le texte" }).click();
  await expect(page.getByText("Texte copié.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe([
    "Observation perso, non vérifiée. Pas un bulletin d’avalanche.",
    "Observé le 27/12 vers 10 h 15 (vu de loin)",
    "Mont-Blanc 45.923, 6.870, env. 2350 m, pente NE",
    "Vu : avalanche (plaque, moyenne, partie toute seule, aujourd’hui) ; neige soufflée (emportée en ce moment)",
    "Pas vu ni entendu : woum, fissures",
    "Visibilité moyenne, vent fort (ressenti)",
    "Le reste n’a pas été regardé.",
  ].join("\n"));
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  expect(requests.filter((request) => /45\.9\d|6\.87/.test(request))).toEqual([]);

  page.once("dialog", (dialog) => void dialog.accept());
  await card(page).getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Observation supprimée." })).toBeFocused();
  await expect(page.getByText("Observation gardée sur cet appareil.")).toHaveCount(0);
  await expect(page.getByText("Ton carnet est vide.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ton carnet est vide.")).toBeVisible();
});

/** L'écran écrit dans le brouillon : l'écriture finit juste après l'affichage, on l'attend avant de recharger. */
const draftScreen = (page: Page) =>
  page.evaluate(() => new Promise<number>((resolve) => {
    const open = indexedDB.open("alpisafe-carnet");
    open.onsuccess = () => {
      const read = open.result.transaction("brouillon").objectStore("brouillon").get("courant");
      read.onsuccess = () => {
        resolve(read.result?.screen ?? -1);
        open.result.close();
      };
    };
  }));

test("le brouillon se reprend sans réseau, et le point vient alors de la position", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 45.923456, longitude: 6.870444 });
  await page.goto("/fr/observation");
  await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).active));
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  await expect(screenTitle(page)).toHaveText("Où");
  await expect.poll(() => draftScreen(page)).toBe(1);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(screenTitle(page)).toHaveText("Où");
    await expect(form(page).getByText("Hors réseau, la carte peut ne pas s’afficher", { exact: false })).toBeVisible();
    await form(page).getByRole("button", { name: "Utiliser ma position" }).click();
    await expect(form(page).getByText("Point : 45.923, 6.870")).toBeVisible();
    await form(page).getByLabel("Altitude (m)").fill("2350");
    await group(page, "Orientation de la pente").getByText("terrain plat").click();
    await next(page);
    await group(page, /Woum/).getByText("oui", { exact: true }).click();
    await next(page);
    await expect.poll(() => draftScreen(page)).toBe(3);
    await page.reload();
    await expect(screenTitle(page)).toHaveText("Photos et mot (facultatif)");
    await form(page).getByRole("button", { name: "Retour" }).click();
    await expect(group(page, /Woum/).getByRole("radio", { name: "oui" })).toBeChecked();
    await next(page);
    await next(page);
    await form(page).getByRole("button", { name: "Garder sur cet appareil" }).click();
    await expect(card(page)).toContainText("terrain plat");
  } finally {
    await context.setOffline(false);
  }
});

/** Avance au clavier seul jusqu'à l'élément. */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 80; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`jamais atteint au clavier : ${target}`);
}

test("tout le formulaire au clavier", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 45.923456, longitude: 6.870444 });
  await page.goto("/fr/observation");
  await tabTo(page, page.getByRole("button", { name: "Nouvelle observation" }));
  await page.keyboard.press("Enter");
  await expect(screenTitle(page)).toBeFocused();
  await tabTo(page, group(page, "Quand as-tu observé ?").getByRole("radio", { name: "maintenant" }));
  await page.keyboard.press("Space");
  await tabTo(page, group(page, "Comment ?").getByRole("radio", { name: "vu de près" }));
  await page.keyboard.press("Space");
  await tabTo(page, form(page).getByRole("button", { name: "Suivant" }));
  await page.keyboard.press("Enter");
  await expect(screenTitle(page)).toHaveText("Où");
  await expect(screenTitle(page)).toBeFocused();
  await tabTo(page, form(page).getByRole("button", { name: "Utiliser ma position" }));
  await page.keyboard.press("Enter");
  await expect(form(page).getByLabel("Altitude (m)")).toHaveValue("1500");
  await tabTo(page, group(page, "Orientation de la pente").getByRole("radio", { name: "N", exact: true }));
  await page.keyboard.press("Space");
  await tabTo(page, form(page).getByRole("button", { name: "Suivant" }));
  await page.keyboard.press("Enter");
  await tabTo(page, group(page, "Avalanche récente").getByRole("radio", { name: "pas regardé" }));
  await page.keyboard.press("ArrowLeft");
  await expect(group(page, "Avalanche récente").getByRole("radio", { name: "non" })).toBeChecked();
  for (const name of ["Suivant", "Suivant", "Garder sur cet appareil"]) {
    await tabTo(page, form(page).getByRole("button", { name }));
    await page.keyboard.press("Enter");
  }
  await expect(card(page)).toContainText("Avalanche récente : pas vu sur mon passage");
});

test("entrées depuis quatre écrans : le rappel n'est téléchargé que si le carnet n'est pas vide", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => void (request.url().endsWith(".js") && asked.push(request.url())));
  const scripts = recallScripts(page);
  const entry = page.getByRole("link", { name: "Ajouter une observation" });
  await searchPlace(page, "/fr/meteo/avalanche", 45.93, 6.86);
  await expect(entry).toHaveAttribute("href", "/fr/observation#45.930,6.860");
  await searchPlace(page, "/fr/meteo", 45.93, 6.86);
  await expect(entry).toHaveAttribute("href", "/fr/observation#45.930,6.860");
  await openMap(page);
  await openExplorer(page);
  await page.getByRole("button", { name: /^Couches/ }).click();
  await openFold(page, "Tes observations");
  await expect(entry).toHaveAttribute("href", "/fr/observation");
  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  await expect(page.getByTestId("synthesis").getByRole("link", { name: "Ajouter une observation" })).toBeVisible();
  await expect(page.getByText(RECALL_LIMIT)).toHaveCount(0);
  const withoutCarnet = new Set(asked);

  // Témoin : le même repérage trouve bien le morceau dès que le carnet n'est pas vide.
  await seed(page, [{ id: "proche", hoursAgo: 1, lat: 45.923, lng: 6.87 }]);
  await searchPlace(page, "/fr/meteo/avalanche", 45.93, 6.86);
  await expect(page.getByText(RECALL_LIMIT)).toBeVisible();
  await expect.poll(() => scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((url) => withoutCarnet.has(url))).toEqual([]);
});

test("page Avalanche et page Météo : les observations proches, à part", async ({ page }) => {
  await seed(page, [
    { id: "proche", hoursAgo: 1, lat: 45.923, lng: 6.87 },
    { id: "ancienne", hoursAgo: 24 * 30, lat: 45.94, lng: 6.87 },
    { id: "loin", hoursAgo: 1, lat: 46.2, lng: 6.87 },
  ]);
  await searchPlace(page, "/fr/meteo/avalanche", 45.93, 6.86);
  const recall = page.getByRole("region", { name: "Tes observations à moins de 10 km de ce point" });
  await expect(recall).toContainText(RECALL_LIMIT);
  await expect(recall.locator(".obs-recalls > li")).toHaveCount(2);
  await expect(recall).toContainText("« Woum » : oui");
  await expect(recall).toContainText("il y a 30 jours");
  await expect(recall).toContainText("Ancienne : la situation peut durer, ou avoir changé.");
  await expect(page.getByRole("region", { name: "Bulletin d’avalanche" }).getByText("Woum")).toHaveCount(0);

  await searchPlace(page, "/fr/meteo", 45.93, 6.86);
  const weather = page.getByRole("region", { name: "Tes observations de vent, visibilité et neige fraîche à moins de 10 km de ce point" });
  await expect(weather).toContainText("Vent ressenti : fort");
  await expect(weather).not.toContainText("Woum");
});

test("carte et synthèse : couche éteinte par défaut, rappel le long de la trace", async ({ page }) => {
  await seed(page, [
    { id: "proche", hoursAgo: 1, lat: 45.01, lng: 6.005 },
    { id: "ancienne", hoursAgo: 24 * 30, lat: 45.02, lng: 6.0 },
  ]);
  await openMap(page);
  await openExplorer(page);
  await page.getByRole("button", { name: /^Couches/ }).click();
  await expect(page.locator(".obs-pin")).toHaveCount(0);
  await openFold(page, "Tes observations");
  await page.getByRole("checkbox", { name: "Tes observations" }).check();
  await expect(page.locator(".obs-pin")).toHaveCount(2);
  await expect(page.locator(".obs-pin[data-old]")).toHaveCount(1);
  await expect(page.locator(".obs-pin[data-old]")).toHaveAttribute("aria-label", /, ancienne : « Woum » : oui$/);
  await page.getByRole("button", { name: "Retirer Tes observations" }).click();
  await expect(page.locator(".obs-pin")).toHaveCount(0);

  await page.getByRole("button", { name: "Revenir à la sortie" }).click();
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  const recall = page.getByRole("region", { name: "Tes observations à moins de 2 km de la trace, de moins de 7 jours" });
  await expect(recall).toContainText(RECALL_LIMIT);
  await expect(recall.locator(".obs-recalls > li")).toHaveCount(1);
  await expect(recall).toContainText(/à \d+ m · .+ · aujourd’hui · env\. 2350 m · pente NE|à \d+ m · .+ · il y a 1 jour · env\. 2350 m · pente NE/);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

test("synthèse sans rien à proximité : le carnet ne dit rien des conditions", async ({ page }) => {
  await seed(page, [{ id: "loin", hoursAgo: 1, lat: 46.2, lng: 6.87 }]);
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Synthèse de la sortie/ }).click();
  await expect(page.getByText("Rien dans ton carnet à moins de 2 km depuis 7 jours. Ce n’est pas une information sur les conditions.")).toBeVisible();
});

const POINT_A = { lat: 45.93, lng: 6.86 };


/** Une saisie commencée en A par le lien d'entrée. */
async function startDraftAtA(page: Page) {
  await page.goto(`/fr/observation#${POINT_A.lat},${POINT_A.lng}`);
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  await expect(form(page).getByText("Point : 45.930, 6.860")).toBeVisible();
  await expect.poll(() => draftScreen(page)).toBe(1);
}

const question = (page: Page) => page.getByText(/^Tu as un brouillon en cours \(.+, commencé le \d{2}\/\d{2}\)\.$/);

test("un point reçu ne déplace pas un brouillon sans demander", async ({ page }) => {
  await startDraftAtA(page);
  await page.goto("/fr/observation#45.800,6.700");
  await expect(question(page)).toBeVisible();
  await expect(question(page)).toContainText("Mont-Blanc");
  await expect(form(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Reprendre le brouillon" }).click();
  await expect(form(page).getByText("Point : 45.930, 6.860")).toBeVisible();

  await page.goto("/fr/observation#45.800,6.700");
  let asked = "";
  page.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.accept();
  });
  await page.getByRole("button", { name: "Nouvelle observation à cet endroit" }).click();
  await expect(screenTitle(page)).toHaveText("Quand et comment");
  expect(asked).toBe("Le brouillon sera effacé.");
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  await expect(form(page).getByText("Point : 45.800, 6.700")).toBeVisible();
});

test("un brouillon sans point reçoit celui du lien", async ({ page }) => {
  await page.goto("/fr/observation");
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await next(page);
  await expect.poll(() => draftScreen(page)).toBe(1);
  await page.goto("/fr/observation#45.800,6.700");
  await expect(form(page).getByText("Point : 45.800, 6.700")).toBeVisible();
  await expect(question(page)).toHaveCount(0);
});

test("formulaire resté ouvert : un second point d'entrée par les liens du site pose la question", async ({ page }) => {
  await searchPlace(page, "/fr/meteo", POINT_A.lat, POINT_A.lng);
  const entry = page.getByRole("link", { name: "Ajouter une observation" });
  await entry.click();
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  await expect(form(page).getByText("Point : 45.930, 6.860")).toBeVisible();

  await page.getByRole("banner").getByRole("link", { name: "Météo" }).click();
  await page.unroute(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/);
  await routePlace(page, 45.8, 6.7);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("searchbox").fill("Autre col fictif");
  await page.getByRole("searchbox").press("Enter");
  await page.getByRole("button", { name: /^Col Fictif/ }).first().click();
  await expect(entry).toHaveAttribute("href", "/fr/observation#45.800,6.700");
  await entry.click();
  await expect(question(page)).toBeVisible();
  await page.getByRole("button", { name: "Reprendre le brouillon" }).click();
  await expect(form(page).getByText("Point : 45.930, 6.860")).toBeVisible();
});

test("repris un autre jour, « maintenant » s'affiche comme une date", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await startDraftAtA(page);
  await page.clock.setFixedTime(new Date(2026, 11, 29, 9, 0));
  await page.reload();
  await form(page).getByRole("button", { name: "Retour" }).click();
  await expect(group(page, "Quand as-tu observé ?").getByRole("radio", { name: "autre date" })).toBeChecked();
  await expect(form(page).getByLabel("Date et heure de l’observation")).toHaveValue("2026-12-27T10:15");
});

test("chaque refus de « Suivant » mène au champ en erreur et se réannonce", async ({ page }) => {
  await page.goto("/fr/observation");
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  const nextButton = form(page).getByRole("button", { name: "Suivant" });
  const first = group(page, "Quand as-tu observé ?").getByRole("radio", { name: "maintenant" });
  await nextButton.click();
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-invalid", "true");
  await expect(group(page, "Quand as-tu observé ?")).toHaveAccessibleDescription("Indique quand tu as observé.");
  const message = form(page).getByRole("alert").getByText("Indique quand tu as observé.");
  await message.evaluate((element) => element.setAttribute("data-deja-annonce", ""));
  await nextButton.click();
  await expect(first).toBeFocused();
  await expect(message).not.toHaveAttribute("data-deja-annonce");

  await first.check();
  await group(page, "Comment ?").getByText("vu de près").click();
  await nextButton.click();
  await nextButton.click();
  await expect(form(page).getByRole("button", { name: "Utiliser ma position" })).toBeFocused();
  await form(page).getByRole("button", { name: "Prendre le centre de la carte" }).click();
  await form(page).getByLabel("Altitude (m)").fill("9000");
  await group(page, "Orientation de la pente").getByText("NE", { exact: true }).click();
  await nextButton.click();
  await expect(form(page).getByLabel("Altitude (m)")).toBeFocused();
  await expect(form(page).getByLabel("Altitude (m)")).toHaveAccessibleDescription(/Indique l’altitude/);
});

test("« Fermer » et « Abandonner » rendent le focus au bouton du carnet", async ({ page }) => {
  await page.goto("/fr/observation");
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await form(page).getByRole("button", { name: "Fermer" }).click();
  await expect(page.getByRole("button", { name: "Reprendre l’observation en cours" })).toBeFocused();
  await page.keyboard.press("Enter");
  page.once("dialog", (dialog) => void dialog.accept());
  await form(page).getByRole("button", { name: "Abandonner" }).click();
  await expect(page.getByRole("button", { name: "Nouvelle observation" })).toBeFocused();
});

test("brouillon impossible à écrire : c'est dit, et « Fermer » demande", async ({ page }) => {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (this.name === "brouillon") throw new DOMException("plein", "QuotaExceededError");
      return put.apply(this, args);
    };
  });
  await page.goto(`/fr/observation#${POINT_A.lat},${POINT_A.lng}`);
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  const message = form(page).getByText(NOT_KEPT);
  await expect(message).toBeVisible();
  // Dans le flux, juste au-dessus des boutons, sans rien recouvrir.
  const [said, steps, last] = await Promise.all([message, form(page).locator(".obs-steps"), group(page, "Comment ?")].map(async (part) => (await part.boundingBox())!));
  expect(said.y).toBeGreaterThanOrEqual(last.y + last.height);
  expect(steps.y - (said.y + said.height)).toBeGreaterThanOrEqual(0);
  expect(steps.y - (said.y + said.height)).toBeLessThan(60);

  // Le même point reçu remonte le formulaire : ce qui n'est pas écrit reste dit.
  await next(page);
  await expect(screenTitle(page)).toHaveText("Où");
  await page.goto("/fr/observation#45.800,6.700");
  await expect(question(page)).toBeVisible();
  await page.getByRole("button", { name: "Reprendre le brouillon" }).click();
  await expect(message).toBeVisible();
  page.once("dialog", (dialog) => void dialog.dismiss());
  await form(page).getByRole("button", { name: "Fermer" }).click();
  await expect(screenTitle(page)).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await form(page).getByRole("button", { name: "Fermer" }).click();
  await expect(form(page)).toHaveCount(0);
});

test("une position arrivée trop tard n'écrase pas le point choisi sur la carte", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (success) => {
      (window as unknown as { answer: () => void }).answer = () => success({ coords: { latitude: 45.8, longitude: 6.7 } } as GeolocationPosition);
    };
  });
  await page.goto("/fr/observation");
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  await expect(form(page).locator(".obs-map")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await form(page).getByRole("button", { name: "Utiliser ma position" }).click();
  await form(page).getByRole("button", { name: "Prendre le centre de la carte" }).click();
  const chosen = await form(page).getByText(/^Point : /).textContent();
  await page.evaluate(() => (window as unknown as { answer: () => void }).answer());
  await expect(form(page).getByRole("button", { name: "Utiliser ma position" })).toBeEnabled();
  await expect(form(page).getByText(/^Point : /)).toHaveText(chosen!);
});

/** Une photo choisie dont la réduction attend `release()`. */
async function holdPhoto(page: Page) {
  await page.addInitScript(() => {
    const decode = window.createImageBitmap.bind(window);
    // Seules les photos choisies attendent : la lecture du relief passe par la même fonction.
    window.createImageBitmap = (async (source: ImageBitmapSource) => {
      if (source instanceof File) await new Promise<void>((resolve) => Object.assign(window, { release: resolve }));
      return decode(source);
    }) as typeof window.createImageBitmap;
  });
  await startDraftAtA(page);
  await expect(form(page).getByLabel("Altitude (m)")).toHaveValue("1500");
  await group(page, "Orientation de la pente").getByText("NE", { exact: true }).click();
  await next(page);
  await group(page, /Woum/).getByText("oui", { exact: true }).click();
  await next(page);
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await form(page).getByLabel("Ajouter des photos (3 au plus)").setInputFiles({ name: "point.png", mimeType: "image/png", buffer: pixel });
}

test("photos en cours de réduction : on attend, et un abandon ne laisse aucun brouillon", async ({ page }) => {
  await holdPhoto(page);
  await expect(form(page).getByRole("status").filter({ hasText: "Réduction des photos en cours…" })).toBeVisible();
  await expect(form(page).getByRole("button", { name: "Suivant" })).toBeDisabled();
  page.once("dialog", (dialog) => void dialog.accept());
  await form(page).getByRole("button", { name: "Abandonner" }).click();
  await expect(page.getByRole("button", { name: "Nouvelle observation" })).toBeVisible();
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  await page.reload();
  await expect(page.getByRole("button", { name: "Nouvelle observation" })).toBeVisible();
  expect(await draftScreen(page)).toBe(-1);
});

test("« Fermer » pendant la réduction des photos demande avant de les perdre", async ({ page }) => {
  await holdPhoto(page);
  await expect(form(page).getByRole("status").filter({ hasText: "Réduction des photos en cours…" })).toBeVisible();
  const asked: string[] = [];
  page.once("dialog", (dialog) => {
    asked.push(dialog.message());
    void dialog.dismiss();
  });
  await form(page).getByRole("button", { name: "Fermer" }).click();
  await expect(screenTitle(page)).toBeVisible();
  expect(asked).toEqual(["Des photos sont encore en cours de réduction : fermer maintenant les perd. Fermer quand même ?"]);
  page.once("dialog", (dialog) => void dialog.accept());
  await form(page).getByRole("button", { name: "Fermer" }).click();
  await expect(form(page)).toHaveCount(0);
});

test("la position attendue ne reste pas bloquée après un passage par une autre page", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = () => {};
  });
  await page.goto("/fr/observation");
  await page.getByRole("button", { name: "Nouvelle observation" }).click();
  await group(page, "Quand as-tu observé ?").getByText("maintenant").click();
  await group(page, "Comment ?").getByText("vu de près").click();
  await next(page);
  const locate = form(page).getByRole("button", { name: "Utiliser ma position" });
  await locate.click();
  await expect(locate).toBeDisabled();
  await page.getByRole("banner").getByRole("link", { name: "Météo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Météo en montagne");
  await page.goBack();
  await expect(locate).toBeEnabled();
});

test("rappel : trois au plus, les plus récentes, puis le lien vers le carnet", async ({ page }) => {
  await seed(page, [1, 2, 3, 4, 5].map((hours) => ({ id: `n${hours}`, hoursAgo: hours * 24, lat: 45.923, lng: 6.87 })));
  await searchPlace(page, "/fr/meteo/avalanche", 45.93, 6.86);
  const recall = page.getByRole("region", { name: "Tes observations à moins de 10 km de ce point" });
  await expect(recall.locator(".obs-recalls > li")).toHaveCount(3);
  await expect(recall.locator(".obs-recalls > li").first()).toContainText("il y a 1 jour");
  await expect(recall.locator(".obs-recalls > li").last()).toContainText("il y a 3 jours");
  await expect(recall.getByRole("link", { name: "Ouvrir le carnet" })).toBeVisible();
});

test("carte : le repère est un bouton qui ouvre une bulle, sans recharger", async ({ page }) => {
  await seed(page, [
    // Au centre de la carte à son ouverture : le repère n'est sous aucun bouton.
    { id: "recente", hoursAgo: 1, lat: 45.55, lng: 6.55 },
    { id: "ancienne", hoursAgo: 24 * 30, lat: 45.55, lng: 6.55 },
  ]);
  await openMap(page);
  await openExplorer(page);
  await page.getByRole("button", { name: /^Couches/ }).click();
  await openFold(page, "Tes observations");
  await page.getByRole("checkbox", { name: "Tes observations" }).check();
  const pin = page.locator(".obs-pin");
  await expect(pin).toHaveCount(1);
  // Sur téléphone, on replie le panneau pour voir la carte.
  await page.getByRole("button", { name: "Voir la carte", exact: true }).click();
  await expect(pin).toHaveJSProperty("tagName", "BUTTON");
  const box = (await pin.boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(46);

  await page.evaluate(() => Object.assign(window, { stayed: true }));
  await pin.click();
  const bubble = page.getByRole("dialog", { name: "Ton observation, gardée sur cet appareil" });
  await expect(bubble).toBeFocused();
  await expect(bubble.getByRole("listitem").filter({ hasText: "observé le" })).toHaveCount(2);
  await expect(bubble).toContainText("« Woum » : oui");
  await expect(bubble).not.toContainText("pas vu");
  await expect(bubble).toContainText("Ancienne : la situation peut durer, ou avoir changé.");
  await page.keyboard.press("Escape");
  await expect(bubble).toHaveCount(0);
  await expect(pin).toBeFocused();
  await page.keyboard.press("Enter");
  await bubble.getByRole("link", { name: "Ouvrir le carnet" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tes observations, gardées sur cet appareil");
  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
});

test("carte : une bulle passée de sa durée le dit ligne par ligne", async ({ page }) => {
  await seed(page, [{ id: "veille", hoursAgo: 30, lat: 45.55, lng: 6.55, signs: { avalanche: "yes" }, difficulties: ["ford"] }]);
  await openMap(page);
  await openExplorer(page);
  await page.getByRole("button", { name: /^Couches/ }).click();
  await openFold(page, "Tes observations");
  await page.getByRole("checkbox", { name: "Tes observations" }).check();
  await page.getByRole("button", { name: "Voir la carte", exact: true }).click();
  await page.locator(".obs-pin").click();
  const bubble = page.getByRole("dialog");
  await expect(bubble.locator("p", { hasText: "gué difficile" })).toContainText("(ancienne)");
  await expect(bubble.locator("p", { hasText: "Avalanche récente" })).not.toContainText("(ancienne)");
  const block = bubble.getByRole("listitem");
  expect(await block.evaluate((element) => parseFloat(getComputedStyle(element).borderTopLeftRadius))).toBeGreaterThan(0);
});

test("carte : une seule bulle à la fois, et le panneau revient une fois la dernière fermée", async ({ page }) => {
  await page.route("**/api/avalanche/observations?region=IT-32-BZ", (route) => route.fulfill({ json: { status: "ok", receivedAt: Date.now(), incidents: [{
    id: "fictif-bz", region: "IT-32-BZ", at: Date.now() - 86_400_000, timeAccuracy: "PT1H", place: "Cime Fictive", lat: 46.495, lng: 10.578,
    locationAccuracyM: 100, elevation: 2900, elevationAccuracyM: null, aspect: "NO", aspectUncertain: false, type: "slab", size: "medium",
    trigger: null, remote: false, status: "InReview", publishedAt: null, url: "https://avalanche.report/incidents?incident=fictif-bz",
  }] } }));
  await seed(page, [{ id: "ici", hoursAgo: 1, lat: 46.47, lng: 10.55 }]);
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Ortles-Cevedale/ }).click();
  // Choisir un massif replie le panneau sur la carte : on le rouvre.
  await page.getByRole("button", { name: "Revenir aux lieux et couches" }).click();
  await openLayers(page, "Avalanches signalées", "Tes observations");
  await page.getByRole("checkbox", { name: "Avalanches signalées (Euregio, Carinthie)" }).check();
  await page.getByRole("checkbox", { name: "Tes observations" }).check();
  const see = page.getByRole("button", { name: "Voir la carte", exact: true });
  await expect(see).toBeVisible();

  const dialogs = page.getByRole("dialog");
  const mine = page.locator(".obs-pin");
  const theirs = page.getByRole("button", { name: "Avalanche signalée : Cime Fictive" });
  await mine.focus();
  await page.keyboard.press("Enter");
  await expect(dialogs).toBeFocused();
  await expect(see).toHaveCount(0);
  await theirs.focus();
  await page.keyboard.press("Enter");
  await expect(dialogs).toHaveCount(1);
  await expect(dialogs).toContainText("Cime Fictive");
  await expect(dialogs).toBeFocused();
  await expect(see).toHaveCount(0);
  await mine.focus();
  await page.keyboard.press("Enter");
  await expect(dialogs).toHaveCount(1);
  await expect(dialogs).toContainText("Ton observation");
  await expect(dialogs).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialogs).toHaveCount(0);
  await expect(see).toBeVisible();
});
