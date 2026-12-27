import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { parseSkitourOutings, parseSkitourTopo, parseSkitourTopos } from "../../src/features/itineraires/logique/skitour";
import { expect, openMap, searchZone, settled, test } from "./support";

/** Serveur à clé factice ; le relais est simulé ici, à partir des exemples publiés : Skitour n'est jamais appelé. */
const json = (name: string): unknown => JSON.parse(readFileSync(path.join(__dirname, "..", "fixtures", "routes", `${name}.json`), "utf8"));

async function fakeRelay(page: Page) {
  const asked: URL[] = [];
  await page.route("**/api/itineraires/skitour?**", (route) => {
    const url = new URL(route.request().url());
    asked.push(url);
    return route.fulfill({
      json: url.searchParams.has("topo")
        ? { status: "ok", topo: parseSkitourTopo(json("skitour-topo"), 1), outings: parseSkitourOutings(json("skitour-sorties")), receivedAt: Date.now() }
        : { status: "ok", topos: [...parseSkitourTopos(json("skitour-topos"))!, { ...parseSkitourTopo(json("skitour-topo"), 1), id: 1, name: "Topo sans faits", massif: null, startName: null, startAltitude: null, at: null, heightDiff: null, orientation: null, skiGrade: null, difficulty: null, exposure: null }], receivedAt: Date.now() },
    });
  });
  return asked;
}

test("topos de Skitour au clic, sources distinctes, dates de sorties sans texte", async ({ page }) => {
  const asked = await fakeRelay(page);
  await openMap(page);
  await searchZone(page);
  const block = page.getByRole("region", { name: "Topos de ski sur Skitour" });
  await expect(block).toBeVisible();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);

  await block.getByRole("button", { name: "Chercher les topos de ski sur Skitour" }).click();
  const list = block.getByRole("list", { name: "Topos de Skitour" });
  await expect(list.getByRole("button")).toHaveCount(3);
  await expect(list).toContainText("Massif : Chartreuse");
  await expect(list).toContainText("Dénivelé : 780 m");
  await expect(list).toContainText("Ski : 2.3 (échelle ski de Skitour, 1 à 5)");
  const bare = list.getByRole("button", { name: /Topo sans faits/ });
  await expect(bare).toContainText("Dénivelé : non renseigné");
  await expect(bare).toContainText("Ski : non coté");
  await expect(block.getByRole("link", { name: "CC BY-SA 4.0" })).toBeVisible();
  // Le lien public vers la page des sorties reste dans la fiche camptocamp ; ici, les deux sources ne sont pas mêlées.
  await expect(page.getByRole("list", { name: "Itinéraires trouvés" })).not.toContainText("Skitour");

  await bare.click();
  await expect(block.getByText("Auteur du topo : Jeroen")).toBeVisible();
  await expect(block.getByRole("link", { name: /Sortie du 2 décembre 2022/ })).toHaveAttribute("href", /^https:\/\/skitour\.fr\/sorties\/\d+$/);
  await expect(block.getByRole("link", { name: /Sortie du 1er décembre 2022/ })).toBeVisible();
  await expect(block.getByRole("link", { name: /Lire le topo sur Skitour/ })).toHaveAttribute("href", "https://skitour.fr/topos/1");
  await expect(block).toContainText("Une sortie récente ne dit rien des conditions du jour.");
  const text = (await block.innerText()).toLowerCase();
  for (const word of ["sûr", "recommandé", "praticable", "invent"]) expect(text, word).not.toContain(word);
  expect(asked.map((url) => [...url.searchParams.keys()].join())).toEqual(["lat,lng", "topo"]);

  await settled(page);
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);

  const shots = process.env.SKITOUR_SHOTS;
  if (shots) {
    await block.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${shots}/skitour-ordinateur.png` });
    await block.getByRole("link", { name: "CC BY-SA 4.0" }).evaluate((node) => node.scrollIntoView({ block: "end" }));
    await page.screenshot({ path: `${shots}/skitour-ordinateur-fiche.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await block.getByRole("heading", { name: "Topos de ski sur Skitour" }).evaluate((node) => node.scrollIntoView({ block: "start" }));
    await settled(page);
    await page.screenshot({ path: `${shots}/skitour-telephone.png` });
    await block.getByRole("link", { name: "CC BY-SA 4.0" }).evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `${shots}/skitour-telephone-fiche.png` });
  }
});
