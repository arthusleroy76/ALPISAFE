import type { BrowserContext, Locator, Page, Request } from "@playwright/test";
import { expect, importTrack, openExplorer, openFold, openMap, test } from "./support";

/** Téléphone étroit. Toutes les observations de ce parcours sont inventées. */
test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, serviceWorkers: "allow" });

const ALERT = "Ceci n’alerte personne. Accident ou personne ensevelie : appelle le 112.";
const RECALL_LIMIT = "D’après ton carnet seul. S’il n’y a rien, ça ne veut pas dire qu’il ne s’est rien passé.";
const NOW = new Date(2026, 11, 27, 10, 20);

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

/** Photo fabriquée dans la page, à laquelle on ajoute un bloc EXIF portant une latitude GPS. */
async function photoWithGps(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 2400;
    canvas.height = 1800;
    const context = canvas.getContext("2d")!;
    for (let x = 0; x < 2400; x += 40) {
      for (let y = 0; y < 1800; y += 40) {
        context.fillStyle = `hsl(${(x * 7 + y * 13) % 360} 60% 50%)`;
        context.fillRect(x, y, 40, 40);
      }
    }
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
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

type Seed = { id: string; hoursAgo: number; lat: number; lng: number };

/** Écrit un carnet inventé, au même format que la page, sans passer par le formulaire. */
async function seed(page: Page, list: Seed[]) {
  await page.goto("/fr/observation");
  await expect(page.getByText("Ton carnet est vide.")).toBeVisible();
  await page.evaluate((list) => new Promise<void>((resolve) => {
    const open = indexedDB.open("alpisafe-carnet");
    open.onsuccess = () => {
      const transaction = open.result.transaction("observations", "readwrite");
      for (const { id, hoursAgo, lat, lng } of list) {
        transaction.objectStore("observations").put({
          id, observedAt: new Date(Date.now() - hoursAgo * 3_600_000).toISOString(), mode: "near", point: { lat, lng }, altitudeM: 2350, aspect: "NE", massif: null,
          signs: { woum: "yes", avalanche: "no" }, avalanche: { type: "unknown", size: "unknown", age: "unknown", trigger: "unknown" },
          windSlab: [], wet: [], snow: { cm: null, since: "unknown" }, visibility: null, wind: "strong", difficulties: [], note: "", trained: false, photos: [],
        });
      }
      transaction.oncomplete = () => {
        localStorage.setItem("alpisafe:carnet", String(list.length));
        resolve();
      };
    };
  }), list);
}

/** La recherche de lieu rend un seul lieu inventé. */
async function searchPlace(page: Page, path: string, lat: number, lng: number) {
  await page.route(/data\.geopf\.fr\/geocodage|photon\.komoot\.io/, (route) => route.fulfill({
    headers: { "access-control-allow-origin": "*" },
    json: { features: [{ geometry: { type: "Point", coordinates: [lng, lat] }, properties: { toponym: "Col Fictif", name: "Col Fictif", category: ["sommet"], osm_key: "natural", osm_value: "peak" } }] },
  }));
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
      if (text.includes("Voir ton carnet")) found.push(response.url());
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
  for (const label of await form(page).locator(".obs-choices label").all()) {
    expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(45);
  }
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
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByRole("listitem")).toHaveText([
    "Avalanche récente : plaque, moyenne, partie toute seule, aujourd’hui",
    "« Woum » : pas entendu sur mon passage",
    "Fissures : pas vu sur mon passage",
    "Neige soufflée : emportée en ce moment",
    "Visibilité : moyenne",
    "Vent ressenti : fort",
  ]);
  await expect(card(page)).toContainText("observé le 27/12 vers 10 h 15");
  await expect(card(page)).toContainText("Mont-Blanc · 45.923, 6.870");
  await expect(card(page)).toContainText("env. 2350 m · pente NE · vu de loin");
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
  expect(photos[0].side).toBeLessThanOrEqual(1600);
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

test("entrées depuis quatre écrans, carnet vide : un lien, et le rappel n'est pas téléchargé", async ({ page }) => {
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
  await page.waitForTimeout(500);
  expect(scripts).toEqual([]);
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
