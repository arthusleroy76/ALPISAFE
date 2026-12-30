import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page, Request } from "@playwright/test";
import { expect, test } from "./support";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const bar = (page: Page) => page.getByRole("navigation", { name: "Étapes de la préparation" });
const step = (page: Page, name: string) => bar(page).getByRole("link", { name: new RegExp(`^${name}`) });
const title = (page: Page) => page.getByRole("heading", { level: 1 });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const share = (page: Page) => page.getByRole("region", { name: "Donner le programme" });
const see = (page: Page) => share(page).getByRole("link", { name: "Voir ce que verra la personne" });
const late = (page: Page) => page.getByRole("region", { name: "Pas rentré à l’heure ?" });
const code = (data: object) => Buffer.from(JSON.stringify(data), "utf8").toString("base64url");
/** Le plus petit lien lisible. */
const link = (data: object) => `/fr/programme#${code({ v: 1, at: Date.now(), ...data })}`;

const CONTACT = "Alex Fictif";
const PHONE = "06 39 98 00 00";
/** Le téléphone sous les formes où il pourrait traîner. */
const PHONES = [PHONE, "0639980000", "06%2039%2098%2000%2000"];
/** Adresses et contenus de tout ce que Cache Storage garde. */
const cached = (page: Page) => page.evaluate(async () => {
  const kept: string[] = [];
  for (const key of await caches.keys()) {
    const cache = await caches.open(key);
    for (const request of await cache.keys()) kept.push(request.url, await (await cache.match(request))!.text());
  }
  return kept.join("\n");
});

async function chooseMassif(page: Page) {
  await page.goto("/fr/preparer");
  await page.getByRole("button", { name: "Vanoise", exact: true }).click();
  await expect(page).toHaveURL(/\?sortie=/);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(2));
  await expect(saved(page)).toBeVisible();
}

async function prepare(page: Page) {
  await chooseMassif(page);
  await step(page, "Organisation").click();
  await page.getByRole("radio", { name: "Oui", exact: true }).check();
  await page.getByRole("textbox", { name: "Refuge", exact: true }).fill("Refuge Inventé");
  await page.getByRole("radio", { name: "Confirmée" }).check();
  await page.getByLabel("Route, navette, stationnement").fill("Parking fictif du pont");
  await page.getByLabel("Heure de départ").fill("07:00");
  await page.getByLabel("Prénom").fill("Camille");
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByText("Matériel", { exact: true }).click();
  await page.getByLabel("Ce que tu emportes").fill("Lampe frontale fictive");
  await page.getByRole("button", { name: "Ajouter une ligne" }).click();
  await step(page, "Repli").click();
  await page.getByRole("textbox", { name: "Ce qui ferait changer le plan" }).fill("Vent fort au réveil");
  await step(page, "Relire").click();
  await expect(title(page)).toHaveText("Relire la préparation");
}

async function fillContact(page: Page) {
  await share(page).getByLabel("Heure du retour prévu").fill("18:30");
  await share(page).getByLabel("Personne à prévenir (facultatif)").fill(CONTACT);
  await share(page).getByLabel("Son téléphone (facultatif)").fill(PHONE);
}

/** Un autre navigateur, sans rien de stocké. */
async function recipient(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL, locale: "fr-FR" });
  const requests: Request[] = [];
  context.on("request", (request) => requests.push(request));
  return { context, requests, page: await context.newPage() };
}

/** Le fragment ne part jamais sur le réseau : on le retire de l'adresse notée par le navigateur avant de chercher. */
async function sent(request: Request) {
  return [request.url().split("#")[0], JSON.stringify(await request.allHeaders()), request.postData() ?? ""].join("\n");
}

test("préparer, partager, lire ailleurs : aucune requête ne porte le programme, et AlpiSafe ne garde ni le contact ni son téléphone (IndexedDB, stockages, cache)", async ({ page, network, browser, baseURL }) => {
  const own: Request[] = [];
  page.context().on("request", (request) => own.push(request));
  await prepare(page);
  await expect(share(page).getByLabel("Jour du retour prévu")).toHaveValue(day(2));
  await expect(share(page).getByRole("checkbox", { name: "Ajouter les prénoms du groupe" })).not.toBeChecked();
  await expect(share(page).getByRole("checkbox", { name: "Ajouter la liste de matériel" })).toBeChecked();
  await expect(share(page)).toContainText("Préviens ton proche quand tu es rentré.");
  await expect(share(page)).toContainText("qui le reçoit peut le lire. Il ne s’éteint pas et ne se met pas à jour. AlpiSafe ne le reçoit pas. La trace n’y est pas.");
  await expect(share(page).getByRole("button", { name: "Télécharger le GPX" })).toHaveCount(0);
  await fillContact(page);
  await expect(see(page)).toHaveAttribute("target", "_blank");
  const url = (await see(page).getAttribute("href"))!;
  const fragment = url.split("#")[1];
  expect(new URL(url).pathname).toBe("/fr/programme");

  const other = await recipient(browser, baseURL!);
  const texts: string[] = [];
  try {
    await other.page.goto(url);
    await expect(title(other.page)).toHaveText("Vanoise");
    const article = other.page.getByRole("article");
    for (const text of ["07 h 00", "18 h 30", CONTACT, "Parking fictif du pont", "Refuge Inventé", "Confirmée", "Lampe frontale fictive", "Vent fort au réveil", "Centre approximatif du massif", "AlpiSafe ne l’a pas vérifié", "ni météo ni bulletin d’avalanche"]) {
      await expect(article).toContainText(text);
    }
    await expect(article).not.toContainText("Camille");
    await expect(article.getByRole("link", { name: PHONE })).toHaveAttribute("href", "tel:0639980000");
    await expect(article.getByRole("link", { name: "La météo sur AlpiSafe" })).toHaveAttribute("href", "/fr/meteo");
    await expect(article.getByRole("link", { name: "Le bulletin d’avalanche sur AlpiSafe" })).toHaveAttribute("href", "/fr/meteo/avalanche");
    await expect(late(other.page)).toContainText("appelle les secours du pays de la sortie, ou le 112. Donne-leur ce que tu lis ici");
    await expect(late(other.page)).toContainText("Numéros lus le 26 décembre 2026.");
    await expect(late(other.page).getByRole("list").first().getByRole("listitem")).toHaveCount(10);
    for (const [name, number] of [["112, France", "112"], ["1414, Suisse", "1414"], ["144, Valais, Suisse", "144"], ["118, Vénétie, Italie", "118"], ["140, Autriche", "140"]]) {
      const call = late(other.page).getByRole("link", { name, exact: true });
      await expect(call).toHaveAttribute("href", `tel:${number}`);
      expect((await call.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(late(other.page).getByRole("link", { name: "rega.ch" })).toBeHidden();
    const more = late(other.page).locator("details.more");
    expect(await more.locator("summary").evaluate((element) => getComputedStyle(element, "::before").content)).toMatch(/^"\+"/);
    await late(other.page).getByText("Sources des numéros").click();
    await expect(late(other.page).getByRole("link", { name: "rega.ch" })).toBeVisible();
    expect(await other.page.locator(".programme").innerText()).not.toMatch(/sûr|suivi|pas d[’']inquiétude|prévenus/i);
    await expect(other.page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await other.page.waitForLoadState("networkidle");
    // Les en-têtes se lisent tant que le navigateur est ouvert.
    texts.push(...(await Promise.all(other.requests.map(sent))));
  } finally {
    await other.context.close();
  }

  expect(other.requests.length).toBeGreaterThan(0);
  expect(network.requests.length).toBeGreaterThan(0);
  texts.push(...(await Promise.all(own.map(sent))));
  for (const text of texts) {
    for (const secret of [fragment, fragment.slice(20, 60), "Alex", ...PHONES]) expect(text).not.toContain(secret);
  }

  await expect(saved(page)).toBeVisible();
  const kept = await page.evaluate(() => new Promise<string>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onsuccess = () => {
      const read = request.result.transaction("sorties").objectStore("sorties").getAll();
      read.onsuccess = () => resolve(JSON.stringify([read.result, { ...localStorage }, { ...sessionStorage }]));
      read.onerror = () => reject(read.error);
    };
  }));
  expect(kept).toContain("Camille");
  expect(kept).not.toContain("Alex");
  expect(kept).not.toContain("39 98");
  await page.waitForFunction(async () => (await caches.keys()).length > 0);
  const stored = `${kept}\n${await cached(page)}`;
  for (const secret of [fragment, CONTACT, ...PHONES]) expect(stored).not.toContain(secret);
  await page.reload();
  await expect(share(page).getByLabel("Personne à prévenir (facultatif)")).toHaveValue("");
});

test("cases : les prénoms sur demande, le matériel retirable", async ({ page }) => {
  await prepare(page);
  await share(page).getByRole("checkbox", { name: "Ajouter les prénoms du groupe" }).check();
  await share(page).getByRole("checkbox", { name: "Ajouter la liste de matériel" }).uncheck();
  await page.goto((await see(page).getAttribute("href"))!);
  await expect(page.getByRole("article")).toContainText("Camille");
  await expect(page.getByRole("article")).not.toContainText("Lampe frontale fictive");
  await expect(page.getByRole("article")).toContainText("Personne à prévenirnon notée");
});

test("partager : le menu de l'appareil quand il existe, sinon la copie, sinon le texte à sélectionner", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    const menu = !sessionStorage.getItem("sans-menu");
    Object.defineProperty(navigator, "share", { configurable: true, value: menu ? async (data: ShareData) => void Object.assign(window, { shared: data }) : undefined });
  });
  await chooseMassif(page);
  await step(page, "Relire").click();
  await share(page).getByRole("button", { name: "Partager le lien" }).click();
  const shared = await page.evaluate(() => (window as unknown as { shared: ShareData }).shared);
  expect(shared.title).toBe("Vanoise");
  expect(new URL(shared.url!).pathname).toBe("/fr/programme");

  await share(page).getByRole("button", { name: "Copier le texte" }).click();
  await expect(share(page).getByRole("status")).toHaveText("Texte copié.");
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain("Retour prévu : ");
  expect(text).toContain("Ailleurs en Europe : 112");

  await page.evaluate(() => sessionStorage.setItem("sans-menu", "1"));
  await page.reload();
  await expect(share(page).getByRole("button", { name: "Partager le lien" })).toHaveCount(0);
  await share(page).getByRole("button", { name: "Copier le lien" }).click();
  await expect(share(page).getByRole("status")).toHaveText("Lien copié.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("/fr/programme#");

  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("refusé"));
  });
  await share(page).getByRole("button", { name: "Copier le texte" }).click();
  await expect(share(page).getByRole("status")).toHaveText("Copie impossible. Sélectionne et copie ici.");
  await expect(share(page).getByRole("textbox", { name: "À copier" })).toHaveValue(/Retour prévu : /);
});

test("avec une trace jointe : le GPX se télécharge à part et le lien n'en porte rien ; le bloc ne s'imprime pas", async ({ page }) => {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/ligne-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await expect(saved(page)).toBeVisible();
  await step(page, "Relire").click();
  const [download] = await Promise.all([page.waitForEvent("download"), share(page).getByRole("button", { name: "Télécharger le GPX" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^alpisafe-.+\.gpx$/);
  expect(readFileSync(await download.path(), "utf8")).toContain("<trkpt");
  const url = (await see(page).getAttribute("href"))!;
  expect(Buffer.from(url.split("#")[1], "base64url").toString("utf8")).not.toContain("trkpt");
  await page.emulateMedia({ media: "print" });
  await expect(share(page)).toBeHidden();
});

test("lien vide, abîmé ou trop récent : un état distinct, et toujours quoi faire en cas de retard", async ({ page }) => {
  await page.goto("/fr/programme");
  await expect(page.getByText("Aucun programme dans cette adresse.", { exact: false })).toBeVisible();
  await expect(title(page)).toHaveText("Programme d’une sortie");
  await expect(late(page)).toContainText("appelle le 112");
  for (const [hash, message] of [["eyJ2IjoxLCJhdCI6", "Ce lien est incomplet ou abîmé."], [code({ v: 2 }), "Ce programme vient d’une version plus récente."]]) {
    await page.goto(`/fr/programme#${hash}`);
    await expect(page.getByText(message, { exact: false })).toBeVisible();
    await expect(late(page)).toContainText("appelle le 112");
    await expect(late(page)).not.toContainText("ce que tu lis ici");
    await expect(late(page).getByRole("link", { name: "1414, Suisse" })).toBeVisible();
  }
});

test("un second lien ouvert dans le même onglet remplace le premier ; annulée et passée sont dites", async ({ page }) => {
  await page.goto(link({ t: "Première fictive" }));
  await expect(title(page)).toHaveText("Première fictive");
  const article = page.getByRole("article");
  for (const text of ["Départnon noté", "Retour prévunon noté", "Personne à prévenirnon notée", "Date non notée"]) await expect(article).toContainText(text);
  for (const absent of ["Accès", "Nuit en refuge", "Groupe", "Matériel", "Si le plan change"]) await expect(article.getByRole("heading", { name: absent })).toHaveCount(0);

  await page.evaluate((url) => location.assign(url), link({ t: "Seconde fictive", s: "annulee", d: day(-3) }));
  await expect(title(page)).toHaveText("Seconde fictive");
  await expect(article).toContainText("Sortie annulée.");
  await expect(article).toContainText("Cette date est passée.");
  const status = (await article.getByText("Sortie annulée.").boundingBox())!;
  expect(status.y).toBeLessThan((await title(page).boundingBox())!.y);
});

test("un lien fabriqué n'ajoute ni balise ni adresse", async ({ page }) => {
  await page.goto(link({ t: "<img src=x onerror=alert(1)>", a: "https://exemple.invalid/piege", c: { n: "Fictif", t: "javascript:alert(1)" }, p: { n: "Lieu fictif", la: 45, lo: 6, s: "c2c", i: "https://exemple.invalid" } }));
  await expect(title(page)).toHaveText("<img src=x onerror=alert(1)>");
  const article = page.getByRole("article");
  await expect(article.locator("img")).toHaveCount(0);
  await expect(article).toContainText("javascript:alert(1)");
  const hrefs = await article.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")!));
  expect(hrefs.filter((href) => href.includes("exemple.invalid") || href.startsWith("javascript"))).toEqual([]);
});

test("un programme déjà ouvert se relit sans réseau", async ({ page, context }) => {
  await page.goto(link({ t: "Sortie gardée fictive", rh: "18:30" }));
  await expect(title(page)).toHaveText("Sortie gardée fictive");
  await page.waitForFunction(async () => !!(await navigator.serviceWorker.ready).active);
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(title(page)).toHaveText("Sortie gardée fictive");
    await expect(page.getByRole("article")).toContainText("18 h 30");
    await expect(late(page).getByRole("link", { name: "112, France" })).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

for (const scheme of ["light", "dark"] as const) {
  test(`accessibilité, thème ${scheme} : le bloc d'envoi et la page lue`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await chooseMassif(page);
    await step(page, "Relire").click();
    await fillContact(page);
    expect((await new AxeBuilder({ page }).include(".prep-share").analyze()).violations).toEqual([]);
    await page.goto((await see(page).getAttribute("href"))!);
    await expect(title(page)).toHaveText("Vanoise");
    expect((await new AxeBuilder({ page }).include(".programme").analyze()).violations).toEqual([]);
  });
}

test("« Aller au contenu » au clavier déplace le focus sans effacer le programme", async ({ page }) => {
  const url = link({ t: "Sortie au clavier fictive" });
  await page.goto(url);
  await expect(title(page)).toHaveText("Sortie au clavier fictive");
  await page.getByRole("link", { name: "Aller au contenu" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#contenu")).toBeFocused();
  await expect(title(page)).toHaveText("Sortie au clavier fictive");
  expect(new URL(page.url()).hash).toBe(url.slice(url.indexOf("#")));
});

test("un retour noté avant le départ est signalé sans bloquer l'envoi", async ({ page }) => {
  await chooseMassif(page);
  await step(page, "Relire").click();
  const warning = share(page).getByText("Retour noté avant le départ", { exact: false });
  await expect(warning).toHaveCount(0);
  await share(page).getByLabel("Jour du retour prévu").fill(day(1));
  await expect(warning).toBeVisible();
  await expect(see(page)).toBeVisible();
  await expect(share(page).getByRole("button", { name: "Copier le texte" })).toBeEnabled();
});
