import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { parsePacaList, parsePacaRoute } from "../../src/features/itineraires/logique/official";
import { expect, importTrack, openMap, readCenter, searchZone, settled, test } from "./support";

const paca = JSON.parse(readFileSync("src/features/itineraires/tests/fixtures/paca-wfs.json", "utf8"));
const section = (page: Page) => page.getByRole("region", { name: "Itinéraires en ligne" });
const row = (page: Page, name: string) => section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button").filter({ hasText: name });
const NAME = "SAINT-VÉRAN - Grand circuit de la mine";

/** Relais des sentiers officiels simulé à partir de vraies réponses réduites. */
async function official(page: Page, down = false) {
  const asked: URL[] = [];
  await page.route("**/api/itineraires/officiels?**", (route) => {
    const url = new URL(route.request().url());
    asked.push(url);
    if (down) return route.fulfill({ status: 502, json: { status: "failed" } });
    if (url.searchParams.has("id")) return route.fulfill({ json: { status: "ok", route: parsePacaRoute({ features: [paca.features[0]] }) } });
    return route.fulfill({ json: { status: "ok", routes: parsePacaList(paca) } });
  });
  return asked;
}

/** La recherche part du centre de la carte : on attend le recadrage sur la trace avant de chercher. */
async function search(page: Page, track = "traces/trace-queyras.gpx", latitude = 44.7) {
  await openMap(page);
  await importTrack(page, track);
  await expect.poll(async () => Math.abs((await readCenter(page)).lat - latitude)).toBeLessThan(0.05);
  await searchZone(page);
}

test("un sentier officiel : éditeur, date de la fiche, conseil permanent, et attribution", async ({ page, network }) => {
  const asked = await official(page);
  await search(page);
  await expect(row(page, NAME).locator(".pill")).toHaveText("Chemins des Parcs");
  await row(page, NAME).click();
  const card = section(page).getByRole("article");
  await expect(card).toContainText("Le balisage et l’état du sentier ne sont pas connus ici.");
  await expect(card).toContainText("Fiche datée du 12 novembre 2025");
  // La fiche 25657 arrive en plusieurs morceaux : leur avertissement suffit, sans la mention du sens.
  await expect(card).toContainText("la source ne donne ni leur ordre ni leur sens");
  await expect(card).not.toContainText("La source ne dit pas le sens de parcours");
  await expect(card).toContainText("Ce n’est pas la date d’un relevé sur le terrain.");
  await expect(card).toContainText("Recommandations du parc");
  await expect(card.getByRole("link", { name: /PNR Queyras \(Licence Ouverte 2\.0\)/ })).toBeVisible();
  expect((await card.innerText()).toLowerCase()).not.toContain("sûr");
  await settled(page);
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  // Seuls le rectangle puis le numéro de la fiche partent.
  expect(asked.map((url) => [...url.searchParams.keys()].sort())).toEqual([["bbox", "source"], ["id", "source"]]);
  expect(network.unexpected).toEqual([]);
});

test("source coupée : les autres réponses restent et l'absence est dite", async ({ page }) => {
  await official(page, true);
  await search(page);
  await expect(section(page).getByRole("alert").filter({ hasText: "Chemins des Parcs" })).toBeVisible();
  await expect(section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button").first()).toBeVisible();
});

test("source qui ne répond jamais : la liste des autres s'affiche et dit ce qu'elle attend", async ({ page }) => {
  await page.route("**/api/itineraires/officiels?**", () => {});
  await search(page);
  await expect(section(page).getByText("Chemins des Parcs : réponse attendue…")).toBeVisible();
  await expect(section(page).getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button").first()).toBeVisible();
});

test("GR 11 de Navarre : lu dans un fichier du site, rien ne part chez l'éditeur", async ({ page, network }) => {
  await search(page, "traces/trace-navarre.gpx", 42.86);
  await row(page, "Isaba").first().click();
  await expect(section(page).getByRole("article")).toContainText("Fuente de los datos: SITNA – Gobierno de Navarra");
  expect(network.requests.filter((r) => r.url.includes("idena.navarra.es"))).toEqual([]);
});

test("Préparer puis Relire : le tracé officiel garde son attribution et sa date", async ({ page }) => {
  await official(page);
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  // Une sortie posée dans le Queyras : la recherche « autour de » part de ce point.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const place = { kind: "lieu", name: "Col Fictif", where: "", lat: 44.7, lng: 6.87, zoom: 11, source: "ign", url: null };
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({ version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep: { place } });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer?sortie=posee");
  await page.getByRole("button", { name: /autour de Col Fictif/ }).click();
  const zone = page.getByRole("region", { name: "Itinéraires de la zone" });
  await zone.getByRole("button", { name: /Grand circuit de la mine/ }).click();
  await expect(page.getByText("Tracé publié par un organisme public, à vérifier").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /PNR Queyras \(Licence Ouverte 2\.0\)/ }).first()).toBeVisible();
  // Par la barre d’étapes : un rechargement partirait avant l’enregistrement.
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Relire/ }).click();
  const source = page.getByRole("region", { name: "Trace d’un sentier publié par un organisme public" });
  await expect(source).toContainText("Fiche datée du 12 novembre 2025");
  await expect(source).toContainText("Ce n’est pas la date d’un relevé sur le terrain.");
  await expect(source.getByRole("link", { name: /PNR Queyras/ })).toBeVisible();
});
