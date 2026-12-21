import { expect, openFold, openMap, test } from "./support";

const START = { latitude: 45.0, longitude: 6.0, accuracy: 5 };
const MOVED = { latitude: 45.001, longitude: 6.0, accuracy: 5 };
const DURING_PAUSE = { latitude: 45.05, longitude: 6.0, accuracy: 5 };
const RESUMED = { latitude: 45.002, longitude: 6.0, accuracy: 5 };
const RESUMED_FURTHER = { latitude: 45.003, longitude: 6.0, accuracy: 5 };

const distance = (page: import("@playwright/test").Page) => page.getByTestId("live-distance");

test("demande la position seulement après le bouton, mesure la trace, puis l'ouvre comme un fichier importé", async ({ page, context, baseURL }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await expect(page.getByRole("heading", { name: "Enregistrer avec le GPS" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "précision" })).toHaveCount(0);

  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "précision ± 5 m" })).toBeVisible();
  await expect(distance(page)).toHaveText("0 m");

  await context.setGeolocation(MOVED);
  await expect(distance(page)).not.toHaveText("0 m");
  const afterFirstLeg = await distance(page).textContent();

  await page.getByRole("button", { name: "Mettre en pause" }).click();
  await expect(page.getByText("Reprendre cette trace ?", { exact: false })).toBeVisible();
  // Un déplacement pendant la pause n'est jamais mesuré : rien ne doit repartir avant « Reprendre ».
  await context.setGeolocation(DURING_PAUSE);
  await page.waitForTimeout(300);
  await expect(distance(page)).toHaveText(afterFirstLeg!);

  await page.getByRole("button", { name: "Reprendre" }).click();
  // Laisse le premier point du nouveau tronçon arriver avant d'en poser un second : sinon seul le dernier compte.
  await context.setGeolocation(RESUMED);
  await page.waitForTimeout(500);
  await context.setGeolocation(RESUMED_FURTHER);
  await expect(distance(page)).not.toHaveText(afterFirstLeg!);

  await page.getByRole("button", { name: "Arrêter l’enregistrement" }).click();
  await expect(page.getByRole("heading", { name: "Suivi GPS" })).toBeVisible();
  const open = page.getByRole("button", { name: "Ouvrir comme trace" });
  await expect(open).toBeEnabled();
  await open.click();

  await expect(page.getByRole("heading", { name: "Trace enregistrée en direct" })).toBeVisible();
  // Deux tronçons : la pause a séparé le premier mouvement de la reprise, sans raccord.
  await expect(page.getByText(/points, 2 segments/)).toBeVisible();
});

test("la position refusée se dit en clair, et rien n'est enregistré sans elle", async ({ page }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "refusée" })).toBeVisible();
});

test("une trace interrompue (page fermée) survit à un rechargement : rien ne reprend sans un geste", async ({ page, context, baseURL }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  // Laisse le premier point arriver avant d'en poser un second : sinon seul le dernier compte.
  await expect(distance(page)).toHaveText("0 m");
  await context.setGeolocation(MOVED);
  await expect(distance(page)).not.toHaveText("0 m");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Suivi GPS" })).toBeVisible();
  await expect(page.getByText("Reprendre cette trace ?", { exact: false })).toBeVisible();
  // Avant le geste explicite, la position n'est pas redemandée.
  await expect(page.getByRole("status").filter({ hasText: "précision" })).toHaveCount(0);

  await page.getByRole("button", { name: "Arrêter l’enregistrement" }).click();
  await page.getByRole("button", { name: "Supprimer cette trace" }).click();
  await page.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeVisible();
});

test("un point reçu entre deux battements de l'horloge n'a jamais un âge négatif", async ({ page, context, baseURL }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  await expect(distance(page)).toHaveText("0 m");

  await page.waitForTimeout(1_500);
  await context.setGeolocation(MOVED);
  await expect(distance(page)).not.toHaveText("0 m");
  await expect(page.getByRole("status").filter({ hasText: "précision" })).toContainText("il y a moins d’une minute");
});

test("position momentanément indisponible : la mesure continue, « Reprendre » n'est pas proposé", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.watchPosition = (_ok, error) => {
      setTimeout(() => error?.({ code: 2, PERMISSION_DENIED: 1 } as GeolocationPositionError), 0);
      return 1;
    };
  });
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Position indisponible" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mettre en pause" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reprendre" })).toHaveCount(0);
});

test("une trace gardée mais illisible est signalée", async ({ page }) => {
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeEnabled();
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const request = indexedDB.open("alpisafe-trace-locale", 1);
        request.onsuccess = () => {
          const transaction = request.result.transaction("trace", "readwrite");
          transaction.objectStore("trace").put({ status: "?" }, "en-cours");
          transaction.oncomplete = () => done();
        };
      }),
  );
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "illisible" })).toBeVisible();
});
