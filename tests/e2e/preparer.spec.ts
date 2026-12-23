import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const step = (page: Page, name: string) => bar(page).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const next = (page: Page) => page.getByRole("button", { name: "Enregistrer et continuer" });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });

async function chooseMassif(page: Page, name = "Vanoise") {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name, exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
}
async function setDay(page: Page, value: string) {
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(value);
}
const weatherCalls = (requests: Array<{ url: string }>) => requests.filter(({ url }) => url.includes("open-meteo"));

test("secteur sans date, météo passée, date ajoutée, sortie retrouvée avec ce qui reste à vérifier", async ({ page }) => {
  await chooseMassif(page);
  await expect(page.getByText("Date pas encore fixée. Tu peux continuer et revenir à la météo plus tard.")).toBeVisible();
  await next(page).click();
  await expect(title(page)).toHaveText("Quelle météo surveiller ?");
  await page.getByRole("button", { name: "Compléter plus tard" }).click();
  await expect(title(page)).toHaveText("Que sait-on des conditions ?");
  await expect(step(page, "Météo")).toContainText("À compléter");

  await step(page, "Lieu et date").click();
  await setDay(page, day(2));
  await expect(step(page, "Météo")).toContainText("À compléter");
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await page.goto("/fr/preparer");
  await page.getByRole("link", { name: /^Reprendre : Vanoise/ }).click();
  await expect(page.getByRole("heading", { name: "Ton lieu : Vanoise" })).toBeVisible();
  await step(page, "Relire").click();
  const toCheck = page.getByRole("region", { name: /À vérifier/ });
  await expect(toCheck).toContainText("Prévision pas lue.");
  await expect(toCheck).toContainText("Aucun retour de terrain noté pour Vanoise.");
  await expect(toCheck).not.toContainText("Date pas encore fixée");
  await expect(page.getByRole("region", { name: "Pas évalué" })).toContainText("Danger d’avalanche sur le tracé");
  await expect(page.getByRole("link", { name: "Reprendre : Météo" })).toBeVisible();
});

test("rien ne part vers la météo avant « Lire la prévision »", async ({ page, network }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toBeVisible();
  expect(weatherCalls(network.requests)).toEqual([]);
});

test("date changée après une lecture : « À revoir » avec la raison, notes intactes, ancienne prévision retirée", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(page.getByText(/^Prévision lue le/)).toBeVisible();
  await expect(page.getByText("Point lu : centre approximatif du massif.", { exact: false })).toBeVisible();
  await expect(page.getByText("Un seul assemblage de modèles lu.", { exact: false })).toBeVisible();
  await page.getByLabel("Ce que je surveille").fill("Le vent au col");
  await expect(step(page, "Météo")).toContainText("Renseignée");
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await expect(page.getByText(/^Copie de la prévision lue le/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();

  await step(page, "Lieu et date").click();
  await setDay(page, day(4));
  await expect(step(page, "Météo")).toContainText("À revoir");
  await step(page, "Météo").click();
  await expect(page.getByText(/^Prévision lue pour le .+ Ta date est maintenant le/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /Matin/ })).toHaveCount(0);
  await expect(page.getByLabel("Ce que je surveille")).toHaveValue("Le vent au col");
  await page.getByRole("button", { name: "Relire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await expect(step(page, "Météo")).toContainText("Renseignée");
});

test("prendre un autre jour de la ligne garde la lecture à jour", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await page.locator(".prep-days label").nth(3).click();
  await page.getByRole("button", { name: "Prendre cette date" }).click();
  await expect(page.getByRole("button", { name: "Prendre cette date" })).toHaveCount(0);
  await expect(step(page, "Météo")).toContainText("Renseignée");
});

test("panne météo : l'alerte le dit, le reste de la préparation continue", async ({ page, network }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  network.down.add("weather");
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Le service météo ne répond pas" })).toBeVisible();
  await next(page).click();
  await expect(title(page)).toHaveText("Que sait-on des conditions ?");
});

test("date au-delà de 7 jours : le jour à partir duquel revenir, sans lecture proposée", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(30));
  await next(page).click();
  await expect(page.getByText(/La prévision porte sur 7 jours : reviens à partir du/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Lire la prévision" })).toHaveCount(0);
});

test("recherche en panne : les massifs et la carte restent utilisables", async ({ page, network }) => {
  network.down.add("search");
  network.down.add("c2c");
  await page.goto("/fr/preparer");
  await page.getByRole("searchbox").fill("Col Fictif");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.locator(".prep-lieu-search").getByRole("alert").first()).toBeVisible();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
});

test("un seul massif répond : les lieux trouvés restent, la page dit ce qui manque", async ({ page, network }) => {
  network.down.add("search-pyrenees");
  await page.goto("/fr/preparer");
  await page.getByRole("searchbox").fill("refuge fictif");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByRole("button", { name: /Refuge Fictif/ })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "côté Pyrénées n’a pas répondu" })).toBeVisible();
});

test("rien trouvé : la page dit que la recherche couvre les Alpes et les Pyrénées", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("searchbox").fill("rien du tout");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByText("La recherche couvre les Alpes et les Pyrénées. Ailleurs, touche la carte ou importe un GPX.")).toBeVisible();
});

test("sans lieu, « Enregistrer et continuer » renvoie à la recherche ; les autres pages restent ouvertes", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await next(page).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choisis d’abord un lieu." })).toBeVisible();
  await expect(page.getByRole("searchbox")).toBeFocused();
  await step(page, "Météo").click();
  await expect(page.getByRole("link", { name: "Choisir un lieu" })).toBeVisible();
});

test("un GPX importé devient la trace ; un autre lieu la met à revoir sans la retirer", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page.getByText(/^Trace importée pour .+ Ton lieu est maintenant Vanoise\./)).toBeVisible();
  await expect(step(page, "Lieu et date")).toContainText("À revoir");
  await page.getByRole("button", { name: "Garder la trace" }).click();
  await expect(step(page, "Lieu et date")).toContainText("Renseignée");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
});

test("une sortie enregistrée avant le parcours s'ouvre toujours, se coche et se supprime", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({
        version: 1, id: "ancienne", savedAt: "2026-11-02T10:00:00.000Z", title: "Boucle fictive",
        main: { fileName: "f.gpx", demo: false, text: '<gpx version="1.1"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>' },
        planB: { checkpoint: "", limit: "11:00", note: "Redescendre par le même chemin" },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer/relire?sortie=ancienne");
  await expect(page.getByLabel("Nom de la sortie")).toHaveValue("Boucle fictive");
  await expect(page.getByRole("region", { name: "Renseigné" })).toContainText("Redescendre par le même chemin");
  const check = page.getByRole("checkbox", { name: "Repli : j’ai vérifié" });
  await check.check();
  await expect(page.getByText(/^Vérifié par toi le .+ à/)).toBeVisible();
  await expect(step(page, "Repli")).toContainText("Vérifié par toi");
  await page.getByRole("button", { name: "Supprimer cette préparation" }).click();
  await page.getByRole("button", { name: "Oui, supprimer" }).click();
  await expect(page).toHaveURL(/\/fr\/preparer$/);
  await expect(page.getByRole("link", { name: /^Reprendre/ })).toHaveCount(0);
});

test("identifiant inconnu : la page le dit et propose d'en commencer une", async ({ page }) => {
  await page.goto("/fr/preparer/meteo?sortie=nulle-part");
  await expect(page.getByRole("alert").filter({ hasText: "Cette préparation n’est pas sur cet appareil." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Commencer une préparation" })).toBeVisible();
});

test("les titres sont dans la page servie ; « lieu » redirige, une autre adresse répond 404", async ({ request }) => {
  expect(await (await request.get("/fr/preparer")).text()).toContain("Où veux-tu aller ?");
  expect(await (await request.get("/fr/preparer/relire")).text()).toContain("Relire la préparation");
  const redirected = await request.get("/fr/preparer/lieu?sortie=a", { maxRedirects: 0 });
  expect(redirected.status()).toBe(308);
  expect(redirected.headers().location).toBe("/fr/preparer?sortie=a");
  expect((await request.get("/fr/preparer/inconnue")).status()).toBe(404);
});

test("la barre se suit au clavier et dit la page courante", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Conditions").focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toHaveText("Que sait-on des conditions ?");
  await expect(step(page, "Conditions")).toHaveAttribute("aria-current", "step");
  await page.keyboard.press("Tab");
  await expect(step(page, "Organisation")).toBeFocused();
});

test("mouvement réduit : le point est tout de suite à sa place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await chooseMassif(page);
  const glide = page.locator(".prep-trail .prep-glide");
  expect(await glide.evaluate((element) => parseFloat(getComputedStyle(element).transitionDuration))).toBeLessThan(0.001);
});

test("une carte déplacée propose de chercher dans la zone ; l'en-tête mène au parcours", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.locator(".prep-map")).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(page.locator('.site-header [aria-current="page"]')).toHaveText("Préparer une sortie");
  const zone = page.getByRole("button", { name: "Rechercher dans cette zone" });
  await expect(zone).toHaveCount(0);
  await page.locator(".prep-map canvas").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await zone.click();
  await expect(page.getByRole("heading", { name: "Itinéraires de la zone" })).toBeVisible();
});

test("une fois le lieu choisi, recherche et massifs se rangent ; lieu et date tiennent sans défiler", async ({ page }) => {
  await chooseMassif(page);
  await expect(page.getByRole("searchbox")).toBeHidden();
  await expect(page.getByRole("button", { name: "Écrins", exact: true })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: "Pas encore décidé" })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBeLessThanOrEqual(0);
  const map = (await page.locator(".prep-map").boundingBox())!;
  expect([map.x, map.width]).toEqual([0, 1280]);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await expect(page.getByRole("searchbox")).toBeFocused();
});

test("à 1280 × 800, les quatre créneaux se lisent sans défiler", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.locator(".prep-slots li")).toHaveCount(4);
  await page.evaluate(() => window.scrollTo(0, 0));
  const barTop = (await bar(page).boundingBox())!.y;
  for (const slot of await page.locator(".prep-slots li").all()) {
    for (const part of [slot.locator(".prep-sky"), slot.locator("dd").nth(0), slot.locator("dd").nth(1)]) {
      const box = (await part.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(barTop);
    }
  }
});

test("copie de la prévision dans Relire, avec sa date", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await step(page, "Relire").click();
  const copy = page.getByRole("region", { name: "Prévision gardée" });
  await expect(copy).toContainText("Copie de la prévision lue le");
  await expect(copy.getByRole("columnheader")).toHaveCount(4);
});

for (const width of [1200, 1280]) {
  test(`à ${width} px, la barre tient en 84 px et aucun mot d'état n'est coupé`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await chooseMassif(page);
    for (const box of [await bar(page).boundingBox(), await page.locator(".prep-actions:visible").boundingBox()]) expect(box!.height).toBeLessThanOrEqual(84);
    // Le mot le plus long, posé sur les six étapes.
    const overflow = await bar(page).locator(".prep-trail a").evaluateAll((links) => links.map((link) => {
      const word = link.querySelector(".prep-word") ?? link.appendChild(Object.assign(document.createElement("span"), { className: "prep-word" }));
      word.textContent = "Vérifié par toi le 23/12";
      return word.getBoundingClientRect().width - link.getBoundingClientRect().width;
    }));
    expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
    const buttons = await page.locator(".prep-actions:visible .button").evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2)));
    expect(new Set(buttons).size, "une seule ligne").toBe(1);
  });
}
