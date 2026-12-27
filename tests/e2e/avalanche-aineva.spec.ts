import type { Page } from "@playwright/test";
import { expect, openMap, seeWholeArc, test } from "./support";

/** Données fictives — ne pas utiliser pour une sortie. */
function body(service: { name: string; url: string }, zone: string, expired: boolean) {
  const hour = 3_600_000;
  const now = Date.now() - (expired ? 120 * hour : 0);
  return {
    status: "ok", receivedAt: Date.now(),
    bulletins: [{
      id: "fictif", publishedAt: now - 2 * hour, validFrom: now - 2 * hour, validTo: now + 22 * hour, nextUpdate: null,
      regions: [zone], attribution: [service],
      ratings: [{ level: 2, word: "limité", subdivision: "", period: "all_day", elevation: "au-dessus de 2000 m" }],
      problems: [{ type: "wind_slab", label: "Neige soufflée", period: "all_day", elevation: "au-dessus de 2000 m", aspects: ["N"], text: "Problème fictif." }],
      sections: [{ heading: "Activité avalancheuse", text: "Activité fictive." }],
      rings: [[[[5, 43], [15, 43], [15, 48], [5, 48], [5, 43]]]],
    }],
  };
}

const block = (page: Page) => page.getByRole("region", { name: "Bulletin d’avalanche" });

/** La vue de tout l'arc est centrée sur la Lombardie. */
async function openAtLombardy(page: Page) {
  await openMap(page);
  await seeWholeArc(page);
  await page.getByRole("tab", { name: "Conditions" }).click();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
}

test("Lombardie : AINEVA proposé, demandé au clic avec le seul numéro de région, administration citée", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/api/avalanche/it**", (route) => {
    asked.push(new URL(route.request().url()).search);
    return route.fulfill({ json: body({ name: "ARPA Lombardia", url: "https://bollettini.aineva.it" }, "Zone fictive de Lombardie", false) });
  });
  await openAtLombardy(page);
  await expect(block(page).locator("option").first()).toHaveText("Selon le point : Lombardie, Italie (AINEVA)");
  expect(asked).toEqual([]);
  await block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" }).click();
  await expect(block(page)).toContainText("Bulletin officiel de");
  await expect(block(page)).toContainText("ARPA Lombardia");
  await expect(block(page)).toContainText("Publié le");
  await expect(block(page)).toContainText("Valable du");
  await expect(block(page)).toContainText("Degré 2 sur 5 : limité");
  await expect(block(page)).toContainText("Activité fictive.");
  await expect(block(page)).toContainText("pas d’une pente");
  await expect(block(page).getByRole("link", { name: "AINEVA", exact: true })).toHaveAttribute("href", "https://bollettini.aineva.it");
  await expect(block(page).getByRole("link", { name: "CC BY 4.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/");
  expect(asked).toEqual(["?region=IT-25"]);
});

test("AINEVA en panne : l'état est dit, rien à la place, et on peut recommencer", async ({ page }) => {
  await page.route("**/api/avalanche/it**", (route) => route.fulfill({ status: 502, json: { status: "failed" } }));
  await openAtLombardy(page);
  await block(page).getByRole("button", { name: "Voir le bulletin AINEVA pour ce point" }).click();
  await expect(block(page).getByRole("alert")).toContainText("indisponible");
  await expect(block(page)).not.toContainText("Degré");
  await expect(block(page).getByRole("button", { name: "Réessayer" })).toBeVisible();
});

test("Val d'Aran expiré : la date d'expiration et la validité, aucun degré", async ({ page }) => {
  await page.route("**/api/avalanche/aran", (route) => route.fulfill({
    json: body({ name: "Lauegi, Conselh Generau d’Aran", url: "https://lauegi.report" }, "Zone fictive d’Aran", true),
  }));
  await openAtLombardy(page);
  await page.getByLabel("Source du bulletin").selectOption({ label: "Val d’Aran (Lauegi)" });
  await block(page).getByRole("button", { name: "Voir le bulletin du Val d’Aran pour ce point" }).click();
  await expect(block(page)).toContainText("Bulletin expiré depuis le");
  await expect(block(page)).toContainText("Il était valable à partir du");
  await expect(block(page)).not.toContainText("Degré");
  await expect(block(page)).not.toContainText("Activité fictive.");
  await expect(block(page).getByRole("link", { name: "Lire le bulletin officiel" })).toHaveAttribute("href", "https://lauegi.report");
});
