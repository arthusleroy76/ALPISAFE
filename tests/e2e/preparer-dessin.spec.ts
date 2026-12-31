import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./support";

// Next garde la page quittée : sa petite carte reste dans le document.
const map = (page: Page) => page.locator(".prep-map").filter({ visible: true });
const points = (page: Page) => page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");
const open = (page: Page) => page.getByRole("button", { name: "Dessiner un tracé" });
const center = (page: Page) => page.getByRole("button", { name: "Ajouter le centre de la carte" });
const finish = (page: Page) => page.getByRole("button", { name: "Terminer le tracé" });
const chosen = (page: Page) => page.getByRole("heading", { name: /Ton lieu/ });
const drawn = (page: Page) => page.getByText("Tracé fait à la main, en lignes droites entre tes points : ce n’est pas un chemin vérifié.");
const elevate = (page: Page) => page.getByRole("button", { name: "Ajouter les altitudes du relief" });
const resume = (page: Page) => page.getByRole("button", { name: "Reprendre ce tracé" });
const slider = (page: Page) => page.getByRole("slider", { name: "Position sur le profil altimétrique" });
const saved = (page: Page) => expect(page.getByText(/Gardée sur cet appareil à/).filter({ visible: true })).toBeVisible();

const addPassagePoint = (page: Page) => page.evaluate(() => new Promise<void>((resolve, reject) => {
  const request = indexedDB.open("alpisafe", 1);
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const store = request.result.transaction("sorties", "readwrite").objectStore("sorties");
    const all = store.getAll();
    all.onsuccess = () => {
      const put = store.put({ ...all.result[0], checkpoints: [{ id: "ajout-1", index: 1, name: "Lac fictif", origin: "ajout" }] });
      put.onsuccess = () => resolve();
    };
  };
}));

const ready = async (page: Page) => expect(map(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });

async function arrive(page: Page) {
  await page.goto("/fr/preparer");
  await ready(page);
}

/** Rapproche la carte, pour un tracé de quelques kilomètres : le relief se lit alors sur peu de tuiles. */
async function atMassif(page: Page) {
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect.poll(async () => Number(await map(page).getAttribute("data-zoom"))).toBeGreaterThan(10);
  await expect(map(page)).toHaveAttribute("data-center", "44.9200, 6.3300");
}

/** Touche la carte autour du milieu de sa partie visible, à droite du bandeau sur grand écran. */
async function tapMap(page: Page, dx: number, dy: number, touch = false) {
  const box = (await map(page).boundingBox())!;
  const covered = (page.viewportSize()?.width ?? 0) >= 768 ? 392 : 0;
  const x = box.x + covered + (box.width - covered) / 2 + dx;
  const y = box.y + box.height / 2 + dy;
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function draw(page: Page) {
  await open(page).click();
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toBeVisible();
  await tapMap(page, -60, 20);
  await expect(points(page)).toHaveCount(1);
  await tapMap(page, 40, -30);
  await expect(points(page)).toHaveCount(2);
}

async function go(page: Page, name: string) {
  const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await bar.getByRole("button", { name: "Toutes les étapes" }).click();
    await page.getByRole("dialog", { name: "Toutes les étapes" }).getByRole("link", { name: new RegExp(name) }).click();
  } else await bar.getByRole("link", { name: new RegExp(name) }).click();
}

const axe = async (page: Page) => expect((await new AxeBuilder({ page }).include(".prep-lieu").exclude(".prep-map .map-canvas").analyze()).violations).toEqual([]);

test("sans lieu : dessiner, nommer, terminer ; le premier point devient le lieu", async ({ page, network }) => {
  await arrive(page);
  await open(page).click();
  await expect(page.getByText("reliés en ligne droite : ce n’est pas un chemin", { exact: false })).toBeVisible();
  await expect(page.getByText("Il est perdu si tu recharges la page", { exact: false })).toBeVisible();
  await expect(page.getByRole("search")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Ou commence par un massif" })).toHaveCount(0);
  await expect(finish(page)).toBeDisabled();

  await tapMap(page, -60, 20);
  await expect(page.getByText(/Point touché/)).toHaveCount(0);
  await tapMap(page, 40, -30);
  await expect(points(page)).toHaveCount(2);
  await expect(page.locator(".prep-map .draw-aim")).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoomer", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rechercher dans cette zone" })).toHaveCount(0);
  await center(page).click();
  await expect(points(page)).toHaveCount(3);
  await page.getByRole("button", { name: "Annuler le dernier point" }).click();
  await page.getByLabel("Nom du point 2").fill("Col fictif");
  await axe(page);
  await finish(page).click();

  await expect(chosen(page)).toContainText("Tracé à la main");
  await expect(drawn(page)).toBeVisible();
  await expect(page.getByText(/Trace de ton fichier/)).toHaveCount(0);
  await expect(page).toHaveURL(/sortie=/);
  await expect(slider(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Lire les altitudes du relief" })).toHaveCount(0);
  await expect(elevate(page)).toBeVisible();
  await expect(resume(page)).toBeVisible();
  // Rien à comparer pour ce tracé : aucun bloc ne reste annoncé « en chargement ».
  await expect(page.getByText("Chargement…").filter({ visible: true })).toHaveCount(0);
  await axe(page);
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("un point pris sur la carte reste le lieu, sans passer par « Changer de lieu »", async ({ page }) => {
  await arrive(page);
  await tapMap(page, 0, 0);
  await page.getByRole("button", { name: "Prendre ce point" }).click();
  const name = await chosen(page).textContent();
  await draw(page);
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
  await expect(chosen(page)).toHaveText(name!);
});

test("depuis un massif : le premier point devient le lieu, le massif reste dit", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  await expect(chosen(page)).toContainText("Tracé à la main");
  await expect(page.getByText("Écrins · Source : point pris sur la carte")).toBeVisible();
});

test("au clavier : ouvrir, déplacer la carte, ajouter son centre, terminer, abandonner", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await open(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".prep-panel div.stack[tabindex='-1']")).toBeFocused();
  await center(page).focus();
  await page.keyboard.press("Enter");
  await expect(points(page)).toHaveCount(1);
  const before = await map(page).getAttribute("data-center");
  await page.locator(".prep-map canvas").focus();
  await page.keyboard.press("ArrowRight");
  await expect(map(page)).not.toHaveAttribute("data-center", before!);
  await center(page).focus();
  await page.keyboard.press("Enter");
  await expect(points(page)).toHaveCount(2);
  await finish(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#prep-chosen-title")).toBeFocused();

  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await open(page).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Abandonner" }).focus();
  await page.keyboard.press("Enter");
  await expect(open(page)).toBeFocused();
  await expect(drawn(page)).toBeVisible();
});

test("une autre trace jointe : refuser la confirmation garde le dessin et la trace", async ({ page }) => {
  await arrive(page);
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await ready(page);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await draw(page);
  await expect(page.getByText("remplacera la trace jointe", { exact: false })).toBeVisible();
  let asked = "";
  page.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.dismiss();
  });
  await finish(page).click();
  expect(asked).toContain("Remplacer la trace jointe ?");
  await expect(points(page)).toHaveCount(2);
  page.once("dialog", (dialog) => void dialog.accept());
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
});

test("reprendre : rien à perdre, pas de question ; un point ajouté est nommé avant de partir", async ({ page }) => {
  const questions: string[] = [];
  let answer = false;
  page.on("dialog", (dialog) => {
    questions.push(dialog.message());
    void (answer ? dialog.accept() : dialog.dismiss());
  });
  await arrive(page);
  await atMassif(page);
  await open(page).click();
  await tapMap(page, -60, 20);
  await tapMap(page, 40, -30);
  await page.getByLabel("Nom du point 2").fill("Col fictif");
  await finish(page).click();

  await resume(page).click();
  await expect(points(page)).toHaveCount(2);
  await expect(page.getByLabel("Nom du point 2")).toHaveValue("Col fictif");
  await tapMap(page, 80, 40);
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
  expect(questions).toEqual([]);
  await saved(page);

  // Un point ajouté depuis une autre page : sans altitude, l'étape Repli n'en propose pas.
  await addPassagePoint(page);
  await page.reload();
  await expect(drawn(page)).toBeVisible();

  await elevate(page).click();
  expect(questions.at(-1)).toContain("ne pourra plus être repris point par point, et tu perdras : 1 point de passage ajouté.");
  await expect(elevate(page)).toBeVisible();
  await resume(page).click();
  await expect(page.getByText("tu perdras : 1 point de passage ajouté", { exact: false })).toBeVisible();
  // Repris sans rien changer : rien ne part, aucune question.
  await finish(page).click();
  expect(questions).toHaveLength(1);
  await resume(page).click();
  await page.getByRole("button", { name: "Retirer le point 3" }).click();
  await finish(page).click();
  expect(questions.at(-1)).toContain("Remplacer le tracé par ces points ? Tu perdras : 1 point de passage ajouté.");
  await expect(points(page)).toHaveCount(2);
  answer = true;
  await finish(page).click();
  await expect(drawn(page)).toBeVisible();
});

test("les altitudes du relief donnent un profil, et le tracé reste dit fait à la main", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  await expect(page.getByText("ne pourra plus être repris point par point", { exact: false })).toBeVisible();
  await elevate(page).click();
  const done = page.getByRole("status").filter({ hasText: "Altitudes du modèle de relief ajoutées" });
  await expect(done).toBeVisible();
  await expect(done.locator("..")).toBeFocused();
  await expect(page.getByText("Route GPX : les points sont reliés", { exact: false })).toHaveCount(0);
  await expect(slider(page)).toBeVisible();
  await expect(drawn(page)).toBeVisible();
  await expect(page.getByText("du relief", { exact: true }).first()).toBeVisible();
  await expect(resume(page)).toHaveCount(0);
  await expect(elevate(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /avec le relief|altitudes du relief/ })).toHaveCount(0);
  await axe(page);
  await saved(page);
  await page.reload();
  await expect(drawn(page)).toBeVisible();
  await expect(slider(page)).toBeVisible();
});

test("relief injoignable : c'est dit, le tracé ne change pas", async ({ page, network }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  network.down.add("terrain");
  await elevate(page).click();
  await expect(page.locator(".prep-panel").getByRole("alert")).toContainText("Altitude introuvable");
  await expect(elevate(page)).toBeFocused();
  await expect(resume(page)).toBeVisible();
  await expect(slider(page)).toHaveCount(0);
  network.down.delete("terrain");
  await elevate(page).click();
  await expect(slider(page)).toBeVisible();
});

test("un élément ajouté pendant la lecture du relief : rien n’est appliqué, et c’est dit", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await draw(page);
  await finish(page).click();
  await saved(page);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let asked = 0;
  await page.route(/mapterhorn/, async (route) => {
    asked += 1;
    await held;
    await route.fallback();
  });
  await elevate(page).click();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await addPassagePoint(page);
  const reread = page.evaluate(() => new Promise<void>((resolve) => {
    document.dispatchEvent(new Event("visibilitychange"));
    setTimeout(resolve, 500);
  }));
  await reread;
  release();
  await expect(page.getByText("Ta préparation a changé pendant la lecture du relief : rien n’a été appliqué. Réessaie.")).toBeVisible();
  await expect(elevate(page)).toBeEnabled();
  await expect(slider(page)).toHaveCount(0);
});

test("le dessin suit d'une étape à l'autre, reste à sa sortie et se perd au rechargement", async ({ page }) => {
  const header = page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Préparer une sortie" });
  const resumeOuting = (name: string) => page.getByRole("link", { name: new RegExp(`Reprendre : ${name}`) });
  const take = async (dx: number) => {
    await tapMap(page, dx, 0);
    await page.getByRole("button", { name: "Prendre ce point" }).click();
    await expect(page).toHaveURL(/sortie=/);
    await saved(page);
    return (await chosen(page).textContent())!.replace("Ton lieu : ", "");
  };
  await arrive(page);
  const first = await take(-60);
  await header.click();
  await expect(chosen(page)).toHaveCount(0);
  await ready(page);
  const second = await take(90);
  expect(second).not.toBe(first);

  await header.click();
  await resumeOuting(first).click();
  await expect(chosen(page)).toContainText(first);
  await ready(page);
  await draw(page);
  // Plus d'étapes que Next n'en garde en mémoire.
  for (const step of ["Météo", "Conditions", "Organisation", "Repli", "Lieu et date"]) await go(page, step);
  await expect(points(page)).toHaveCount(2);

  await header.click();
  await expect(points(page)).toHaveCount(0);
  await resumeOuting(second).click();
  await expect(chosen(page)).toContainText(second);
  await expect(points(page)).toHaveCount(0);
  await header.click();
  await resumeOuting(first).click();
  await expect(points(page)).toHaveCount(2);
  await expect(page.locator(".prep-map .draw-aim")).toBeVisible();
  await page.reload();
  await expect(chosen(page)).toContainText(first);
  await expect(points(page)).toHaveCount(0);
});

test("carte agrandie : terminer la réduit et rend le focus au lieu", async ({ page }) => {
  await arrive(page);
  await draw(page);
  await page.getByRole("button", { name: "Agrandir la carte" }).click();
  await page.getByRole("group", { name: "Commandes du tracé" }).getByRole("button", { name: "Terminer le tracé" }).click();
  await expect(map(page)).toHaveAttribute("data-map-size", "normal");
  await expect(page.locator("#prep-chosen-title")).toBeFocused();
});

test("abandonner après une reprise rend le focus au lieu", async ({ page }) => {
  await arrive(page);
  await draw(page);
  await finish(page).click();
  await resume(page).click();
  // La trace jointe ne se dessine pas sous les points repris.
  await expect(map(page)).not.toHaveAttribute("data-trace", "");
  await page.getByRole("button", { name: "Abandonner" }).click();
  await expect(map(page)).toHaveAttribute("data-trace", "");
  await expect(page.locator("#prep-chosen-title")).toBeFocused();
});

test("les commandes de fin restent au-dessus de la liste, sans faire défiler", async ({ page }) => {
  await arrive(page);
  await draw(page);
  for (const [dx, dy] of [[0, 40], [80, -60]]) await tapMap(page, dx, dy);
  await expect(points(page)).toHaveCount(4);
  const abandon = page.getByRole("button", { name: "Abandonner" });
  for (const button of [finish(page), abandon]) {
    expect((await button.boundingBox())!.y).toBeLessThan((await points(page).first().boundingBox())!.y);
    await expect(button).toBeInViewport({ ratio: 1 });
  }
});

test("lieu de type massif : son repère ne couvre pas la croix", async ({ page }) => {
  await arrive(page);
  await atMassif(page);
  await expect(page.locator(".place-marker")).toHaveCount(1);
  await open(page).click();
  await expect(page.locator(".place-marker")).toHaveCount(0);
  await page.getByRole("button", { name: "Abandonner" }).click();
  await expect(page.locator(".place-marker")).toHaveCount(1);
});

async function tapPlaceMarker(page: Page, touch = false) {
  await arrive(page);
  await map(page).scrollIntoViewIfNeeded();
  await tapMap(page, 0, 0, touch);
  await page.getByRole("button", { name: "Prendre ce point" }).click();
  await open(page).click();
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toBeVisible();
  // La caméra rejoint le point pris : on ne vise le repère qu'une fois immobile.
  let marker = "";
  await expect.poll(async () => marker === (marker = JSON.stringify(await page.locator(".place-marker").boundingBox())), { intervals: [500] }).toBe(true);
  const box = JSON.parse(marker) as { x: number; y: number; width: number; height: number };
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await expect(points(page)).toHaveCount(1);
}

test("lieu choisi : un appui sur son repère pose un point, que l'étiquette ne cache pas", async ({ page }) => {
  await tapPlaceMarker(page);
  await expect(page.locator(".place-marker")).toHaveCount(1);
  await expect(page.locator(".place-marker span")).toBeHidden();
  await page.getByRole("button", { name: "Abandonner" }).click();
  await expect(page.locator(".place-marker span")).toBeVisible();
});

/** Retient le code du dessin, reconnu à son titre ; à poser avant d'ouvrir la page. La fonction rendue le laisse arriver. */
async function holdCode(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  // Sur le contexte : le service worker demande aussi ce code, hors de portée d'un filtre de page.
  await page.context().route(/_next\/static\/.*\.js/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("Tracé en cours")) await held;
    await route.fulfill({ response, body });
  });
  return release;
}

test("un appui donné avant l'arrivée du code pose quand même son point", async ({ page }) => {
  const release = await holdCode(page);
  await arrive(page);
  await open(page).click();
  await expect(page.locator(".draw-aim")).toBeVisible();
  await tapMap(page, -60, 20);
  await tapMap(page, 40, -30);
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toHaveCount(0);
  release();
  await expect(points(page)).toHaveCount(2);
  // Le service worker peut encore télécharger : ses demandes s'arrêtent avec la page.
  await page.context().unrouteAll({ behavior: "ignoreErrors" });
});

test("un appui d'un dessin abandonné avant l'arrivée du code ne passe pas dans le suivant", async ({ page }) => {
  const release = await holdCode(page);
  await arrive(page);
  await open(page).click();
  await expect(page.locator(".draw-aim")).toBeVisible();
  await tapMap(page, -60, 20);
  await page.getByRole("button", { name: "Abandonner" }).click();
  await open(page).click();
  await expect(page.locator(".draw-aim")).toBeVisible();
  await tapMap(page, 40, -30);
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toHaveCount(0);
  release();
  await expect(page.getByRole("heading", { name: "Tracé en cours" })).toBeVisible();
  await expect(points(page)).toHaveCount(1);
  // Le service worker peut encore télécharger : ses demandes s'arrêtent avec la page.
  await page.context().unrouteAll({ behavior: "ignoreErrors" });
});

test("sans le code du dessin, on peut abandonner et l'étape reste là", async ({ page, context }) => {
  await arrive(page);
  await context.setOffline(true);
  await open(page).click();
  await expect(page.getByText("Ce bloc n’a pas pu se charger.")).toBeVisible();
  await expect(page.getByRole("search")).toBeVisible();
  await page.getByRole("button", { name: "Abandonner" }).click();
  await expect(page.getByText("Ce bloc n’a pas pu se charger.")).toHaveCount(0);
});

test("sans WebGL, ni dessin ni reprise ne sont proposés", async ({ page }) => {
  await arrive(page);
  await draw(page);
  await finish(page).click();
  await saved(page);
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : original.call(this, kind as "2d", ...(rest as []));
    } as typeof original;
  });
  await page.reload();
  await expect(drawn(page)).toBeVisible();
  await expect(map(page)).toHaveAttribute("data-status", "no-webgl");
  await expect(elevate(page)).toBeVisible();
  await expect(resume(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await expect(open(page)).toHaveCount(0);
});

test("remplacer une trace : la question dit tout ce qui part, et ce que deviennent les points de décision", async ({ page }) => {
  await arrive(page);
  await page.getByText("Importer un GPX").click();
  await page.getByLabel("Fichier .gpx").setInputFiles("tests/fixtures/montee-fictive.gpx");
  await expect(page.getByText(/Trace de ton fichier/)).toBeVisible();
  await go(page, "Repli");
  await page.getByLabel("Nom du point").fill("Col fictif");
  await page.getByLabel("Au kilomètre").fill("2");
  await page.getByRole("button", { name: "Ajouter ce point" }).click();
  await page.getByLabel("Ajouter un point de décision").selectOption({ label: "Col fictif" });
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
  await page.getByRole("group", { name: "Point de décision : Col fictif" }).getByLabel("Ce que je regarde ici").fill("Le vent");
  await saved(page);
  await go(page, "Lieu et date");
  await ready(page);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  let asked = "";
  page.once("dialog", (dialog) => {
    asked = dialog.message();
    void dialog.accept();
  });
  await draw(page);
  await finish(page).click();
  expect(asked).toBe("Remplacer la trace jointe ? Ce qui s’y rattache sera retiré : points de passage, nuits, heures de départ des jours suivants, point de demi-tour et variante. Tes points de décision resteront, sans leur endroit sur la trace.");
  await expect(drawn(page)).toBeVisible();
  await go(page, "Repli");
  await expect(page.getByTestId("horaire-orphans")).toContainText("Col fictif");
});

test("lieu gardé loin du tracé : dit à l'étape, puis aux conditions, et changer de lieu garde la trace", async ({ page }) => {
  await arrive(page);
  await tapMap(page, 0, 0);
  await page.getByRole("button", { name: "Prendre ce point" }).click();
  const name = (await chosen(page).textContent())!.replace("Ton lieu : ", "");
  await draw(page);
  await finish(page).click();
  const away = page.getByText("La météo du lieu et le bulletin suivent ce lieu, pas ton tracé. Tu peux en changer avec « Changer de lieu ».");
  await expect(away).toBeVisible();
  await saved(page);
  await go(page, "Météo");
  await expect(page.getByText(`La prévision du lieu est demandée pour « ${name} », pas le long de ta trace.`)).toBeVisible();
  await go(page, "Conditions");
  await expect(page.getByText(`La prévision du lieu et le bulletin d’avalanche affiché sont demandés pour « ${name} », pas le long de ta trace.`)).toBeVisible();
  const straight = page.getByText("Ton tracé est fait de lignes droites : pentes, versants, glaciers", { exact: false });
  await expect(straight).toBeVisible();
  await page.getByRole("button", { name: "Lire le terrain de la trace" }).click();
  await expect(page.getByText(/Lu le /)).toBeVisible();
  await expect(straight).toBeVisible();
  await go(page, "Relire");
  await expect(page.getByText("Tracé à la main : lu sous des lignes droites, pas sous un chemin.", { exact: false })).toBeVisible();
  await go(page, "Lieu et date");
  await ready(page);
  await page.getByRole("button", { name: "Changer de lieu" }).click();
  await page.getByRole("button", { name: "Écrins", exact: true }).click();
  await expect(chosen(page)).toContainText("Écrins");
  await expect(drawn(page)).toBeVisible();
  await expect(away).toBeVisible();
});

test.describe("sur téléphone", () => {
  test.use({ viewport: { width: 412, height: 839 }, hasTouch: true });

  test("la carte et les commandes se voient ensemble, les noms sont dessous, agrandie comprise", async ({ page }) => {
    await arrive(page);
    await open(page).tap();
    const bar = page.getByRole("group", { name: "Commandes du tracé" });
    await expect(bar).toBeFocused();
    await expect(bar).toBeInViewport({ ratio: 1 });
    await expect(map(page)).toBeInViewport({ ratio: 0.9 });
    await tapMap(page, -70, -30, true);
    await tapMap(page, 70, -30, true);
    await expect(points(page)).toHaveCount(2);
    await expect(bar.getByRole("status")).toContainText("2 points");
    await expect(bar).toContainText("en lignes droites, pas un chemin");
    await expect(page.getByRole("button", { name: "Terminer le tracé" })).toHaveCount(1);
    await expect(page.getByTestId("draft-distance")).toHaveCount(1);
    for (const button of await bar.getByRole("button").all()) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    const box = (await map(page).boundingBox())!;
    expect((await points(page).first().boundingBox())!.y).toBeGreaterThanOrEqual(box.y + box.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await axe(page);

    await page.getByRole("button", { name: "Agrandir la carte" }).tap();
    await expect(bar).toBeInViewport({ ratio: 1 });
    await bar.getByRole("button", { name: "Ajouter le centre de la carte" }).tap();
    await expect(bar.getByRole("status")).toContainText("3 points");
    await page.getByRole("button", { name: "Réduire la carte" }).tap();
    await bar.getByRole("button", { name: "Annuler le dernier point" }).tap();
    await bar.getByRole("button", { name: "Terminer le tracé" }).tap();
    await expect(drawn(page)).toBeVisible();
    await expect(bar).toHaveCount(0);
  });

  test("un doigt sur le repère du lieu pose un point", async ({ page }) => {
    await tapPlaceMarker(page, true);
  });

  test("agrandie : terminer réduit la carte avant de rendre le focus", async ({ page }) => {
    await arrive(page);
    await open(page).tap();
    await expect(page.getByRole("heading", { name: "Tracé en cours" })).toBeVisible();
    await tapMap(page, -70, -30, true);
    await tapMap(page, 70, -30, true);
    await page.getByRole("button", { name: "Agrandir la carte" }).tap();
    await page.getByRole("group", { name: "Commandes du tracé" }).getByRole("button", { name: "Terminer le tracé" }).tap();
    await expect(map(page)).toHaveAttribute("data-map-size", "normal");
    await expect(page.locator("#prep-chosen-title")).toBeFocused();
  });
});
