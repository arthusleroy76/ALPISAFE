import type { Page } from "@playwright/test";
import { c2cTrace, expect, goToStep, importTrack, openMap, osmTrace, test } from "./support";

/**
 * Le service worker (`public/sw.js`) doit avoir fini de précharger la page de repli et son JavaScript
 * avant qu'on coupe le réseau : sinon le test lui-même imiterait une coupure plus dure que le vrai cas.
 */
async function waitForServiceWorker(page: Page) {
  await page.waitForFunction(async () => {
    if (!("serviceWorker" in navigator)) return false;
    const registration = await navigator.serviceWorker.ready;
    return !!registration.active;
  });
}

test("une sortie enregistrée s'ouvre sans réseau, depuis la page de repli", async ({ page, context }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Tes sorties, sans réseau", level: 1 })).toBeVisible();
    const item = page.getByRole("list", { name: "Sorties gardées sur cet appareil" }).getByRole("listitem");
    await expect(item).toContainText("Fixture fictive montée et descente");
    await expect(item).toContainText("Enregistrée le");
    // La liste est le cœur de la page : son titre a la taille des autres titres de section, et elle n'a pas de puces.
    const headingSizes = await page.locator(".page-text h2").evaluateAll((headings) => headings.map((heading) => getComputedStyle(heading).fontSize));
    expect(new Set(headingSizes).size, headingSizes.join(" / ")).toBe(1);
    await expect(page.getByRole("list", { name: "Sorties gardées sur cet appareil" })).toHaveCSS("list-style-type", "none");
    await expect(page.getByRole("list", { name: "Sorties gardées sur cet appareil" })).toHaveCSS("padding-left", "0px");
    // L'avertissement sur l'âge des données se lit avant la liste, donc avant toute fiche ouverte.
    await expect(page.locator("#hors-ligne-liste ~ .notice-warn")).toContainText("datent du jour de son enregistrement");
    await item.getByRole("button", { name: "Voir la fiche" }).click();
    const sheet = item.frameLocator("iframe");
    await expect(sheet.locator("h1")).toHaveText("Fixture fictive montée et descente");
    await expect(sheet.getByText("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige", { exact: false })).toBeVisible();
    await expect(page.getByText("appelle le 112", { exact: false })).toBeVisible();
    await expect(page.getByText("ni la carte, ni la météo, ni les bulletins d’avalanche", { exact: false })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("sans aucune sortie gardée, la page de repli le dit clairement", async ({ page, context }) => {
  await page.goto("/fr/hors-ligne");
  await waitForServiceWorker(page);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByText("Aucune sortie enregistrée sur cet appareil", { exact: false })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const list = (page: Page) => page.getByRole("list", { name: "Sorties gardées sur cet appareil" });
const offlineHead = /^Pas de réseau\. Voici ta préparation, telle que gardée le .+ à \d+\sh\s\d\d\.$/;
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });

async function chooseMassif(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(1));
  await expect(saved(page)).toBeVisible();
  return new URL(page.url()).searchParams.get("sortie")!;
}

/** Les pages Conditions et Repli n'ont pas encore de saisie : leurs notes sont posées dans le stockage. */
const addNotes = (page: Page, id: string, observedOn: string) =>
  page.evaluate(({ id, observedOn }) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      const store = transaction.objectStore("sorties");
      const read = store.get(id);
      read.onsuccess = () => {
        const outing = read.result;
        outing.prep.terrain = [{ id: "n1", kind: "terrain", text: "Neige dure sous le col fictif", observedOn, area: "", source: "carnet fictif", addedOn: "" }];
        outing.prep.triggers = "Vent fort au réveil";
        store.put(outing);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { id, observedOn });

test("sans réseau, une préparation sans trace se relit à son adresse, avec la date de chaque donnée", async ({ page, context }) => {
  const id = await chooseMassif(page);
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await page.getByLabel("Ce que je surveille").fill("Le vent au col");
  await expect(saved(page)).toBeVisible();
  await addNotes(page, id, day(-3));
  await page.goto(`/fr/preparer/relire?sortie=${id}`);
  await page.getByRole("checkbox", { name: "Repli : j’ai vérifié" }).check();
  await expect(saved(page)).toBeVisible();
  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.goto(`/fr/preparer/relire?sortie=${id}`);
    await expect(title(page)).toHaveText("Relire la préparation");
    await expect(page.getByText(offlineHead)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe("/fr/preparer/relire");
    const sheet = page.getByRole("article");
    await expect(sheet.getByText("Vanoise").first()).toBeVisible();
    await expect(sheet.getByRole("region", { name: /À vérifier/ })).toContainText(/Prévision lue le .+ à \d+\sh\s\d\d\. À relire avant de partir\./);
    const filled = sheet.getByRole("region", { name: "Renseigné" });
    await expect(filled).toContainText("Le vent au col");
    const notes = sheet.getByRole("region", { name: "Retours et notes" });
    await expect(notes).toContainText("Neige dure sous le col fictif");
    await expect(notes).toContainText(/Observé il y a 3 jours \(.+\) · Source : carnet fictif/);
    await expect(sheet.getByRole("region", { name: "Bulletin d’avalanche" })).toContainText("Aucun bulletin d’avalanche lu.");
    await expect(filled).toContainText(/Vérifié par toi le .+ à \d+\sh\s\d\d\./);
    const copy = sheet.getByRole("region", { name: "Prévision gardée" });
    await expect(copy).toContainText(/Copie de la prévision lue le .+ à/);
    await expect(copy).toContainText("Heure du calcul");
    // Lecture seule : rien à cocher, renommer ou supprimer, et aucun lien vers les étapes.
    await expect(sheet.locator("input, textarea, select")).toHaveCount(0);
    await expect(sheet.getByRole("button", { name: /Supprimer/ })).toHaveCount(0);
    // Aucun lien vers le réseau : seuls les numéros s'appellent, sans données mobiles.
    await expect(sheet.locator('a:not([href^="tel:"])')).toHaveCount(0);
    await expect(sheet.locator('a[href="tel:112"]')).toHaveCount(1);
    await expect(sheet.getByRole("region", { name: "Fiche de secours" })).toContainText("La Chamoniarde");
    // Les styles de la feuille sont venus avec la page de repli.
    await expect(sheet.locator(".prep-part").first()).toHaveCSS("display", "grid");
    for (const [width, scheme] of [[375, "light"], [375, "dark"], [1280, "light"], [1280, "dark"]] as const) {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme: scheme });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width} ${scheme}`).toBeLessThanOrEqual(0);
    }

    await context.setOffline(false);
    await expect(page.getByText(/^Voici ta préparation, telle que gardée le/)).toBeVisible();
    await expect(page.getByText("Pas de réseau.", { exact: false })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Reprendre la préparation" })).toHaveAttribute("href", `/fr/preparer/relire?sortie=${id}`);
    await page.getByRole("link", { name: "Reprendre la préparation" }).click();
    await expect(page.getByLabel("Nom de la sortie")).toHaveValue("Vanoise");
  } finally {
    await context.setOffline(false);
  }
});

test("sans réseau, l'extrait du bulletin se relit sur la feuille et s'imprime", async ({ page, context }) => {
  await page.addInitScript(() => {
    window.print = () => void Object.assign(window, { printed: true });
  });
  const id = await chooseMassif(page);
  await step(page, "Conditions").click();
  await page.getByRole("button", { name: "Lire le bulletin" }).click();
  await expect(page.getByText(/^Degré \d sur 5/).filter({ visible: true }).first()).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.goto(`/fr/preparer/relire?sortie=${id}`);
    const bulletin = page.getByRole("region", { name: "Bulletin d’avalanche" });
    await expect(bulletin).toContainText(/Degré \d sur 5 : /);
    await expect(bulletin.getByRole("link", { name: "https://meteofrance.com/meteo-montagne" })).toBeVisible();
    await page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" }).click();
    expect(await page.evaluate(() => (window as unknown as { printed?: boolean }).printed)).toBe(true);
    await page.emulateMedia({ media: "print", colorScheme: "dark" });
    await expect(page.getByRole("button", { name: "Toutes tes sorties" })).toBeHidden();
    await expect(page.getByRole("button", { name: "Imprimer ou enregistrer en PDF" })).toBeHidden();
    await expect(page.getByText(/^Fiche imprimée le/)).toBeVisible();
    await expect(page.locator("body")).toHaveCSS("color", "rgb(0, 0, 0)");
  } finally {
    await context.setOffline(false);
  }
});

test("sans réseau, le lieu changé depuis la lecture retire l'ancienne prévision", async ({ page, context }) => {
  await chooseMassif(page);
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await page.getByRole("button", { name: "Lire la prévision" }).click();
  await expect(page.getByRole("heading", { name: /Matin/ })).toBeVisible();
  await step(page, "Lieu et date").click();
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect(saved(page)).toBeVisible();
  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.goto("/fr/hors-ligne");
    await list(page).getByRole("button", { name: "Relire la préparation" }).click();
    await expect(title(page)).toHaveText("Relire la préparation");
    await expect(page.getByRole("article").getByRole("region", { name: /À vérifier/ })).toContainText("Prévision lue pour Vanoise.");
    await expect(page.getByRole("region", { name: "Prévision gardée" })).toHaveCount(0);
    await page.getByRole("button", { name: "Toutes tes sorties" }).click();
    await expect(title(page)).toHaveText("Tes sorties, sans réseau");
    await expect(list(page).getByRole("button", { name: "Voir la fiche" })).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test("sans réseau, un identifiant inconnu mène à la liste et le dit", async ({ page, context }) => {
  await chooseMassif(page);
  await waitForServiceWorker(page);
  await context.setOffline(true);
  try {
    await page.goto("/fr/preparer/relire?sortie=nulle-part");
    await expect(page.getByRole("alert").filter({ hasText: "Cette préparation n’est pas sur cet appareil." })).toBeVisible();
    await expect(list(page).getByRole("listitem")).toContainText("Vanoise");
  } finally {
    await context.setOffline(false);
  }
});

test("réseau coupé au milieu du parcours : la barre ne finit pas sur une erreur", async ({ page, context }) => {
  const id = await chooseMassif(page);
  await waitForServiceWorker(page);
  await page.getByRole("button", { name: "Enregistrer et continuer" }).click();
  await expect(title(page)).toHaveText("Quelle météo surveiller ?");
  await context.setOffline(true);
  try {
    // Sans attendre l'enregistrement : la note tapée juste avant ne doit pas se perdre.
    await page.getByLabel("Ce que je surveille").fill("Le vent au col");
    await step(page, "Relire").click();
    await expect(title(page)).toHaveText("Relire la préparation");
    await expect(page.getByRole("region", { name: "Renseigné" })).toContainText("Le vent au col");
    expect(page.url()).toContain(`sortie=${id}`);
  } finally {
    await context.setOffline(false);
  }
});

test("sans réseau, une préparation avec trace garde aussi sa fiche", async ({ page, context }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await waitForServiceWorker(page);
  await context.setOffline(true);
  try {
    await page.goto("/fr/hors-ligne");
    await expect(list(page).getByRole("button", { name: "Relire la préparation" })).toBeVisible();
    await list(page).getByRole("button", { name: "Voir la fiche" }).click();
    await expect(list(page).frameLocator("iframe").locator("h1")).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("réseau coupé : chaque étape de la barre laisse la préparation à l'écran, jamais une page d'erreur", async ({ page, context }) => {
  await chooseMassif(page);
  await waitForServiceWorker(page);
  const address = page.url().replace("/preparer?", "/preparer/meteo?");
  for (const name of ["Lieu et date", "Conditions", "Organisation", "Repli"]) {
    await page.goto(address);
    await expect(title(page)).toHaveText("Quelle météo surveiller ?");
    await context.setOffline(true);
    try {
      await step(page, name).click();
      await expect(title(page), name).not.toHaveText("Quelle météo surveiller ?");
      await expect(page.getByText("Vanoise").filter({ visible: true }).first(), name).toBeVisible();
      await expect(page.getByText(/Application error|This page couldn|ERR_/), name).toHaveCount(0);
    } finally {
      await context.setOffline(false);
    }
  }
});

test("sortie sans tracé, avec du réseau : la page ne demande ni l'impossible ni d'attendre le réseau", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();
  await page.goto("/fr/hors-ligne");
  await expect(page.getByText("Sans tracé, pas de fiche.")).toBeVisible();
  await expect(page.getByText("Ajoutes-en un", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Relire la préparation" }).click();
  await expect(page.getByText("Lecture seule. Pour la modifier, reprends la préparation.")).toBeVisible();
  await expect(page.getByText("quand le réseau revient", { exact: false })).toHaveCount(0);
});

/** Remplace le lieu et la trace d'une sortie déjà gardée. */
const keepRoute = (page: Page, id: string, place: object, main: object | null) =>
  page.evaluate(({ id, place, main }) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      const store = transaction.objectStore("sorties");
      const read = store.get(id);
      read.onsuccess = () => {
        const outing = read.result;
        Object.assign(outing.prep.place, place);
        outing.main = main;
        store.put(outing);
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { id, place, main });

const c2cPage = "https://www.camptocamp.org/routes/1";
const c2cHistory = "https://www.camptocamp.org/routes/history/1/fr";
const c2cPlace = { kind: "itineraire", name: "Course fictive", source: "c2c", url: c2cPage };
const ccBySa = "https://creativecommons.org/licenses/by-sa/3.0/";
const { relation, licence: odbl, track: osmTrack } = osmTrace();
/** Assez grosse pour que la page Relire la lise dans un worker, dont le code n'est pas gardé hors ligne. */
const bigC2cTrace = () => {
  const trace = c2cTrace(["Autrice Fictive", "Auteur Fictif"]);
  return { ...trace, text: trace.text.replace("</trkseg>", `${'<trkpt lat="45.2" lon="6.3"/>'.repeat(8000)}</trkseg>`) };
};

for (const { what, place, track, region, texts, hrefs } of [
  {
    what: "trace camptocamp cotée", place: c2cPlace, track: bigC2cTrace(), region: "Cotations lues sur camptocamp",
    texts: ["PD", "Contributeurs : Autrice Fictive, Auteur Fictif.", "Tracé de contributeurs, approximatif, non vérifié par AlpiSafe."],
    hrefs: [c2cHistory, c2cPage, ccBySa],
  },
  {
    what: "trace OpenStreetMap", place: { kind: "itineraire", name: "Sentier fictif", source: "osm", url: relation }, track: osmTrack, region: "Trace lue sur OpenStreetMap",
    texts: ["© contributeurs OpenStreetMap, ODbL", "Tracé de contributeurs, approximatif, non vérifié par AlpiSafe."],
    hrefs: [relation, odbl],
  },
  {
    what: "fiche camptocamp sans tracé", place: c2cPlace, track: null, region: "Itinéraire sans tracé",
    texts: ["Course fictive : aucun tracé joint.", "Itinéraire © contributeurs de camptocamp.org, CC BY-SA", "Contributeurs : voir la page camptocamp."],
    hrefs: [c2cHistory, c2cPage, ccBySa],
  },
]) {
  test(`sans réseau, ${what} : la feuille relue et son impression gardent l'origine et le crédit`, async ({ page, context }) => {
    const id = await chooseMassif(page);
    await keepRoute(page, id, place, track);
    await waitForServiceWorker(page);
    await context.setOffline(true);
    try {
      await page.goto(`/fr/preparer/relire?sortie=${id}`);
      const block = page.getByRole("article").getByRole("region", { name: region });
      for (const text of texts) await expect(block).toContainText(text);
      for (const href of hrefs) await expect(block.locator(`a[href="${href}"]`).first()).toBeVisible();

      await page.emulateMedia({ media: "print" });
      for (const text of texts) await expect(block.getByText(text, { exact: false }).first()).toBeVisible();
      // Sur papier un lien ne se suit pas : son adresse est écrite à côté.
      for (const href of hrefs) {
        const printed = await block.locator(`a[href="${href}"]`).first().evaluate((link) => getComputedStyle(link, "::after").content);
        expect(printed).toContain(href);
      }
      const gauge = block.locator(".risk-gauge i[data-on]").first();
      if (await gauge.count()) await expect(gauge).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    } finally {
      await context.setOffline(false);
    }
  });
}

test("sans réseau, une sortie gardée avant l'origine des traces se relit sans bloc de crédit", async ({ page, context }) => {
  const id = await chooseMassif(page);
  const text = '<gpx version="1.1" creator="x"><trk><trkseg><trkpt lat="45.1" lon="6.2"/><trkpt lat="45.2" lon="6.3"/></trkseg></trk></gpx>';
  await keepRoute(page, id, { kind: "itineraire", name: "Vieille course fictive" }, { fileName: "v.gpx", demo: false, text });
  await waitForServiceWorker(page);
  await context.setOffline(true);
  try {
    await page.goto(`/fr/preparer/relire?sortie=${id}`);
    await expect(title(page)).toHaveText("Relire la préparation");
    await expect(page.getByRole("article").getByText("Vieille course fictive").first()).toBeVisible();
    await expect(page.locator(".risk-ratings")).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});

test("sans réseau, les refuges notés se relisent avec leur crédit, sans lien de modification", async ({ page, context }) => {
  const id = await chooseMassif(page);
  await page.goto(`/fr/preparer/organisation?sortie=${id}`);
  await page.locator("details.prep-hutsnotes summary").click();
  await page.locator("details.prep-hutsnotes").getByRole("button", { name: "Chercher un refuge" }).click();
  await page.getByRole("button", { name: "Noter dans ma sortie : Gîte Imaginaire" }).click();
  await expect(saved(page)).toBeVisible();
  await waitForServiceWorker(page);

  await context.setOffline(true);
  try {
    await page.goto(`/fr/preparer/relire?sortie=${id}`);
    await expect(page.getByText(offlineHead)).toBeVisible();
    const part = page.getByRole("region", { name: "Refuges et abris notés" });
    await expect(part).toContainText("Gîte Imaginaire");
    await expect(part).toContainText("© Les contributeurs de Refuges.info");
    await expect(part.getByRole("link", { name: "Modifier les refuges notés" })).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});
