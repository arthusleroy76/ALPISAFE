import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test, c2cTrace, osmTrace, goToStep, openMap } from "./support";
import { outing as carnetOuting, seed as seedCarnet } from "./carnet-support";
import { packPoints } from "../../src/features/refuges/logique/catalogue/points";
import type { Structure } from "../../src/features/refuges/logique/catalogue/structure";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const step = (page: Page, name: string) => bar(page).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const next = (page: Page) => page.getByRole("button", { name: /^(Valider et continuer|Continuer)$/ });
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

/** React ne révèle la barre du bas, envoyée à part, qu'à une image suivante : ici, bien après la lecture de l'adresse. */
async function revealBarLate(page: Page) {
  await page.addInitScript(() => {
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => window.setTimeout(() => frame(callback), 1_000);
  });
}

for (const path of ["/fr/preparer", "/fr/preparer/conditions"]) {
  test(`barre révélée après la lecture de l’adresse : le navigateur reprend le HTML du serveur (${path})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await revealBarLate(page);
    await page.goto(path);
    await expect(next(page)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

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
  await expect(page.getByRole("region", { name: "Pas évalué" })).toContainText("Danger d’avalanche");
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
  await page.getByRole("button", { name: "Comparer les modèles" }).click();
  await expect(page.getByRole("table", { name: /^Comparaison heure par heure/ })).toBeVisible();
  await expect(page.getByText("Un seul assemblage de modèles lu.", { exact: false })).toBeHidden();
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

test("rien trouvé : la page dit que la recherche couvre les Alpes, les Pyrénées et la Corse", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("searchbox").fill("rien du tout");
  await page.getByRole("searchbox").press("Enter");
  await expect(page.getByText("La recherche couvre les Alpes, les Pyrénées et la Corse. Ailleurs, touche la carte ou importe un GPX.")).toBeVisible();
});

test("sans lieu, « Continuer » renvoie à la recherche ; les autres pages restent ouvertes", async ({ page }) => {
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
  const check = page.getByRole("checkbox", { name: "Repli : je valide" });
  await check.check();
  await expect(page.getByText(/^Validée par toi le .+ à/)).toBeVisible();
  await expect(step(page, "Repli")).toContainText("Validée le");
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
  // Sur tablette, « 0 °C » reste d'un seul tenant dans la colonne étroite des intitulés.
  await page.setViewportSize({ width: 768, height: 1024 });
  const lines = await copy.getByRole("rowheader", { name: /Isotherme/ }).evaluate((header) => {
    const text = header.firstChild!;
    const start = text.textContent!.indexOf("0");
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, text.textContent!.length);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);
});

for (const width of [1200, 1280]) {
  test(`à ${width} px, la barre tient en 84 px et aucun mot d'état n'est coupé`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await chooseMassif(page);
    for (const box of [await bar(page).boundingBox(), await page.locator(".prep-actions:visible").boundingBox()]) expect(box!.height).toBeLessThanOrEqual(84);
    // Le mot le plus long, posé sur les six étapes.
    const overflow = await bar(page).locator(".prep-trail a").evaluateAll((links) => links.map((link) => {
      const word = link.querySelector(".prep-word") ?? link.appendChild(Object.assign(document.createElement("span"), { className: "prep-word" }));
      word.textContent = "Validée le 23/12";
      return word.getBoundingClientRect().width - link.getBoundingClientRect().width;
    }));
    expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
    const buttons = await page.locator(".prep-actions:visible .button").evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top + item.getBoundingClientRect().height / 2)));
    expect(new Set(buttons).size, "une seule ligne").toBe(1);
  });
}

const prepId = (page: Page) => new URL(page.url()).searchParams.get("sortie")!;
/** Attend la page demandée : les titres des pages quittées restent dans le DOM, cachés. */
const openStep = async (page: Page, name: "Météo" | "Conditions" | "Organisation" | "Repli" | "Relire") => {
  await step(page, name).click();
  await expect(title(page)).toHaveText({ Météo: "Quelle météo surveiller ?", Conditions: "Que sait-on des conditions ?", Organisation: "Comment s’organise la sortie ?", Repli: "Qu’est-ce qui ferait changer le plan ?", Relire: "Relire la préparation" }[name]);
};
const banner = (page: Page) => page.locator(".prep-status:visible");
const hutsFold = (page: Page) => page.locator("details.prep-hutsnotes:visible");
const openHuts = (page: Page) => hutsFold(page).locator("summary").click();
const keptHuts = (page: Page) => hutsFold(page).getByRole("list", { name: "Refuges et abris notés" }).getByRole("listitem");
const noteImaginary = (page: Page) => page.getByRole("button", { name: "Noter dans ma sortie : Gîte Imaginaire" });

test("refuge complet : je change de lieu, groupe, date et notes restent, ce qui dépendait de l'ancien lieu est « À revoir »", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(2));
  await openStep(page, "Organisation");
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("button", { name: "Lister les refuges proches" }).click();
  await expect(page.getByText(/Source : refuges\.info/)).toBeVisible();
  await page.getByRole("button", { name: "Choisir Gîte Imaginaire" }).click();
  await page.getByRole("radio", { name: "Complet" }).check();
  await expect(page.getByText(/^Complet pour le .+ Changer de lieu garde le groupe, la date et tes notes\./)).toBeVisible();
  await page.getByLabel("Route, navette, stationnement").fill("Car du matin");
  await page.getByLabel("Prénom").fill("Camille");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByRole("link", { name: "Changer de lieu" }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect(page.getByLabel("Jour de la sortie")).toHaveValue(day(2));
  await expect(step(page, "Organisation")).toContainText("À revoir");
  await openStep(page, "Organisation");
  await expect(page.getByText("Accès et refuge notés pour Vanoise. Ton lieu est maintenant Écrins.")).toBeVisible();
  await expect(page.getByLabel("Route, navette, stationnement")).toHaveValue("Car du matin");
  await expect(page.locator(".prep-people:visible li")).toContainText("Camille");
  await expect(page.getByLabel("Refuge", { exact: true })).toHaveValue("Gîte Imaginaire");
});

test("aucun retour de terrain : écrit sur Conditions et dans Relire, sans mot positif", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Conditions");
  const returns = page.getByRole("region", { name: "Retours de terrain" });
  await expect(returns).toContainText("Aucun retour de terrain noté pour ce secteur. Cela ne dit rien de l’état du terrain.");
  await expect(returns).not.toContainText(/bonnes|favorable|rien à signaler/i);
  await openStep(page, "Relire");
  await expect(page.getByRole("region", { name: /À vérifier/ })).toContainText("Aucun retour de terrain noté pour Vanoise.");
});

test("un autre refuge écrit à la main perd la réservation du premier, une faute corrigée la garde", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  const hut = page.getByRole("textbox", { name: "Refuge", exact: true });
  await hut.fill("Refuge du Lc");
  await page.getByRole("radio", { name: "Confirmée" }).check();
  await hut.fill("Refuge du Lac");
  await hut.blur();
  await expect(page.getByRole("radio", { name: "Confirmée" })).toBeChecked();
  await hut.fill("Cabane des Bergers");
  await hut.blur();
  await expect(page.getByRole("radio", { name: "À faire" })).toBeChecked();
  await expect(page.getByText("Le nom du refuge a changé : la demande repasse à « À faire ».")).toBeVisible();
});

test("le massif choisi comme lieu l'est aussi pour le bulletin, sans rien demander", async ({ page, network }) => {
  await chooseMassif(page);
  await openStep(page, "Conditions");
  await expect(page.getByLabel("Massif")).toHaveValue("10");
  await expect(page.getByRole("button", { name: "Lire le bulletin" })).toBeEnabled();
  expect(network.requests.filter(({ url }) => url.includes("/api/avalanche"))).toEqual([]);
  // Les Écrins couvrent plusieurs massifs du bulletin : rien n'est choisi à la place de la personne.
  await chooseMassif(page, "Écrins");
  await openStep(page, "Conditions");
  await expect(page.getByLabel("Massif")).toHaveValue("");
});

test("un retour s'ajoute sur la ligne du temps, se modifie et se supprime", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Conditions");
  await page.getByRole("button", { name: "Ajouter un retour" }).click();
  await page.getByLabel("Ce qui a été vu").fill("Plaques sous le col");
  await page.getByLabel("Date d’observation").fill(day(-3));
  await page.getByLabel("Source", { exact: true }).fill("Gardien");
  await page.getByRole("button", { name: "Garder" }).click();
  const returns = page.getByRole("region", { name: "Retours de terrain" });
  await expect(returns).toContainText("Observé il y a 3 jours");
  await expect(returns).toContainText("Gardien");
  await returns.getByRole("button", { name: "Modifier : Plaques sous le col" }).click();
  await page.getByLabel("Ce qui a été vu").fill("Plaques sous le col nord");
  await page.getByRole("button", { name: "Garder" }).click();
  await returns.getByRole("button", { name: "Supprimer : Plaques sous le col nord" }).click();
  await expect(returns).toContainText("Aucun retour de terrain noté");
});

test("reporter puis reprendre, annuler puis reprendre : la date ne se perd pas à l'annulation", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(2));
  await openStep(page, "Repli");
  await page.getByRole("button", { name: "Reporter la sortie" }).click();
  await page.getByRole("button", { name: "Reporter sans date" }).click();
  await expect(banner(page)).toContainText("Sortie reportée");
  await openStep(page, "Météo");
  await expect(banner(page)).toContainText("Sortie reportée");
  await banner(page).getByRole("button", { name: "Reprendre cette sortie" }).click();
  await expect(banner(page)).toHaveCount(0);

  await step(page, "Lieu et date").click();
  await setDay(page, day(3));
  await openStep(page, "Repli");
  await page.getByRole("button", { name: "Annuler la sortie" }).click();
  await expect(banner(page)).toContainText("Sortie annulée");
  await expect(page.getByRole("button", { name: "Annuler la sortie" })).toHaveCount(0);
  await banner(page).getByRole("button", { name: "Reprendre cette sortie" }).click();
  await step(page, "Lieu et date").click();
  await expect(page.getByLabel("Jour de la sortie")).toHaveValue(day(3));
});

test("bulletin en panne et zone non couverte : deux phrases différentes ; rien ne part avant « Lire le bulletin »", async ({ page, network }) => {
  await chooseMassif(page, "Alpes valaisannes");
  await openStep(page, "Conditions");
  const read = page.getByRole("button", { name: "Lire le bulletin" });
  await expect(read).toBeVisible();
  expect(network.requests.filter(({ url }) => url.includes("/api/avalanche"))).toEqual([]);
  network.down.add("avalanche");
  await read.click();
  await expect(page.getByRole("alert").filter({ hasText: "Bulletin indisponible" })).toBeVisible();
  await expect(page.getByText(/Aucun bulletin branché pour ce point/)).toHaveCount(0);
  await step(page, "Lieu et date").click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Alpes juliennes" }).click();
  await openStep(page, "Conditions");
  await expect(page.getByText(/Aucun bulletin branché pour ce point/)).toBeVisible();
  await expect(page.getByText("Bulletin indisponible", { exact: false })).toBeHidden();
});

test("petite carte : masquée, elle le reste après rechargement ; la poignée se règle au clavier", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Organisation");
  const map = page.locator(".prep-mini-map:visible");
  const handle = map.getByRole("separator", { name: "Hauteur de la carte" });
  await expect(handle).toHaveAttribute("aria-valuenow", "240");
  await handle.press("ArrowDown");
  await expect(handle).toHaveAttribute("aria-valuenow", "280");
  await map.getByRole("button", { name: "Masquer la carte" }).click();
  await expect(map.locator(".prep-map")).toBeHidden();
  await page.reload();
  await expect(map.getByRole("button", { name: "Afficher la carte" })).toBeVisible();
  await expect(map.locator(".prep-map")).toHaveCount(0);
  await openStep(page, "Relire");
  await expect(page.locator(".prep-mini-map:visible")).toHaveCount(0);
  expect(prepId(page)).toBeTruthy();
});

test("un fichier lu trop tard ne remplace pas le lieu choisi entre-temps", async ({ page }) => {
  await page.addInitScript(() => {
    const read = File.prototype.text;
    File.prototype.text = function () {
      return new Promise((resolve) => Object.assign(window, { release: () => resolve(read.call(this)) }));
    };
  });
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText("Lecture du fichier…")).toBeVisible();
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await page.evaluate(() => (window as unknown as { release: () => void }).release());
  await expect(page.getByText("Lecture du fichier…")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ton lieu : Vanoise" })).toBeVisible();
  await expect(page.getByText(/Trace de ton fichier/)).toHaveCount(0);
});

test("retirer la trace demande confirmation", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  const track = page.getByText(/Trace de ton fichier/);
  await expect(track).toBeVisible();
  let asked = "";
  page.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  expect(asked).toContain("points de passage");
  await expect(track).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Retirer la trace" }).click();
  await expect(track).toHaveCount(0);
});

test("un autre lieu : les refuges de l'ancien ne restent pas", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("button", { name: "Lister les refuges proches" }).click();
  await expect(page.getByText(/Source : refuges\.info/)).toBeVisible();
  await step(page, "Lieu et date").click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await openStep(page, "Organisation");
  await expect(page.getByRole("button", { name: "Lister les refuges proches" })).toBeVisible();
  await expect(page.getByText(/Source : refuges\.info/)).toHaveCount(0);
});

test("quand le bouton actionné disparaît, le focus reste sur la page", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(2));
  await openStep(page, "Repli");
  await page.getByLabel("Ce qui ferait changer le plan").fill("Vent fort");
  await page.getByRole("button", { name: "Reporter la sortie" }).click();
  await page.getByRole("button", { name: "Laisser" }).click();
  await expect(page.getByRole("button", { name: "Reporter la sortie" })).toBeFocused();
  await page.getByRole("button", { name: "Annuler la sortie" }).click();
  await expect(banner(page)).toBeFocused();
  await expect(banner(page)).toHaveRole("status");
  await banner(page).getByRole("button", { name: "Reprendre cette sortie" }).click();
  await expect(title(page)).toBeFocused();
  await step(page, "Lieu et date").click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await openStep(page, "Repli");
  await page.getByRole("button", { name: "C’est toujours valable" }).click();
  await expect(title(page)).toBeFocused();
});

test("un retour supprimé se remet, et le focus suit", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Conditions");
  const add = page.getByRole("button", { name: "Ajouter un retour" });
  await add.click();
  await page.getByRole("button", { name: "Laisser" }).click();
  await expect(add).toBeFocused();
  await add.click();
  await page.getByLabel("Ce qui a été vu").fill("Plaques sous le col");
  await page.getByRole("button", { name: "Garder" }).click();
  await expect(add).toBeFocused();
  const returns = page.getByRole("region", { name: "Retours de terrain" });
  await returns.getByRole("button", { name: "Supprimer : Plaques sous le col" }).click();
  await expect(returns).toContainText("Supprimé.");
  await expect(returns).toContainText("Aucun retour de terrain noté");
  const back = returns.getByRole("button", { name: "Remettre" });
  await expect(back).toBeFocused();
  await back.click();
  await expect(returns).toContainText("Plaques sous le col");
  await expect(returns.getByRole("button", { name: "Modifier : Plaques sous le col" })).toBeFocused();
});

test("préparations illisibles : la page le dit au lieu de n'en montrer aucune", async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new Error("stockage coupé");
    };
  });
  await page.goto("/fr/preparer");
  await expect(page.getByRole("alert").filter({ hasText: "Impossible de lire les préparations de cet appareil." })).toBeVisible();
});

test("à 1440 px, la source et la limite de la prévision se lisent avant les créneaux", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await chooseMassif(page);
  await setDay(page, day(1));
  await next(page).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("figure")).toBeVisible();
  const place = (locator: ReturnType<Page["locator"]>) => locator.evaluate((element) => element.getBoundingClientRect());
  const slots = await place(page.getByRole("heading", { name: /Matin/ }));
  for (const line of [page.getByRole("link", { name: /^Open-Meteo/ }).first(), page.getByText("Calcul de modèle, pas une mesure.", { exact: false }), page.getByText("centre approximatif du massif", { exact: false })]) {
    expect((await place(line)).bottom).toBeLessThan(slots.top);
  }
  // Les quatre créneaux en entier, isotherme comprise : rien ne passe sous la barre.
  const barTop = (await place(bar(page))).top;
  for (const value of await page.locator(".prep-slots dd").all()) expect((await place(value)).bottom).toBeLessThanOrEqual(barTop);
});

test("les signes vus se cochent sur un retour, avec leur pictogramme ; aucune case « rien vu »", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Conditions");
  await page.getByRole("button", { name: "Ajouter un retour" }).click();
  await expect(page.getByRole("group", { name: "Signes vus (facultatif)" }).getByRole("checkbox")).toHaveCount(4);
  await expect(page.getByRole("group", { name: "Signes vus (facultatif)" })).not.toContainText(/aucun|rien/i);
  await page.getByLabel("Ce qui a été vu").fill("Bruit sous les skis");
  await page.getByRole("checkbox", { name: "Signe de danger (bruit sourd, fissure)" }).check();
  await page.getByRole("button", { name: "Garder" }).click();
  const returns = page.getByRole("region", { name: "Retours de terrain" });
  const seen = returns.getByRole("list", { name: "Signes notés" });
  await expect(seen).toContainText("Signe de danger");
  await expect(seen.locator('[data-picto="signe"]')).toBeVisible();
  await openStep(page, "Relire");
  await expect(page.getByRole("region", { name: "Retours et notes" })).toContainText("Signes notés : Signe de danger (bruit sourd, fissure)");
});

test("les cotations de l’itinéraire gardé s’affichent avec pictogramme, échelle, source et date", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const origin = 'source="c2c" id="1" name="Course fictive" pageUrl="https://www.camptocamp.org/routes/1" licenceName="CC-BY-SA-3.0" licenceUrl="https://creativecommons.org/licenses/by-sa/3.0/" attributionUrl="https://www.camptocamp.org/routes/history/1/fr" modified="2021-10-02" copied="2026-12-20" cut="false" gaps="false"';
    const grades = [["cotation globale", "PD+"], ["risques objectifs", "X2"], ["exposition, ski", "E2"]].map(([scale, value]) => `<alpisafe:grade scale="${scale}" value="${value}"/>`).join("");
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({
        version: 1, id: "cotee", savedAt: "2026-12-20T10:00:00.000Z", title: "Course fictive",
        main: { fileName: "c.gpx", demo: false, text: `<gpx version="1.1" creator="AlpiSafe" xmlns:alpisafe="https://alpisafe.fr/gpx/1"><metadata><link href="https://www.camptocamp.org/routes/1"/><extensions><alpisafe:origin ${origin}>${grades}</alpisafe:origin></extensions></metadata><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>` },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer/relire?sortie=cotee");
  const ratings = page.getByRole("region", { name: "Cotations lues sur camptocamp" });
  await expect(ratings).toContainText("PD+");
  await expect(ratings).toContainText("Risques objectifs");
  // L'année est écrite : une fiche de 2021 ne doit pas se lire comme une fiche de cet automne.
  await expect(ratings).toContainText("Fiche modifiée le 2 octobre 2021");
  await expect(ratings).toContainText("copiée le 20 décembre 2026");
  await expect(ratings.locator(".pill")).toHaveText("ancienne");
  // Les crans vides se voient : sans eux, « 3 sur 7 » ne se lit pas.
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect(await ratings.locator(".risk-gauge i:not([data-on])").first().evaluate((cell) => {
      const light = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.map(Number).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
      };
      const style = getComputedStyle(cell);
      const [a, b] = [light(style.borderTopColor), light(getComputedStyle(cell.closest("section")!).backgroundColor)];
      return parseFloat(style.borderTopWidth) === 0 ? 1 : Math.max(a, b) / Math.min(a, b);
    }), colorScheme).toBeGreaterThanOrEqual(3);
  }
  // Sur le papier les fonds disparaissent : les crans pleins gardent le leur, les vides leur contour.
  await page.emulateMedia({ media: "print" });
  const paper = (selector: string) => ratings.locator(selector).first().evaluate((cell) => [getComputedStyle(cell).backgroundColor, getComputedStyle(cell).borderTopColor]);
  expect((await paper(".risk-gauge i[data-on]"))[0]).not.toBe("rgba(0, 0, 0, 0)");
  expect((await paper(".risk-gauge i:not([data-on])"))[1]).not.toBe("rgba(0, 0, 0, 0)");
  await expect(ratings).toContainText("à vérifier");
  await expect(ratings.locator("[data-picto]")).toHaveCount(3);
  await expect(ratings.getByRole("link", { name: "Voir la fiche" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/1");
  // Le crédit mène aux auteurs, comme sur la carte.
  await expect(ratings.getByRole("link", { name: /contributeurs de camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/1/fr");
});

test("zone sans réponse : les sources sont nommées, jamais « aucun itinéraire », et la demande est datée", async ({ page, network }) => {
  await chooseMassif(page);
  network.down.add("c2c");
  network.down.add("osm");
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  await expect(zone).toContainText("camptocamp n’a pas répondu");
  await expect(zone).toContainText("OpenStreetMap n’a pas répondu");
  await expect(zone).toContainText(/Demandé le .+ à \d+\sh\s\d\d · camptocamp et OpenStreetMap\./);
  await expect(zone).not.toContainText("Aucun itinéraire");
  // Deux avis, deux nappes séparées : collés, ils se lisaient comme un seul.
  // Lus dans la même image : ils montent à leur apparition, et deux lectures séparées faussent l'écart.
  const gap = await zone.getByRole("alert").evaluateAll(([first, second]) => second!.getBoundingClientRect().top - first!.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(8);
});

test("zone : une source manque, la liste de l'autre reste et la manquante est nommée", async ({ page, network }) => {
  await chooseMassif(page);
  network.down.add("c2c");
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  await expect(zone).toContainText("camptocamp n’a pas répondu");
  await expect(zone).not.toContainText("OpenStreetMap n’a pas répondu");
  await expect(zone.getByRole("button").first()).toBeVisible();
});

test("page Météo sans date : la phrase ne renvoie pas à la météo, la nuit est annoncée", async ({ page }) => {
  await chooseMassif(page);
  await next(page).click();
  await expect(page.getByText("La prévision du lieu, de la nuit au soir, en quatre créneaux.")).toBeVisible();
  await expect(page.getByText("Date pas encore fixée. Choisis le jour à regarder, ou ajoute ta date.")).toBeVisible();
  await expect(page.getByText("revenir à la météo plus tard", { exact: false }).filter({ visible: true })).toHaveCount(0);
});
test("zone : les sentiers proches ne chassent pas camptocamp, et la coupe de la liste est dite", async ({ page }) => {
  await chooseMassif(page);
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  await expect(zone.getByRole("listitem")).toHaveCount(12);
  await expect(zone.getByRole("link", { name: /Fiche camptocamp/ }).first()).toBeVisible();
  await expect(zone).toContainText(/12 affichés sur \d+ reçus\. Déplace la carte pour chercher ailleurs\./);
});

test("zone : chaque ligne dit la cotation de la source, le filtre suit une échelle et se réinitialise", async ({ page }) => {
  await chooseMassif(page);
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  const rows = zone.getByRole("listitem");
  await expect(rows).toHaveCount(12);
  await expect(rows.filter({ hasText: "OpenStreetMap" }).first()).toContainText("sans cotation dans la source");
  await expect(rows.filter({ hasText: /(Randonnée|Cotation globale|Ski, globale \(Labande\)) : \S+/ }).first()).toBeVisible();
  const toggle = zone.getByRole("button", { name: /Filtrer les résultats/ });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toContainText("Aucun filtre");
  await toggle.click();
  await expect(zone.locator('optgroup[label="Autres indications (pas une difficulté)"] option[value="engagement"]')).toHaveCount(1);
  await zone.getByLabel("Cotation à filtrer").selectOption("cotation globale");
  await expect(zone).toContainText("puis ED4 à ED7.");
  await zone.getByLabel("Cotation jusqu’à").selectOption("PD");
  await expect(zone).toContainText("Rester sous un degré ne dit pas qu’un itinéraire est à ta portée.");
  await expect(zone.getByRole("status").filter({ hasText: /^4 itinéraires passent tes filtres sur \d+ reçus ; 4 affichés\.$/ })).toBeVisible();
  await expect(rows).toHaveCount(4);
  const missing = zone.getByRole("checkbox", { name: /^Montrer aussi les itinéraires sans degré connu sur cette échelle : \d+$/ });
  await expect(missing).not.toBeChecked();
  await expect(zone).toContainText("Sans cotation, la difficulté est inconnue : ça ne veut pas dire facile.");
  await missing.check();
  await expect(rows).toHaveCount(12);
  await zone.getByRole("button", { name: "Réinitialiser les filtres" }).click();
  await expect(toggle).toBeFocused();
  await expect(toggle).toContainText("Aucun filtre");
  await expect(zone).toContainText(/12 affichés sur \d+ reçus\. Déplace la carte pour chercher ailleurs\./);
});

test("zone : le code du filtre n'est demandé qu'après la recherche", async ({ page }) => {
  const scripts: Array<Promise<string>> = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response.text().catch(() => ""));
  });
  const loaded = async () => (await Promise.all(scripts)).some((code) => code.includes("Autres indications (pas une difficult"));
  await chooseMassif(page);
  await page.waitForLoadState("networkidle");
  expect(await loaded()).toBe(false);
  await page.getByRole("button", { name: /autour de Vanoise/ }).click();
  await expect(page.getByRole("button", { name: /Filtrer les résultats/ })).toBeVisible();
  expect(await loaded()).toBe(true);
});

/** Une sortie posée dans le navigateur : les états que les données des parcours ne donnent pas à heure fixe. */
async function seed(page: Page, prep: Record<string, unknown>, main: Record<string, unknown> | null = null, extra: Record<string, unknown> = {}) {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate((outing) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put(outing);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep, ...(main && { main }), ...extra });
}
const fictivePlace = { kind: "lieu", name: "Col Fictif", where: "", lat: 45.38, lng: 6.83, zoom: 11, source: "ign", url: null };

test("copie gardée : un créneau sans données n'est pas « aucun phénomène », la neige et les précipitations y sont", async ({ page }) => {
  const empty = { lowestTemperature: null, highestTemperature: null, strongestGust: { value: null, time: null }, precipitation: null, snowfall: null, lowestFreezing: null, highestFreezing: null, phenomena: [] };
  const full = { ...empty, missing: 0, lowestTemperature: -5, highestTemperature: -2, precipitation: 2.4, snowfall: 1.7 };
  await seed(page, {
    place: fictivePlace,
    weather: { read: { askedAt: Date.parse("2026-11-02T10:00:00Z"), day: "2026-11-03", copy: { runAt: null, elevation: null, timezone: "Europe/Paris", slots: [{ ...empty, id: "nuit", missing: 6 }, { ...full, id: "matin" }, { ...full, id: "apres-midi" }, { ...full, id: "soir" }] } }, note: "" },
    basis: { meteo: { place: "45.3800,6.8300", placeName: "Col Fictif", when: "" } },
  });
  await page.goto("/fr/preparer/relire?sortie=posee");
  const table = page.getByRole("table");
  const cell = (row: string, column: number) => table.getByRole("row", { name: new RegExp(`^${row}`) }).getByRole("cell").nth(column);
  await expect(cell("Temps", 0)).toHaveText("non fournie");
  await expect(cell("Temps", 1)).toHaveText("Aucun phénomène écrit");
  await expect(cell("Précipitations", 1)).toHaveText("2,4 mm");
  await expect(cell("Neige", 1)).toHaveText("1,7 cm");
  await expect(cell("Neige", 0)).toHaveText("non fournie");
});

test("un itinéraire sans tracé garde le lien vers sa fiche source", async ({ page }) => {
  await seed(page, { place: { ...fictivePlace, kind: "itineraire", name: "Arête Fictive", source: "c2c", url: "https://www.camptocamp.org/routes/1" } });
  await page.goto("/fr/preparer?sortie=posee");
  await expect(page.getByText("Aucun tracé fourni.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir ou corriger sur camptocamp (nouvel onglet)" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/1");
});

test("petite carte sans WebGL : la page le dit au lieu d'un cadre vide", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith("webgl") ? null : (original as (...args: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof original;
  });
  await chooseMassif(page);
  await expect(saved(page)).toBeVisible();
  await page.goto(page.url().replace("/fr/preparer", "/fr/preparer/organisation"));
  await expect(page.getByText("La carte ne s’affiche pas sur cet appareil. Le reste de la préparation marche sans elle.")).toBeVisible();
});

test("les textes ne disent que ce qui est vrai : repli sans date, danger sans tracé, ce qu'AlpiSafe n'évalue pas", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Repli");
  await page.getByRole("button", { name: "Reporter la sortie" }).click();
  await expect(page.getByRole("button", { name: "Reporter sans date" })).toBeVisible();
  await step(page, "Relire").click();
  await expect(page.getByText("ce qu’AlpiSafe n’évalue pas.", { exact: false })).toBeVisible();
  const unknown = page.getByRole("region", { name: "Pas évalué" });
  await expect(unknown).toContainText("Danger d’avalanche");
  await expect(unknown).not.toContainText("sur le tracé");
});

const bulletinPart = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });
const notesPart = (page: Page) => page.getByRole("region", { name: "Retours et notes" });

/** Conditions : le bulletin du massif, fictif, lu comme le ferait la personne. */
async function readBra(page: Page) {
  await openStep(page, "Conditions");
  await page.getByRole("button", { name: "Lire le bulletin" }).click();
  await expect(page.getByText(/^Degré \d sur 5/).filter({ visible: true }).first()).toBeVisible();
}

test("fiche : le bulletin lu et les retours se retrouvent sur Relire après rechargement, puis s'impriment", async ({ page }) => {
  await page.addInitScript(() => {
    window.print = () => void Object.assign(window, { printed: true });
  });
  await chooseMassif(page);
  await setDay(page, day(0));
  await openStep(page, "Relire");
  await expect(bulletinPart(page)).toContainText("Aucun bulletin d’avalanche lu.");

  await openStep(page, "Conditions");
  await page.getByRole("button", { name: "Ajouter un retour" }).click();
  await page.getByLabel("Ce qui a été vu").fill("Plaques sous le col fictif");
  await page.getByLabel("Date d’observation").fill(day(-1));
  await page.getByLabel("Source", { exact: true }).fill("Gardien fictif");
  await page.getByRole("button", { name: "Garder" }).click();
  await page.getByRole("button", { name: "Ajouter une note" }).click();
  await page.getByLabel("Ce que tu en penses").fill("Note fictive à moi");
  await page.getByRole("button", { name: "Garder" }).click();
  await readBra(page);
  await openStep(page, "Relire");
  await expect(saved(page)).toBeVisible();
  await page.reload();

  const bulletin = bulletinPart(page);
  await expect(bulletin.getByRole("heading", { name: "Météo-France" })).toBeVisible();
  await expect(bulletin).toContainText("Massif luVanoise");
  await expect(bulletin).toContainText(/Degré \d sur 5 : /);
  await expect(bulletin).toContainText(/jusqu’au .+ à \d\d\sh\s\d\d, heure de Paris/);
  // Le degré le plus élevé d'abord, comme à l'étape Conditions.
  await expect(bulletin.locator(".danger-level strong")).toHaveText(["Degré 3 sur 5 : marqué", "Degré 2 sur 5 : limité"]);
  await expect(bulletin).toContainText("Licence Ouverte 2.0");
  await expect(bulletin.getByRole("link", { name: "https://meteofrance.com/meteo-montagne" })).toBeVisible();
  await expect(bulletin).not.toContainText("ne couvre pas");
  await expect(notesPart(page)).toContainText("Plaques sous le col fictif");
  await expect(notesPart(page)).toContainText(/Observé hier \(.+\) · Source : Gardien fictif/);
  await expect(notesPart(page)).toContainText("Note fictive à moi");
  await expect(page.getByRole("region", { name: "Renseigné" })).not.toContainText("Plaques sous le col fictif");
  await expect(page.getByRole("region", { name: "Pas évalué" })).toContainText("Lis le bulletin d’avalanche en entier.");
  // Lire un bulletin ne coche rien.
  await expect(page.getByRole("checkbox", { name: "Conditions : je valide" })).not.toBeChecked();

  await expect(page.getByText("Tes notes personnelles sont imprimées aussi.")).toBeVisible();
  await expect(page.getByText(/^Fiche imprimée le/)).toBeHidden();
  await page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" }).click();
  expect(await page.evaluate(() => (window as unknown as { printed?: boolean }).printed)).toBe(true);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);

  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeHidden();
  await expect(page.getByText(/^Fiche imprimée le .+\d{4} à \d\d\sh\s\d\d\.$/)).toBeVisible();
  // Les degrés ne quittent pas leur source d'une page à l'autre.
  await expect(bulletin.locator(".prep-extract")).toHaveCSS("break-inside", "avoid");
  await expect(notesPart(page)).toContainText("Note fictive à moi");
  await expect(bulletin.getByRole("link", { name: "https://meteofrance.com/meteo-montagne" })).toBeVisible();
  // Sans couleur, les barres pleines du degré restent pleines et les vides restent vides.
  const bars = await bulletin.locator(".danger-icon").first().locator("rect").evaluateAll((rects) => rects.map((rect) => getComputedStyle(rect).fill));
  expect(new Set(bars)).toEqual(new Set(["rgb(0, 0, 0)", "none"]));
});

test("fiche : jour non couvert, lieu changé ; un échec de lecture n'efface pas l'extrait", async ({ page, network }) => {
  await chooseMassif(page);
  await setDay(page, day(4));
  await readBra(page);
  await openStep(page, "Relire");
  await expect(bulletinPart(page)).toContainText("Ce bulletin ne couvre pas le jour de ta sortie");

  network.down.add("bra");
  await openStep(page, "Conditions");
  await page.reload();
  await page.getByRole("button", { name: "Lire le bulletin" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Bulletin" }).first()).toBeVisible();
  await openStep(page, "Relire");
  await expect(bulletinPart(page).getByRole("heading", { name: "Météo-France" })).toBeVisible();

  await step(page, "Lieu et date").click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await openStep(page, "Relire");
  await expect(bulletinPart(page)).toContainText("Un bulletin lu pour un autre lieu n’est pas repris.");
  await expect(bulletinPart(page).getByRole("heading", { name: "Météo-France" })).toHaveCount(0);
});

test("fiche : un bulletin expiré depuis la lecture ne montre plus ses degrés", async ({ page }) => {
  const hour = 3_600_000;
  const validTo = Date.now() - hour;
  await seed(page, {
    place: fictivePlace,
    bulletins: { slf: { service: "slf", zone: "Région Fictive", authors: [], place: "45.3800,6.8300", readAt: validTo - 5 * hour, publishedAt: validTo - 24 * hour, validFrom: validTo - 24 * hour, validTo, ratings: [{ level: 3, word: "marqué" }], problems: [], aspects: [], warning: "" } },
  });
  await page.goto("/fr/preparer/relire?sortie=posee");
  await expect(bulletinPart(page)).toContainText(/Ce bulletin a expiré le .+, heure suisse/);
  await expect(bulletinPart(page)).not.toContainText("sur 5");
  await expect(bulletinPart(page).getByRole("link", { name: /slf\.ch/ })).toBeVisible();
});

for (const [what, names, credit] of [
  ["avec leurs noms", ["Autrice Fictive", "Auteur Fictif"], "Contributeurs : Autrice Fictive, Auteur Fictif."],
  ["sans noms lus", [], "Contributeurs : voir la page camptocamp."],
] as const) {
  test(`trace camptocamp jointe ${what} : contributeurs, licence et page, sur Lieu et sur Relire`, async ({ page }) => {
    await seed(page, { place: { ...fictivePlace, kind: "itineraire", name: "Course fictive", source: "c2c", url: "https://www.camptocamp.org/routes/1" } }, c2cTrace([...names]));
    for (const path of ["/fr/preparer", "/fr/preparer/relire"]) {
      await page.goto(`${path}?sortie=posee`);
      const origin = path === "/fr/preparer" ? page.locator(".prep-track") : page.getByRole("region", { name: "Cotations lues sur camptocamp" });
      await expect(origin).toContainText(credit);
      await expect(origin.getByRole("link", { name: "Texte de la licence CC BY-SA (nouvel onglet)" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/3.0/");
      await expect(origin.locator('a[href="https://www.camptocamp.org/routes/1"]')).toBeVisible();
      // Le crédit n'est écrit qu'une fois par page.
      await expect(page.getByText(credit)).toHaveCount(1);
    }
  });
}

test("fiche camptocamp sans cotation : Relire dit l'origine de la trace et son crédit", async ({ page }) => {
  await seed(page, { place: { ...fictivePlace, kind: "itineraire", name: "Course fictive", source: "c2c", url: "https://www.camptocamp.org/routes/1" } }, c2cTrace(["Autrice Fictive"], ""));
  await page.goto("/fr/preparer/relire?sortie=posee");
  const origin = page.getByRole("region", { name: "Trace lue sur camptocamp" });
  await expect(origin).toContainText("Fiche non cotée");
  await expect(origin).toContainText("Tracé de contributeurs, approximatif, non vérifié par AlpiSafe.");
  await expect(origin).toContainText("Fiche modifiée le 2 octobre 2025");
  await expect(origin).toContainText("Contributeurs : Autrice Fictive.");
  await expect(origin.getByRole("link", { name: /contributeurs de camptocamp/ })).toHaveAttribute("href", "https://www.camptocamp.org/routes/history/1/fr");
  await expect(origin.getByRole("link", { name: "Texte de la licence CC BY-SA (nouvel onglet)" })).toBeVisible();
  await expect(origin.getByRole("link", { name: "Voir la fiche" })).toHaveAttribute("href", "https://www.camptocamp.org/routes/1");
});

test("trace OpenStreetMap jointe : Relire dit son origine, l’attribution ODbL et la licence", async ({ page }) => {
  const { relation, licence, track } = osmTrace();
  await seed(page, { place: { ...fictivePlace, kind: "itineraire", name: "Sentier fictif", source: "osm", url: relation } }, track);
  await page.goto("/fr/preparer/relire?sortie=posee");
  const block = page.getByRole("region", { name: "Trace lue sur OpenStreetMap" });
  await expect(block).toContainText("Tracé de contributeurs, approximatif, non vérifié par AlpiSafe.");
  await expect(block).toContainText("Liste des chemins modifiée le 2 octobre 2020");
  await expect(block).toContainText("ancienne");
  await expect(block).toContainText("copiée le 20 décembre 2026");
  await expect(block).toContainText("mountain_hiking");
  await expect(block.getByRole("link", { name: "© contributeurs OpenStreetMap, ODbL" })).toHaveAttribute("href", relation);
  await expect(block.getByRole("link", { name: "Voir la relation sur OpenStreetMap (nouvel onglet)" })).toHaveAttribute("href", relation);
  await expect(block.getByRole("link", { name: "Texte de la licence ODbL (nouvel onglet)" })).toHaveAttribute("href", licence);
});

for (const [source, url, history, attribution, licenceName, licence] of [
  ["c2c", "https://www.camptocamp.org/routes/1", "https://www.camptocamp.org/routes/history/1/fr", "Itinéraire © contributeurs de camptocamp.org, CC BY-SA", "Texte de la licence CC BY-SA (nouvel onglet)", "https://creativecommons.org/licenses/by-sa/3.0/"],
  ["osm", "https://www.openstreetmap.org/relation/42", "https://www.openstreetmap.org/relation/42", "© contributeurs OpenStreetMap, ODbL", "Texte de la licence ODbL (nouvel onglet)", "https://opendatacommons.org/licenses/odbl/1-0/"],
] as const) {
  test(`fiche ${source} gardée sans tracé : Relire dit l’origine, la page et le crédit`, async ({ page }) => {
    await seed(page, { place: { ...fictivePlace, kind: "itineraire", name: "Arête Fictive", source, url } });
    await page.goto("/fr/preparer/relire?sortie=posee");
    const block = page.getByRole("region", { name: "Itinéraire sans tracé" });
    await expect(block).toContainText("Arête Fictive : aucun tracé joint.");
    await expect(block.getByRole("link", { name: attribution })).toHaveAttribute("href", history);
    await expect(block.locator(`a[href="${url}"]`).filter({ hasText: "(nouvel onglet)" })).toBeVisible();
    await expect(block.getByRole("link", { name: licenceName })).toHaveAttribute("href", licence);
    if (source === "c2c") await expect(block).toContainText("Contributeurs : voir la page camptocamp.");
  });
}

/** Catalogue fictif, posé le long de `ligne-fictive.gpx` : les parcours ne lisent jamais les fichiers publiés. */
const fiche = (id: string, name: string | null, lat: number, lng: number, part: Record<string, unknown> = {}) => ({
  id, name, otherNames: [], category: "refuge", lat, lng, altitude: 1900, countries: ["FR"], region: null, massif: null, references: [], claims: [], missingSince: null, ...part,
});
const keeper = () => ({ field: "gardiennage", value: "garde", source: "osm", sourceDate: day(-1), collectedOn: day(-1), confirmedOn: day(-1), author: null, level: "declare", validDays: null });
async function catalogueWith(page: Page, structures: unknown[], { cell = "N45E006", broken = (() => false) as (file: string) => boolean, hold = (() => undefined) as (file: string) => Promise<void> | undefined } = {}) {
  const asked: string[] = [];
  await page.route("**/data/refuges/**", async (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop()!;
    asked.push(file);
    await hold(file);
    if (broken(file)) return route.fulfill({ status: 500, body: "" });
    if (file === "points.json") return route.fulfill({ json: packPoints(structures as Structure[]) });
    return route.fulfill({ json: file === "index.json" ? { cells: { [cell]: structures.length }, dataDate: "2026-12-23" } : { structures } });
  });
  return asked;
}
async function importTrack(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await openStep(page, "Organisation");
}
const around = (page: Page) => page.getByRole("region", { name: /^Refuges et abris autour du/ });
const alongTrack = [
  fiche("r1", "Refuge du Trait", 45.9275, 6.8751, { claims: [keeper()] }),
  fiche("r2", "Cabane du Détour", 45.9275, 6.8828, { category: "cabane" }),
  fiche("r3", "Refuge Lointain", 45.9275, 6.901),
  fiche("r4", null, 45.93, 6.8752, { category: "abri", altitude: null }),
];

test("refuges autour de la trace : deux groupes, rayon au choix, choix pour la nuit", async ({ page }) => {
  await catalogueWith(page, alongTrack);
  await importTrack(page);
  const block = around(page);
  await expect(block.getByRole("heading", { name: "Sur le parcours" })).toBeVisible();
  const first = block.getByRole("listitem").filter({ hasText: "Refuge du Trait" });
  await expect(first).toContainText("Refuge · 1 900 m · à moins de 100 m à vol d’oiseau");
  await expect(first).toContainText("Gardiennage : Gardé (déclaré)");
  await expect(first).toContainText("Ouverture : Inconnue (aucune information)");
  await expect(block.getByRole("listitem").filter({ hasText: "Cabane du Détour" })).toContainText("environ 600 m à vol d’oiseau");
  await expect(block.getByRole("listitem").filter({ hasText: "Abri sans nom" })).toContainText("Altitude inconnue");
  // Deux états sans aucune information : une seule ligne le dit.
  await expect(block.getByRole("listitem").filter({ hasText: "Abri sans nom" })).toContainText("Ouverture et gardiennage : inconnus (aucune information)");
  await expect(block.getByText("Refuge Lointain")).toHaveCount(0);
  await expect(block).toContainText("jamais une solution de secours garantie");
  await expect(block).toContainText("données du 23 décembre 2026");
  await expect(block.getByRole("link", { name: "Voir la fiche : Refuge du Trait (nouvel onglet)" })).toHaveAttribute("href", "/fr/refuges?fiche=r1");
  await expect(block.getByRole("button", { name: /^Choisir/ })).toHaveCount(0);

  await block.getByRole("radio", { name: "3 km" }).check();
  await expect(block.getByText("Refuge Lointain")).toBeVisible();
  await block.getByRole("radio", { name: "500 m" }).check();
  await expect(block.getByText("Cabane du Détour")).toHaveCount(0);

  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await expect(block.getByRole("button", { name: /^Choisir/ })).toHaveCount(1);
  await block.getByRole("button", { name: "Choisir Refuge du Trait" }).click();
  await expect(page.getByRole("textbox", { name: "Refuge", exact: true })).toHaveValue("Refuge du Trait");
  await expect(block.getByText("Noté pour la nuit : Refuge du Trait.")).toBeVisible();
  await page.getByRole("textbox", { name: "Refuge", exact: true }).fill("Un autre toit");
  await expect(block.getByText(/Noté pour la nuit/)).toHaveCount(0);
  await block.getByRole("button", { name: "Choisir Refuge du Trait" }).click();
  await expect(block.getByText("Noté pour la nuit : Refuge du Trait.")).toBeVisible();

  await page.getByRole("button", { name: "Lister les refuges proches" }).click();
  const hut = page.getByRole("button", { name: "Choisir Gîte Imaginaire" });
  // Jamais « à 0 km » : tout près, la distance est dite comme dans la liste du catalogue.
  await expect(hut).toContainText(/Gîte d'étape · 2\s100\sm · à moins de 100 m du tracé/);
  await expect(hut.getByText("Choisir", { exact: true })).toBeVisible();
  await expect(hut).toHaveAccessibleDescription(/2\s100\sm · à moins de 100 m du tracé/);
  await expect(page.getByRole("button", { name: "Choisir Cabane Inventée" })).toContainText("État indiqué : Fermée");
  // Sans altitude déclarée par refuges.info, c'est dit plutôt que tenu pour silencieux.
  await expect(page.getByRole("button", { name: "Choisir Cabane Inventée" })).toContainText("altitude inconnue");
});

test("refuges autour de la trace : lien de réservation selon le pays, limites dites une fois", async ({ page }) => {
  await catalogueWith(page, [
    fiche("r1", "Hütte fictive", 45.9275, 6.8751, { countries: ["AT"] }),
    fiche("r2", "Refuge sans lien", 45.9275, 6.8752),
  ]);
  await importTrack(page);
  const block = around(page);
  await expect(block.getByRole("link", { name: "Chercher ce refuge dans l’outil des clubs alpins (il n’y est peut-être pas) : Hütte fictive" }))
    .toHaveAttribute("href", "https://caa.alpenverein.at/service/bettencheck.html");
  await expect(block.getByRole("link", { name: /outil des clubs alpins|réserver/ })).toHaveCount(1);
  await expect(block.getByText("AlpiSafe ne connaît pas les places. Un refuge absent de l’outil n’est pas complet pour autant. Un refuge ouvert ne rend pas son accès praticable.")).toHaveCount(1);
});

test("plus de huit lieux : la suite s'affiche à la demande et prend le focus", async ({ page }) => {
  await catalogueWith(page, Array.from({ length: 10 }, (_, i) => fiche(`r${i}`, `Refuge fictif ${i}`, 45.921 + i / 1000, 6.875)));
  await importTrack(page);
  const block = around(page);
  await expect(block.getByRole("listitem")).toHaveCount(8);
  await block.getByRole("button", { name: "Afficher la suite : Sur le parcours" }).click();
  await expect(block.getByRole("listitem")).toHaveCount(10);
  await expect(block.getByRole("listitem").nth(8).getByRole("link")).toBeFocused();
});

test("catalogue en échec : la page le dit sans annoncer « aucun », et réessaie", async ({ page }) => {
  let broken = true;
  await catalogueWith(page, alongTrack, { broken: () => broken });
  await importTrack(page);
  const block = around(page);
  await expect(block.getByRole("alert")).toHaveText("Le catalogue des refuges et abris n’a pas pu être lu.");
  await expect(block).not.toContainText(/aucun refuge|ne couvre pas/);
  broken = false;
  await block.getByRole("button", { name: "Réessayer" }).click();
  await expect(block.getByText("Refuge du Trait")).toBeVisible();
});

test("trace hors des cases du catalogue : zone non couverte, pas « aucun refuge »", async ({ page }) => {
  await catalogueWith(page, [], { cell: "N43E001" });
  await importTrack(page);
  await expect(around(page)).toContainText("Le catalogue ne couvre pas cette zone.");
  await expect(around(page)).not.toContainText("aucun refuge ni abri");
});

test("lieu sans trace : un cercle autour du lieu, dit comme tel, sans choix de rayon", async ({ page }) => {
  await catalogueWith(page, [fiche("r1", "Refuge du Col", 45.385, 6.83)]);
  await seed(page, { place: fictivePlace });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  const block = page.getByRole("region", { name: "Refuges et abris autour du lieu" });
  await expect(block).toContainText("cercle de 8 km autour du lieu");
  await expect(block.getByRole("heading", { name: "Autour du lieu", exact: true })).toBeVisible();
  await expect(block.getByText("Refuge du Col")).toBeVisible();
  await expect(block.getByRole("radio")).toHaveCount(0);
});

test("massif sans trace : une invitation à joindre un tracé, aucune liste ni lecture du catalogue", async ({ page }) => {
  const asked = await catalogueWith(page, alongTrack);
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await expect(around(page).getByRole("link", { name: "Joindre un tracé" })).toBeVisible();
  await expect(around(page).getByRole("listitem")).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("trace illisible : la recherche part du lieu, et la page le dit", async ({ page }) => {
  await catalogueWith(page, [fiche("r1", "Refuge du Col", 45.385, 6.83)]);
  await seed(page, { place: fictivePlace, night: { planned: true, hut: "", booking: "a-faire", bookedFor: "", bookedHut: "" } }, { fileName: "x.gpx", demo: false, text: "pas une trace" });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  await expect(around(page)).toContainText("Refuge du Col");
  await expect(around(page)).toContainText("La trace jointe n’a pas pu être lue");
  await expect(page.getByRole("button", { name: "Lister les refuges proches" })).toBeEnabled();
});

test("sortie faite : Relire se lit au passé ; en préparation, rien ne change", async ({ page }) => {
  await seedCarnet(page, [
    carnetOuting({ id: "faite", status: "faite", done: { on: day(-3), note: "" } }),
    carnetOuting({ id: "temoin" }),
  ]);
  await page.goto("/fr/preparer/relire?sortie=faite");
  await expect(page.getByText("Ce que tu as noté, et ce qu’AlpiSafe n’évalue pas.")).toBeVisible();
  await expect(page.getByRole("region", { name: /À vérifier/ })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  const filled = page.getByRole("region", { name: "Renseigné" });
  await expect(filled).toContainText("Prévision, retour de terrain, heure de départ, repli.");
  await expect(page.locator(".prep-sheet-title")).not.toContainText("date pas encore fixée");
  await expect(page.getByRole("region", { name: "Pas évalué" })).not.toContainText("Lis le bulletin");
  await expect(bulletinPart(page)).not.toContainText("Lis-le");
  await expect(step(page, "Météo")).toContainText("Non noté");
  await expect(bar(page)).not.toContainText(/À compléter|À revoir/);
  await expect(page.getByRole("link", { name: /^Reprendre/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Donner le programme" })).toHaveCount(0);
  const mine = page.getByRole("link", { name: "Voir mes préparations" });
  await expect(mine).toHaveCount(1);
  await expect(mine).toHaveClass("button button-primary");
  await expect(mine).toHaveAttribute("href", "/fr/sorties");

  await page.goto("/fr/preparer/relire?sortie=temoin");
  await expect(page.getByRole("region", { name: /À vérifier/ })).toContainText("Prévision pas lue.");
  await expect(page.getByRole("link", { name: "Reprendre : Météo" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Donner le programme" })).toBeVisible();
  await expect(page.getByText("ce qu’il reste à vérifier", { exact: false })).toBeVisible();
});

test("un refuge se note sans nuit prévue, se retrouve après rechargement avec son crédit, puis se retire", async ({ page, network }) => {
  await chooseMassif(page);
  await openStep(page, "Organisation");
  const before = network.requests.filter(({ url }) => url.includes("refuges.info")).length;
  await openHuts(page);
  await expect(hutsFold(page)).toContainText("Aucun refuge noté.");
  expect(network.requests.filter(({ url }) => url.includes("refuges.info"))).toHaveLength(before);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Gîte Imaginaire");
  await expect(noteImaginary(page)).toHaveCount(0);
  await expect(hutsFold(page).locator("summary")).toContainText("1 noté");
  await expect(page.getByText("Rien de noté.", { exact: false })).toHaveCount(0);
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await openHuts(page);
  const hut = keptHuts(page);
  await expect(hut).toHaveCount(1);
  await expect(hut).toContainText("Gîte Imaginaire");
  await expect(hut).toContainText(/Gîte d'étape · 2\s100\sm · 12 places indiquées · État inconnu : ni ouvert ni fermé/);
  await expect(hut).toContainText(/copié le \d{1,2}(er)? \S+ \d{4}/);
  await expect(hut.getByRole("link", { name: /Voir la fiche sur refuges\.info/ })).toHaveAttribute("href", "https://www.refuges.info/point/1/fictif/");
  await expect(hutsFold(page)).toContainText("© Les contributeurs de Refuges.info");
  await expect(hutsFold(page)).toContainText("un refuge noté ici n’est pas un refuge ouvert");
  await expect(hutsFold(page).getByRole("link", { name: "CC BY-SA 2.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/2.0/deed.fr");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);

  await hut.getByRole("button", { name: "Retirer Gîte Imaginaire" }).click();
  await expect(keptHuts(page)).toHaveCount(0);
  await expect(page.locator(":focus")).toHaveText("Retiré de ta sortie : Gîte Imaginaire.");
  await expect(page.locator(":focus")).toHaveRole("status");
  await expect(hutsFold(page)).toContainText("Aucun refuge noté.");

  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(keptHuts(page)).toHaveCount(1);
  await expect(page.getByText("Retiré de ta sortie : Gîte Imaginaire.")).toHaveCount(0);
});

test("noter depuis la recherche de la nuit ne change ni le refuge choisi ni la demande", async ({ page }) => {
  await chooseMassif(page);
  await setDay(page, day(2));
  await openStep(page, "Organisation");
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByLabel("Refuge", { exact: true }).fill("Un autre toit");
  await page.getByRole("radio", { name: "Confirmée" }).check();
  await page.getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Gîte Imaginaire");
  await expect(page.getByLabel("Refuge", { exact: true })).toHaveValue("Un autre toit");
  await expect(page.getByRole("radio", { name: "Confirmée" })).toBeChecked();
  await openHuts(page);
  await expect(keptHuts(page)).toHaveCount(1);
});

test("Relire montre les refuges notés dans une partie à part, à l’écran et à l’impression", async ({ page }) => {
  await chooseMassif(page);
  await openStep(page, "Relire");
  await expect(page.getByRole("region", { name: "Refuges et abris notés" })).toHaveCount(0);
  await openStep(page, "Organisation");
  await openHuts(page);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await openStep(page, "Relire");
  const part = page.getByRole("region", { name: "Refuges et abris notés" });
  await expect(part).toContainText("Gîte Imaginaire");
  await expect(part).toContainText("copié le");
  await expect(part).toContainText("© Les contributeurs de Refuges.info");
  await expect(part).toContainText("n’est pas un refuge ouvert");
  await expect(part.getByRole("button")).toHaveCount(0);
  await expect(part.getByRole("link", { name: "Modifier les refuges notés" })).toHaveAttribute("href", /\/fr\/preparer\/organisation\?sortie=/);
  await page.emulateMedia({ media: "print" });
  await expect(part.getByText("Gîte Imaginaire").first()).toBeVisible();
  await expect(part.getByRole("link", { name: "Modifier les refuges notés" })).toBeHidden();
});

test("refuges.info en panne : la recherche le dit, les refuges notés restent et se retirent", async ({ page, network }) => {
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await openHuts(page);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(saved(page)).toBeVisible();
  network.down.add("refuges");
  await page.reload();
  await openHuts(page);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await expect(hutsFold(page).getByRole("alert")).toContainText("refuges.info ne répond pas");
  await expect(keptHuts(page)).toContainText("Gîte Imaginaire");
  await keptHuts(page).getByRole("button", { name: "Retirer Gîte Imaginaire" }).click();
  await expect(keptHuts(page)).toHaveCount(0);
});

test("un refuge noté dans Préparer se lit dans l’ancienne carte", async ({ page }) => {
  await importTrack(page);
  await openHuts(page);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(saved(page)).toBeVisible();
  await openMap(page);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await page.getByRole("button", { name: /^Ouvrir / }).click();
  await goToStep(page, "Itinéraire");
  const kept = page.getByRole("region", { name: "Refuges et abris notés" });
  await expect(kept.getByRole("listitem")).toContainText("Gîte Imaginaire");
  await expect(kept).toContainText("© Les contributeurs de Refuges.info");
});

/* Noter un lieu du catalogue : les identifiants ont la forme de ceux des fichiers publiés. */
const catalogueId = (n: number) => `r${String(n).padStart(12, "0")}`;
const capacity = () => ({ field: "capacite", value: "12", source: "osm", sourceDate: day(-1), collectedOn: day(-1), confirmedOn: day(-1), author: null, level: "declare", validDays: null });
const inRefugesInfo = { references: [{ source: "refuges.info", ref: "1", url: "https://www.refuges.info/point/1", sourceDate: null, collectedOn: "2026-12-28" }] };
const hut2100 = fiche(catalogueId(2), "Cabane du Col", 45.381, 6.83, { category: "cabane", claims: [capacity()] });
const keptEntry = (id: number | string, name: string, part: Record<string, unknown> = {}) => ({ id, name, kind: "Cabane", altitude: 2100, places: null, state: null, link: null, keptOn: "2026-11-01", ...part });
const odbl = "https://opendatacommons.org/licenses/odbl/1-0/";
/** L’adresse complète : sur papier, elle se lit avec le nom du site. */
const sheetAddress = (n: number) => new RegExp(`^https?://[^/]+/fr/refuges\\?fiche=${catalogueId(n)}$`);
const held = () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { release, hold: (file: string) => (file === "N45E006.json" ? gate : undefined) };
};
const twins = () => [fiche(catalogueId(6), "Cabane du Col", 45.381, 6.83, { category: "cabane" }), fiche(catalogueId(7), "Cabane du Lac", 45.382, 6.83, { category: "cabane" })];
/** Massif sans trace, recherche par nom ouverte, fiche retenue par le serveur. */
async function pickHeld(page: Page, structures = [hut2100]) {
  const slow = held();
  await catalogueWith(page, structures, { hold: slow.hold });
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await openHuts(page);
  await searchByName(page, "cabane du col");
  await result(page, "Cabane du Col").click();
  await expect(hutsFold(page)).toContainText("Lecture de la fiche…");
  return slow.release;
}
const announced = (page: Page) => page.getByRole("status").filter({ hasText: "Noté dans ma sortie : Cabane du Col" });
const pointsAsked = (asked: string[]) => asked.filter((file) => file === "points.json");
const searchByName = async (page: Page, query: string) => {
  await hutsFold(page).getByRole("button", { name: "Chercher un lieu par son nom" }).click();
  await hutsFold(page).getByRole("searchbox", { name: "Nom du refuge ou de l’abri" }).fill(query);
};
const result = (page: Page, name: string) => hutsFold(page).getByRole("button", { name: new RegExp(`^Noter dans ma sortie : ${name}`) });

test("un lieu sans nom du catalogue se note autour du tracé sans nuit prévue, se relit avec son seul crédit, puis se retire", async ({ page }) => {
  const asked = await catalogueWith(page, [fiche(catalogueId(1), null, 45.9275, 6.8751, { category: "abri", claims: [capacity()] })]);
  await importTrack(page);
  await around(page).getByRole("button", { name: "Noter dans ma sortie : Abri sans nom" }).click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Abri sans nom");
  await expect(around(page).getByRole("button", { name: "Noter dans ma sortie : Abri sans nom" })).toHaveCount(0);
  await expect(around(page).getByRole("button", { name: /^Noter dans ma sortie/ })).toHaveCount(0);
  await expect(around(page).getByRole("button", { name: /^Choisir/ })).toHaveCount(0);
  await expect(hutsFold(page).locator("summary")).toContainText("1 noté");
  await expect(saved(page)).toBeVisible();

  await page.reload();
  await openHuts(page);
  const hut = keptHuts(page);
  await expect(hut).toContainText(/Abri · 1\s900\sm · 12 places indiquées/);
  await expect(hut).not.toContainText(/ouvert|fermé|État/i);
  await expect(hut.getByRole("link", { name: /^Voir la fiche/ })).toHaveAttribute("href", sheetAddress(1));
  await expect(hutsFold(page)).toContainText("© les contributeurs d’OpenStreetMap");
  await expect(hutsFold(page).getByRole("link", { name: "ODbL 1.0" })).toHaveAttribute("href", odbl);
  await expect(hutsFold(page)).not.toContainText("© Les contributeurs de Refuges.info");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
  expect(pointsAsked(asked)).toEqual([]);

  await openStep(page, "Relire");
  const part = page.getByRole("region", { name: "Refuges et abris notés" });
  await expect(part).toContainText("Abri sans nom");
  await page.emulateMedia({ media: "print" });
  const printed = await part.getByRole("link", { name: /^Voir la fiche/ }).evaluate((a) => getComputedStyle(a, "::after").content);
  // Ce qui s’imprime après le lien : l’adresse complète.
  expect(printed).toMatch(/\(https?:\/\/[^/]+\/fr\/refuges\?fiche=r000000000001\)/);
  await expect(part.getByRole("link", { name: /^Voir la fiche/ })).toHaveAttribute("href", /^https?:\/\/[^/]+\/fr\/refuges\?fiche=/);
  await page.emulateMedia({ media: null });
  await expect(part.getByRole("link", { name: "ODbL 1.0" })).toBeVisible();
  await expect(part).not.toContainText("Refuges.info");

  await openStep(page, "Organisation");
  await hut.getByRole("button", { name: "Retirer Abri sans nom" }).click();
  await expect(keptHuts(page)).toHaveCount(0);
  await expect(around(page).getByRole("button", { name: "Noter dans ma sortie : Abri sans nom" })).toBeVisible();
});

test("depuis un massif sans trace, la recherche par nom note un lieu et ne lit les points qu’à son ouverture", async ({ page }) => {
  const asked = await catalogueWith(page, [hut2100]);
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await openHuts(page);
  expect(asked).toEqual([]);
  await searchByName(page, "cabane du col");
  expect(pointsAsked(asked)).toHaveLength(1);
  await result(page, "Cabane du Col").click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Cabane du Col");
  await expect(keptHuts(page)).toContainText(/Cabane · 1\s900\sm · 12 places indiquées/);
  await hutsFold(page).getByRole("searchbox").fill("cabane du col");
  await result(page, "Cabane du Col").click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Cabane du Col");
  await expect(keptHuts(page)).toHaveCount(1);
});

test("un lieu déjà noté par une source l’est aussi pour l’autre, dans les deux sens", async ({ page }) => {
  await catalogueWith(page, [fiche(catalogueId(3), "Gîte du catalogue", 45.381, 6.83, inRefugesInfo)]);
  await seed(page, { place: fictivePlace });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  const noteHere = around(page).getByRole("button", { name: "Noter dans ma sortie : Gîte du catalogue" });
  await expect(noteHere).toBeVisible();
  await openHuts(page);
  await hutsFold(page).getByRole("button", { name: "Lister les refuges proches" }).click();
  await noteImaginary(page).click();
  await expect(noteHere).toHaveCount(0);
  await expect(around(page).getByRole("listitem")).toContainText("Noté dans ma sortie");
  await searchByName(page, "gîte du catalogue");
  await result(page, "Gîte du catalogue").click();
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Gîte du catalogue");
  await expect(keptHuts(page)).toHaveCount(1);

  await keptHuts(page).getByRole("button", { name: "Retirer Gîte Imaginaire" }).click();
  await noteHere.click();
  await expect(noteImaginary(page)).toHaveCount(0);
  await expect(hutsFold(page).locator(".prep-huts .prep-noted").filter({ hasText: "Gîte Imaginaire" })).toHaveCount(1);
  await expect(keptHuts(page)).toHaveCount(1);
});

test("liste pleine : aucun bouton autour du lieu, la recherche le dit et n’ajoute rien", async ({ page }) => {
  await catalogueWith(page, [hut2100]);
  await seed(page, { place: fictivePlace }, null, { huts: Array.from({ length: 20 }, (_, i) => keptEntry(100 + i, `Refuge fictif ${i}`)) });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  await expect(around(page).getByText("Cabane du Col")).toBeVisible();
  await expect(around(page).getByRole("button", { name: /^Noter/ })).toHaveCount(0);
  await expect(around(page)).toContainText("Ta sortie compte déjà 20 refuges notés");
  await openHuts(page);
  await searchByName(page, "cabane du col");
  await result(page, "Cabane du Col").click();
  await expect(hutsFold(page).getByRole("alert")).toContainText("Cabane du Col n’est pas noté. Ta sortie compte déjà 20 refuges notés");
  await expect(hutsFold(page)).not.toContainText("Lieu choisi");
  await expect(keptHuts(page)).toHaveCount(20);
});

test("fiche illisible : la page le dit et ne note rien ; un nouvel essai réussit", async ({ page }) => {
  let broken = true;
  await catalogueWith(page, [hut2100], { broken: (file) => broken && file === "N45E006.json" });
  await chooseMassif(page);
  await openStep(page, "Organisation");
  await openHuts(page);
  await searchByName(page, "cabane du col");
  await result(page, "Cabane du Col").click();
  await expect(hutsFold(page).getByRole("alert")).toContainText("rien n’est noté");
  await expect(keptHuts(page)).toHaveCount(0);
  broken = false;
  await hutsFold(page).getByRole("searchbox").fill("cabane du col");
  await result(page, "Cabane du Col").click();
  await expect(keptHuts(page)).toHaveCount(1);
  await expect(hutsFold(page).getByRole("alert")).toHaveCount(0);
});

test("une sortie des deux sources : un crédit chacune, et ni état ni lien venus du fichier pour le catalogue", async ({ page }) => {
  await catalogueWith(page, []);
  await seed(page, { place: fictivePlace }, null, { huts: [
    keptEntry(1, "Gîte ancien", { kind: "gîte d'étape", state: "Fermée", link: "https://www.refuges.info/point/1/fictif/" }),
    keptEntry(catalogueId(4), "Cabane falsifiée", { state: "Ouvert", link: "https://www.refuges.info/point/9/" }),
    keptEntry("../compte", "Entrée inconnue"),
  ] });
  for (const path of ["organisation", "relire"]) {
    await page.goto(`/fr/preparer/${path}?sortie=posee`);
    if (path === "organisation") await openHuts(page);
    const list = page.getByRole("list", { name: "Refuges et abris notés" }).filter({ visible: true });
    await expect(list.getByRole("listitem")).toHaveCount(2);
    await expect(list.getByRole("listitem").first()).toContainText("État indiqué : Fermée");
    const forged = list.getByRole("listitem").filter({ hasText: "Cabane falsifiée" });
    await expect(forged).not.toContainText("Ouvert");
    await expect(forged.getByRole("link")).toHaveAttribute("href", sheetAddress(4));
    await expect(page.getByRole("link", { name: "CC BY-SA 2.0" }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "ODbL 1.0" }).filter({ visible: true }).first()).toHaveAttribute("href", odbl);
  }
});

test("deux choix pendant que les fiches tardent : les deux lieux sont notés, le message suit le dernier", async ({ page }) => {
  const release = await pickHeld(page, twins());
  await hutsFold(page).getByRole("searchbox").fill("cabane du lac");
  await result(page, "Cabane du Lac").click();
  release();
  await expect(keptHuts(page)).toHaveCount(2);
  await expect(page.locator(":focus")).toHaveText("Noté dans ma sortie : Cabane du Lac");
});

test("parti ailleurs pendant la lecture : le focus n’est pas repris, l’ajout reste annoncé", async ({ page }) => {
  const release = await pickHeld(page);
  await hutsFold(page).locator("summary").focus();
  release();
  await expect(announced(page)).toBeVisible();
  await expect(hutsFold(page).locator("summary")).toBeFocused();
});

test("recherche refermée pendant la lecture : le lieu noté est quand même annoncé", async ({ page }) => {
  const release = await pickHeld(page);
  await hutsFold(page).getByRole("button", { name: "Chercher un lieu par son nom" }).click();
  release();
  await expect(announced(page)).toBeVisible();
});

test("bloc refermé pendant la lecture : le lieu noté est quand même annoncé", async ({ page }) => {
  const release = await pickHeld(page);
  await hutsFold(page).locator("summary").click();
  release();
  await expect(hutsFold(page).locator("summary")).toContainText("1 noté");
  await expect(announced(page)).toHaveCount(1);
});

test("changer d’étape pendant la lecture puis revenir : le lieu est noté, plus rien n’est « en lecture »", async ({ page }) => {
  const release = await pickHeld(page);
  await openStep(page, "Repli");
  release();
  await openStep(page, "Organisation");
  await expect(keptHuts(page)).toHaveCount(1);
  await expect(hutsFold(page)).not.toContainText("Lecture de la fiche…");
});

test("le même lieu noté par les deux sources : en retirer une ligne le dit et garde le focus", async ({ page }) => {
  await catalogueWith(page, []);
  await seed(page, { place: fictivePlace }, null, { huts: [keptEntry(1, "Gîte ancien"), keptEntry(catalogueId(8), "Gîte du catalogue", { refugesInfo: 1 })] });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  await openHuts(page);
  await keptHuts(page).getByRole("button", { name: "Retirer Gîte du catalogue" }).click();
  await expect(page.locator(":focus")).toHaveText("Retiré de ta sortie : Gîte du catalogue.");
});

test("les crédits : fiches refuges.info nommées, OpenStreetMap sous les résultats, lieux sans nom départagés par l’altitude", async ({ page }) => {
  await catalogueWith(page, [fiche(catalogueId(9), null, 45.381, 6.83, { category: "abri" }), hut2100]);
  await seed(page, { place: fictivePlace }, null, { huts: [keptEntry(1, "Gîte ancien")] });
  await page.goto("/fr/preparer/organisation?sortie=posee");
  await expect(around(page).getByRole("button", { name: /^Noter dans ma sortie : Abri sans nom, 1\s900\sm$/ })).toBeVisible();
  await openHuts(page);
  await expect(hutsFold(page)).toContainText("Fiches refuges.info : © Les contributeurs de Refuges.info");
  await expect(hutsFold(page)).not.toContainText("OpenStreetMap, ODbL");
  await searchByName(page, "cabane du col");
  await expect(hutsFold(page)).toContainText("© les contributeurs d’OpenStreetMap, ODbL");
});
