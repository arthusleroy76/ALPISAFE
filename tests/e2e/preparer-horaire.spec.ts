import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const step = (page: Page, name: string) => page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: new RegExp(`^${name}`) });
const saved = (page: Page) => page.getByText(/Gardée sur cet appareil à/).filter({ visible: true });
const arrival = (page: Page) => page.getByTestId("schedule-arrival");

const NO_ALTITUDE = { name: "sans-altitude.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from('<gpx version="1.1" creator="tests"><trk><trkseg><trkpt lat="45.92" lon="6.875"/><trkpt lat="45.935" lon="6.875"/></trkseg></trk></gpx>') };

async function withTrack(page: Page, file: string | typeof NO_ALTITUDE = "tests/fixtures/montee-fictive.gpx") {
  await page.goto("/fr/preparer");
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles(file);
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await expect(page).toHaveURL(/\?sortie=/);
}

test("journée simple : horaire, point de décision, trajet, puis Relire et rechargement", async ({ page }) => {
  await withTrack(page);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(3));
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(arrival(page)).toContainText(/Arrivée estimée (vers|entre)/);
  await expect(page.getByTestId("daylight")).toContainText("coucher");

  await page.getByLabel("Nom du point").fill("Col fictif");
  await page.getByLabel("Au kilomètre").fill("2");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await page.getByLabel("Ajouter un point de décision").selectOption({ label: "Col fictif" });
  await expect(page.getByRole("group", { name: "Point de décision : Col fictif" })).toHaveCount(0);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await expect(page.getByRole("group", { name: "Point de décision : Col fictif" })).toBeFocused();
  const point = page.getByRole("group", { name: "Point de décision : Col fictif" });
  await point.getByLabel("Ce que je regarde ici").fill("Le vent au col");
  await point.getByLabel("Ce que je fais sinon").fill("Redescendre");
  await point.getByLabel("Heure limite à ce point").fill("15:00");
  await expect(point.getByRole("status")).toBeEmpty();
  await point.getByLabel("Heure limite à ce point").fill("07:10");
  await expect(point.getByRole("status")).toContainText("atteint ou dépasse ta limite");

  await page.getByLabel("Trajet depuis chez toi (minutes, facultatif)").fill("60");
  await expect(page.getByTestId("horaire-home")).toContainText("Départ de la maison à 6 h 00.");
  await expect(page.getByTestId("horaire-home")).toContainText("la trace ne finit pas près de son départ");
  await expect(page.locator(".prep")).not.toContainText(/tu as le temps|dans les temps|\bOK\b|\bsûre?\b|validé|feu vert/i);
  await expect(saved(page)).toBeVisible();

  await step(page, "Relire").click();
  await expect(page.getByRole("region", { name: /À vérifier/ })).toContainText("Point de décision : Col fictif");
  const filled = page.getByRole("region", { name: "Renseigné" });
  await expect(filled).toContainText("Arrivée estimée");
  await expect(filled).toContainText("Règle");
  await expect(filled).toContainText("Le vent au col");
  await expect(filled).toContainText("Départ de la maison à 6 h 00.");

  await page.reload();
  await step(page, "Repli").click();
  await expect(point.getByLabel("Ce que je fais sinon")).toHaveValue("Redescendre");
  await page.getByRole("button", { name: "Retirer cette décision : Col fictif" }).click();
  await expect(page.getByRole("button", { name: "Annuler le retrait" })).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Décision retirée : Col fictif." })).toBeVisible();
  await page.getByRole("button", { name: "Annuler le retrait" }).click();
  await expect(point).toBeFocused();
  await expect(point.getByLabel("Ce que je regarde ici")).toHaveValue("Le vent au col");
  await page.getByRole("button", { name: "Retirer Col fictif" }).click();
  const orphans = page.getByTestId("horaire-orphans");
  await expect(orphans).toContainText("Sans point");
  await expect(orphans).toContainText("Le vent au col");
});

test("repères du fichier repris à la demande, puis plusieurs jours à revoir", async ({ page }) => {
  await withTrack(page);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(3));
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ").fill("07:00");
  await expect(page.getByText(/1 repère du fichier à plus de 200 m/)).toBeVisible();
  await page.getByRole("button", { name: "Reprendre le repère du fichier : Col fictif" }).click();
  await expect(page.getByRole("status").filter({ hasText: "1 repère du fichier repris" })).toBeFocused();
  await expect(page.getByRole("list", { name: "Points de passage" })).toContainText("Col fictif");
  await expect(page.getByRole("button", { name: /^Reprendre le/ })).toHaveCount(0);
  await page.locator("#prep-limit-time").fill("11:00");

  await step(page, "Lieu et date").click();
  await page.getByLabel("Nombre de jours").fill("45");
  await expect(page.getByRole("alert").filter({ hasText: "Entre 1 et 30" })).toBeVisible();
  await page.getByLabel("Nombre de jours").fill("3");
  await expect(step(page, "Repli")).toContainText("À revoir");
  await step(page, "Repli").click();
  await expect(page.getByText("Le nombre de jours de la sortie a changé", { exact: false })).toBeVisible();
  await expect(page.getByText("Sortie de plusieurs jours : les heures limites ne sont pas comparées à l’horaire.")).toBeVisible();
  await expect(saved(page)).toBeVisible();
});

test("le nombre de jours reste à l'écran pendant qu'on le retape sans jour choisi", async ({ page }) => {
  await withTrack(page);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(3));
  await page.getByLabel("Nombre de jours").fill("3");
  await page.getByRole("radio", { name: "Pas encore décidé" }).check();
  const days = page.getByLabel("Nombre de jours");
  await days.click();
  await days.press("ControlOrMeta+a");
  await days.press("Backspace");
  await expect(days).toBeFocused();
  await days.press("2");
  await expect(days).toHaveValue("2");
});

test("départ à 23 h : l'arrivée tombe le lendemain, avec le soleil de ce jour-là", async ({ page }) => {
  await withTrack(page);
  await page.getByRole("radio", { name: "Une date" }).check();
  await page.getByLabel("Jour de la sortie").fill(day(3));
  await step(page, "Repli").click();
  await page.getByLabel("Heure de départ").fill("23:00");
  await expect(arrival(page)).toContainText("le lendemain");
  await expect(page.getByText(/La durée la plus longue arrive un autre jour que le départ/)).toContainText("lever");
  await expect(page.getByTestId("daylight")).toContainText("Départ noté après la fin du crépuscule civil");
});

test("trace sans altitude : la phrase dit ce qui manque et mène à la bonne étape", async ({ page }) => {
  await withTrack(page, NO_ALTITUDE);
  await step(page, "Repli").click();
  await expect(page.getByText(/Ta trace n’a aucune altitude, donc pas d’horaire/)).toBeVisible();
  await expect(page.getByLabel("Heure de départ")).toHaveCount(0);
  await page.getByRole("link", { name: "Aller à « Lieu et date »" }).click();
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
});

test("une ancienne sortie s'ouvre à l'étape Repli avec sa trace et son heure limite", async ({ page }) => {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({
        version: 1, id: "ancienne", savedAt: "2026-11-02T10:00:00.000Z", title: "Montée fictive",
        main: { fileName: "f.gpx", demo: false, text: '<gpx version="1.1"><trk><trkseg><trkpt lat="45.0" lon="6.0"><ele>1000</ele></trkpt><trkpt lat="45.018" lon="6.0"><ele>1600</ele></trkpt></trkseg></trk></gpx>' },
        timing: { start: "06:30", pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
        planB: { checkpoint: "arrivee", limit: "11:00", note: "Redescendre par le même chemin" },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer/repli?sortie=ancienne");
  await expect(page.getByLabel("Heure de départ")).toHaveValue("06:30");
  await expect(page.getByLabel("Point de demi-tour")).toHaveValue("arrivee");
  await expect(page.getByText(/la même que « Heure limite » en haut de la page/)).toContainText("11 h 00");
  await expect(page.getByText("Aucune descente dans cette trace : le retour n’est pas compté.")).toBeVisible();
  await expect(page.getByText("Note une date pour voir le lever et le coucher du soleil.")).toBeVisible();
});

test("une date abîmée dans une sortie gardée ne casse pas l'étape Repli", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put({
        version: 1, id: "abimee", savedAt: "2026-11-02T10:00:00.000Z", title: "Date abîmée",
        main: { fileName: "f.gpx", demo: false, text: '<gpx version="1.1"><trk><trkseg><trkpt lat="45.0" lon="6.0"><ele>1000</ele></trkpt><trkpt lat="45.018" lon="6.0"><ele>1600</ele></trkpt></trkseg></trk></gpx>' },
        details: { date: "2026-13-45" },
        timing: { start: "23:00", pause: "", pace: { flatKmH: "4", ascentMH: "300", descentMH: "500" } },
      });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto("/fr/preparer/repli?sortie=abimee");
  await expect(arrival(page)).toContainText("le lendemain");
  await expect(page.getByText("Note une date pour voir le lever et le coucher du soleil.")).toBeVisible();
  expect(errors).toEqual([]);
});
