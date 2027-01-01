import AxeBuilder from "@axe-core/playwright";
import { chromium, type Locator, type Page } from "@playwright/test";
import { ACTIONS, background, drawCalls, expectStopOn, openHome, pixels, progress, scene, scrollTo, snapType, turn, watchDraws, wheelUntilTravel, withoutWebgl } from "./home-support";
import { expect, openMap, test } from "./support";

const scrollTop = (page: Page) => page.evaluate(() => window.scrollY);
const dot = async (page: Page) => ((await scene(page).getAttribute("data-dot")) ?? "").split(",").map(Number);
/** Le titre est-il dessiné en haut et au bas des lettres du dernier mot ? Ce que la crête découpe ne reçoit plus le pointeur. */
const titleShows = (page: Page) => page.evaluate(() => {
  const title = document.querySelector("h1")!;
  const word = title.querySelector(".kinetic-mot:last-child")!.getBoundingClientRect();
  const em = parseFloat(getComputedStyle(title).fontSize);
  const baseline = word.top + word.height / 2 + 0.363 * em;
  const share = (y: number) => Array.from({ length: 40 }, (_, i) => document.elementFromPoint(word.left + (word.width * (i + 0.5)) / 40, y))
    .filter((found) => found && title.contains(found)).length / 40;
  return { top: share(baseline - 0.5 * em), bottom: share(baseline - 0.04 * em) };
});
const clip = (page: Page) => page.locator("h1").evaluate((el) => getComputedStyle(el).clipPath);
const HIDDEN_CLIP = "polygon(0px 0px, 0px 0px, 0px 0px)";
const force = (page: Page, nth: number) => page.locator("h1 .lettre").nth(nth).evaluate((el) => Number(getComputedStyle(el).getPropertyValue("--f") || 0));

/** Sans 3D animée : le titre est dans le flux, entier. */
async function expectWhole(page: Page) {
  expect(await clip(page)).toBe("none");
  await expect(page.locator(".hero-titre")).toHaveCSS("position", "static");
  await expect.poll(async () => (await titleShows(page)).bottom).toBeGreaterThan(0.3);
  expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.y).toBeLessThan(130);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Mountains make no distinctions.");
}

test.describe("fond noir", () => {
  test.use({ colorScheme: "light" });
  test("l'accueil est noir même en thème clair, sans bouton de thème ; la carte garde le sien", async ({ page }) => {
    await page.goto("/fr");
    expect(await background(page, "body")).toBe("rgb(0, 0, 0)");
    await expect(page.locator(".theme-toggle")).toBeHidden();
    await page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Carte", exact: true }).click();
    await expect(page).toHaveURL(/\/fr\/carte$/);
    await expect(page.locator(".theme-toggle")).toBeVisible();
    expect(await background(page, "body")).not.toBe("rgb(0, 0, 0)");
  });
});

test("le relief 3D s'affiche en plein écran avec sa source, sa mise en garde, l'accroche et l'accès à la carte", async ({ page }) => {
  await openHome(page);
  const canvas = page.locator(".scene-3d canvas");
  await expect(canvas).toBeVisible();
  expect((await canvas.boundingBox())!.height).toBeGreaterThanOrEqual(799);
  const credit = page.locator(".hero-credit");
  await expect(credit).toBeInViewport();
  await expect(credit).toContainText("pas un itinéraire");
  await expect(credit.getByRole("link", { name: /Mapterhorn/ })).toHaveAttribute("href", "https://mapterhorn.com/attribution");
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expect(page.locator(".actions").getByRole("link", { name: "Préparer une sortie" })).toBeInViewport({ ratio: 1 });
});

const action = (page: Page, name: string) => page.locator(".actions").getByRole("link", { name, exact: true });
const inSight = async (page: Page) => {
  const [x, y] = await dot(page);
  return x > 0 && x < 1 && y > 0 && y < 1;
};

test("les catégories se suivent à un demi-écran, à gauche puis à droite : la trace avance jusqu'à chacune, puis finit entière sur la limite", async ({ page }) => {
  await openHome(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Mountains make no distinctions.");
  await expect(page.getByText("La montagne ne fait pas de distinction.", { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(ACTIONS.map(([name]) => name));
  expect(await progress(page)).toBeLessThanOrEqual(0.05);
  let previous = await progress(page);
  for (const [i, [name, href]] of ACTIONS.entries()) {
    const link = action(page, name);
    await expect(link).toHaveAttribute("href", href);
    await page.locator(".actions li").nth(i).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".actions .revele").nth(i)).toHaveCSS("opacity", "1");
    // La première est sur l'écran d'ouverture, avec l'accroche : le point n'est pas encore parti.
    if (i) await expect.poll(() => progress(page), { message: `avancée sur « ${name} »` }).toBeGreaterThan(previous);
    previous = await progress(page);
    const box = (await link.boundingBox())!;
    const { width, height } = page.viewportSize()!;
    // La précédente se voit encore en entier, en haut ; les autres attendent leur tour.
    for (const [nth, [other]] of ACTIONS.entries()) {
      if (nth === i) continue;
      if (nth === i - 1) await expect(action(page, other), `« ${other} » au-dessus de « ${name} »`).toBeInViewport({ ratio: 1 });
      else await expect(action(page, other), `« ${other} » hors de l'écran de « ${name} »`).not.toBeInViewport();
    }
    // La caméra rejoint sa vue en douceur : le point se juge une fois arrêté.
    let last: number[] = [];
    await expect.poll(async () => {
      const [before, now] = [last, await dot(page)];
      last = now;
      return before.length > 0 && now.every((value, axis) => Math.abs(value - before[axis]) < 0.002);
    }, { message: `caméra arrêtée sur « ${name} »`, intervals: [400], timeout: 20_000 }).toBe(true);
    await expect.poll(async () => {
      const [x, y] = await dot(page);
      const covered = x * width > box.x && x * width < box.x + box.width && y * height > box.y && y * height < box.y + box.height;
      return (await inSight(page)) && !covered;
    }, { message: `point visible, à côté de « ${name} »` }).toBe(true);
    const middle = width / 2;
    if (i % 2) expect(box.x + box.width / 2, name).toBeGreaterThan(middle);
    else expect(box.x + box.width / 2, name).toBeLessThan(middle);
  }
  await page.locator(".fin").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await expect.poll(() => progress(page)).toBeGreaterThan(0.99);
  const limit = page.getByText("Une carte ne dit pas si tu peux y aller.");
  await expect(limit.getByRole("link")).toHaveAttribute("href", "/fr/securite");
  await scrollTo(page, "top");
  await expect.poll(() => progress(page)).toBeLessThanOrEqual(0.05);
});

test("la première catégorie, visible dès l'ouverture, ne clignote pas quand le script arrive", async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as unknown as { opacities: Set<string> };
    seen.opacities = new Set();
    const look = () => {
      const first = document.querySelector(".actions .revele");
      if (first) seen.opacities.add(getComputedStyle(first).opacity);
      requestAnimationFrame(look);
    };
    look();
  });
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [...(window as unknown as { opacities: Set<string> }).opacities])).toEqual(["1"]);
});

test("un cran de molette mène à la catégorie suivante, le point rouge avec, et retour", async ({ page }) => {
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  await page.mouse.move(900, 400);
  let previous = await progress(page);
  for (let i = 1; i < ACTIONS.length; i += 1) {
    await page.mouse.wheel(0, 100);
    await expectStopOn(page, i);
    // Le geste est fini : le navigateur reprend l'aimantation, la page ne repart pas seule.
    await expect(scene(page)).not.toHaveAttribute("data-molette");
    expect(await progress(page)).toBeGreaterThan(previous);
    previous = await progress(page);
  }
  await page.mouse.wheel(0, -100);
  await expectStopOn(page, ACTIONS.length - 2);
});

test("au clavier, une flèche mène à la catégorie suivante et la fin de page reste accessible", async ({ page }) => {
  await openHome(page);
  await expect.poll(() => snapType(page)).toBe("y mandatory");
  for (const nth of [1, 2]) {
    await page.keyboard.press("ArrowDown");
    await expectStopOn(page, nth);
  }
  await page.keyboard.press("End");
  await expect(page.locator(".site-footer")).toBeInViewport({ ratio: 0.9 });
});

test("un second cran pendant le trajet compte pour une catégorie de plus", async ({ page }) => {
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  await page.mouse.move(900, 400);
  await wheelUntilTravel(page);
  await page.mouse.wheel(0, 100);
  await expectStopOn(page, 2);
});

test("un cran attend une image affichée : une carte graphique débordée ne l'use pas en relances", async ({ page }) => {
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  // Plus aucune image, et une page qui ne bouge pas : l'état d'une carte graphique occupée ailleurs.
  await page.evaluate(() => {
    const w = window as unknown as { asked: number; free: () => void };
    const { requestAnimationFrame: next, scrollTo: go } = window;
    const held: FrameRequestCallback[] = [];
    w.asked = 0;
    window.requestAnimationFrame = (callback) => held.push(callback);
    window.scrollTo = () => { w.asked += 1; };
    w.free = () => {
      window.requestAnimationFrame = next;
      window.scrollTo = go;
      for (const callback of held) next(callback);
    };
  });
  await page.mouse.move(900, 400);
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => (window as unknown as { asked: number }).asked), "relances sans image").toBeLessThanOrEqual(1);
  await page.evaluate(() => (window as unknown as { free: () => void }).free());
  await expectStopOn(page, 1);
});

test("une touche pendant le trajet de la molette l'emporte", async ({ page }) => {
  await openHome(page);
  await expect.poll(() => snapType(page)).toBe("y mandatory");
  await page.mouse.move(900, 400);
  for (const nth of [1, 2]) {
    await page.mouse.wheel(0, 100);
    await expectStopOn(page, nth);
  }
  await wheelUntilTravel(page);
  await page.keyboard.press("Home");
  await expect(scene(page)).not.toHaveAttribute("data-molette");
  await expect.poll(() => scrollTop(page)).toBe(0);
});

test("la molette dans la fenêtre « Aller à » ne déplace pas l'accueil", async ({ page }) => {
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  await page.getByRole("button", { name: "Aller à" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").fill("a");
  await dialog.getByRole("option").first().hover();
  await page.mouse.wheel(0, 100);
  await page.waitForTimeout(800);
  expect(await scrollTop(page)).toBe(0);
});

test("pied de page plus haut que l'écran : la molette en montre chaque lien", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-anime", "");
  await page.locator(".fin").evaluate((el) => el.scrollIntoView({ block: "end" }));
  await page.mouse.move(300, 200);
  const links = page.locator(".site-footer a");
  const seen = new Set<string>();
  const stops: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    await page.mouse.wheel(0, 100);
    // La page s'est tue : plus aucun défilement depuis 600 ms.
    await page.evaluate(() => new Promise<void>((done) => {
      let quiet = window.setTimeout(done, 600);
      window.addEventListener("scroll", () => {
        window.clearTimeout(quiet);
        quiet = window.setTimeout(done, 600);
      });
    }));
    stops.push(await scrollTop(page));
    for (const text of await links.evaluateAll((all) => all.filter((el) => {
      const { top, bottom } = el.getBoundingClientRect();
      return top >= 0 && bottom <= window.innerHeight;
    }).map((el) => el.textContent!))) seen.add(text);
  }
  expect([...seen].sort(), `arrêts : ${stops.join(", ")}`).toEqual((await links.allTextContents()).sort());
});

for (const [from, link, url] of [
  ["le menu", "Marketplace", /\/fr\/marketplace$/],
  ["la dernière catégorie", "Mes préparations", /\/fr\/sorties$/],
] as const) {
  test(`quitter l'accueil par ${from} ouvre la page par son haut`, async ({ page }) => {
    await openHome(page);
    await expect.poll(() => snapType(page)).toBe("y mandatory");
    await page.getByRole("link", { name: link, exact: true }).first().click();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    expect(await scrollTop(page)).toBe(0);
  });
}

for (const [width, height] of [[375, 553], [360, 560], [640, 400], [1280, 620]]) {
  test(`écran court (${width} × ${height}) : l'invitation ne couvre ni l'accroche ni le premier bouton`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openHome(page);
    const invite = page.getByRole("link", { name: "Défile", exact: true });
    // En paysage, la première catégorie est sous l'écran : elle apparaît, puis se pose.
    if (height > 400) await expect(invite, "invitation visible dès l'ouverture").toBeInViewport({ ratio: 1 });
    const covers = async (other: Locator) => {
      const [box, { x, y, width: w, height: h }] = [(await invite.boundingBox())!, (await other.boundingBox())!];
      return box.x < x + w && x < box.x + box.width && box.y < y + h && y < box.y + box.height;
    };
    // L'accroche se juge à l'ouverture : ensuite elle reste dans le ciel et le contenu défile devant elle.
    for (const other of [page.locator("#accroche"), page.locator(".traduction")]) await expect.poll(() => covers(other)).toBe(false);
    await action(page, ACTIONS[0][0]).scrollIntoViewIfNeeded();
    await expect.poll(() => covers(action(page, ACTIONS[0][0]))).toBe(false);
  });
}

test("sur un écran bas, la catégorie précédente reste entière au-dessus de la suivante", async ({ page }) => {
  for (const [width, height] of [[360, 640], [390, 664], [1280, 585], [1366, 625]]) {
    await page.setViewportSize({ width, height });
    await openHome(page);
    for (let nth = 1; nth < ACTIONS.length; nth++) {
      await page.locator(".actions li").nth(nth).evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      await expectStopOn(page, nth);
      await expect(action(page, ACTIONS[nth - 1][0]), `« ${ACTIONS[nth - 1][0]} » à ${width} × ${height}`).toBeInViewport({ ratio: 1 });
    }
  }
});

for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]]) {
  test(`l'invitation à défiler tient sur le premier écran et mène à la deuxième catégorie (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openHome(page);
    const invite = page.getByRole("link", { name: "Défile", exact: true });
    await expect(invite).toBeInViewport({ ratio: 1 });
    await expect(action(page, ACTIONS[0][0])).toBeInViewport({ ratio: 1 });
    const box = (await invite.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    for (const other of [action(page, ACTIONS[0][0]), page.locator(".hero-credit"), page.locator(".traduction")]) {
      const { x, y, width: w, height: h } = (await other.boundingBox())!;
      expect(box.x < x + w && x < box.x + box.width && box.y < y + h && y < box.y + box.height, "ne recouvre rien").toBe(false);
    }
    await invite.click();
    await expectStopOn(page, 1);
    await expect(invite, "l'invitation a servi").toBeHidden();
    // Le titre prend le focus, pas le lien : la carte ne se précharge pas, et la touche Tab y mène.
    await expect(page.getByRole("heading", { name: ACTIONS[1][0] })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(action(page, ACTIONS[1][0])).toBeFocused();
  });
}

test("plus de gabarit : ni phrase d'appui, ni badge, ni cartes d'étapes, ni quatre lignes, ni bandes", async ({ page }) => {
  await openHome(page);
  for (const selector of [".lead", ".badge-defile", ".etape", ".statut", ".manifeste", ".portes", ".bande", ".clair"]) await expect(page.locator(selector), selector).toHaveCount(0);
  await expect(page.locator("#contenu")).not.toContainText(/Glisse pour tourner|Cherche un sommet|DÉFILE/);
});

async function expectDrawn(page: Page) {
  await openHome(page);
  await page.waitForTimeout(1500);
  const [x, y] = await dot(page);
  const around = await pixels(page, { x: x * 1280 - 14, y: y * 800 - 14, width: 28, height: 28 });
  expect(around.some(([r, g, b]) => r > 200 && r > g + 30 && r > b + 30)).toBe(true);
  // Une bande du relief, à droite du titre : des pentes éclairées et des courbes, ni aplat noir ni voile uni
  // (en plein jour presque tout est éclairé : c'est l'écart entre ombres et sommets qui prouve le relief).
  const slopes = await pixels(page, { x: 760, y: 260, width: 480, height: 260 });
  const lit = slopes.filter(([r, g, b]) => r + g + b > 45).length / slopes.length;
  expect(lit).toBeGreaterThan(0.15);
  const tones = slopes.map(([r, g, b]) => r + g + b).sort((one, other) => one - other);
  const tone = (share: number) => tones[Math.floor(share * (tones.length - 1))];
  expect(tone(0.95) - tone(0.05)).toBeGreaterThan(100);
}

test("le relief et le point rouge sont réellement dessinés", async ({ page }) => {
  await expectDrawn(page);
});

test("sur la puce graphique d'un Mac, le relief se dessine aussi", async ({ baseURL }) => {
  // Le rendu logiciel tolère des calculs qu'une vraie puce refuse (écran entièrement noir).
  test.skip(process.platform !== "darwin", "puce graphique réelle : vérifiée sur Mac");
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try {
    await expectDrawn(await browser.newPage({ baseURL, viewport: { width: 1280, height: 800 }, locale: "fr-FR" }));
  } finally {
    await browser.close();
  }
});

/** Le bas de quelques lettres passe derrière la montagne, le haut reste entier. */
const expectPeeking = (page: Page) => expect.poll(async () => {
  const { top, bottom } = await titleShows(page);
  return top > 0.5 && bottom < top - 0.1 && bottom > 0.1;
}, { message: "un bout de « distinctions. » derrière la crête" }).toBe(true);

for (const [width, height] of [[1280, 800], [768, 1024], [412, 915], [320, 568], [640, 400]]) {
  test(`le titre est dans le ciel, en haut à gauche, puis se couche derrière les montagnes (${width} px)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openHome(page);
    const title = page.getByRole("heading", { level: 1 });
    const [box, logo] = [(await title.boundingBox())!, (await page.locator(".wordmark").boundingBox())!];
    const header = (await page.locator(".site-header").boundingBox())!;
    expect(Math.abs(box.x - logo.x), "aligné sur le logo").toBeLessThanOrEqual(1);
    expect(box.y - header.height, "juste sous l'en-tête").toBeLessThanOrEqual(32);
    await expectPeeking(page);
    for (const button of await page.getByRole("button", { name: /Tourner le relief/ }).all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
      const side = (await button.boundingBox())!;
      for (const letter of await page.locator("h1 .lettre").all()) {
        const { x, y, width: w, height: h } = (await letter.boundingBox())!;
        expect(side.x < x + w && x < side.x + side.width && side.y < y + h && y < side.y + side.height, "aucune lettre sous un bouton").toBe(false);
      }
    }

    await page.locator(".actions li").nth(1).evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expectStopOn(page, 1);
    await expect.poll(() => clip(page)).toBe(HIDDEN_CLIP);
    expect(await titleShows(page)).toEqual({ top: 0, bottom: 0 });
    await expect(title).toHaveAccessibleName("Mountains make no distinctions.");

    await scrollTo(page, "top");
    await expectPeeking(page);
  });
}

test("fenêtre très basse ou très agrandie : le titre et sa traduction défilent avec la page, entiers", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-scene", "ready");
  await expectWhole(page);
  await page.locator(".traduction").scrollIntoViewIfNeeded();
  await expect(page.locator(".traduction")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".traduction")).toHaveCSS("filter", "opacity(1)");
});

test("animations réduites puis rétablies en cours de page : le titre ne revient pas devant les catégories", async ({ page }) => {
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-scene", "ready");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(scene(page)).toHaveAttribute("data-scene", "static");
  await page.locator(".actions li").nth(2).evaluate((el) => el.scrollIntoView({ block: "center" }));
  // Le découpage est lu dans la même image que le retour de la 3D : aucun titre entier, même un instant.
  const first = page.evaluate(() => new Promise<string>((done) => {
    const home = document.querySelector<HTMLElement>(".accueil")!;
    const watch = new MutationObserver(() => {
      if (home.dataset.scene !== "ready") return;
      watch.disconnect();
      done(getComputedStyle(document.querySelector("h1")!).clipPath);
    });
    watch.observe(home, { attributes: true, attributeFilter: ["data-scene"] });
  }));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await first).toBe(HIDDEN_CLIP);
});

test("les lettres du titre répondent à la souris, puis se reposent", async ({ page }) => {
  await openHome(page);
  const letter = page.locator("h1 .lettre").nth(1);
  await expect(page.locator("h1 .kinetic-mot").first()).toBeVisible();
  await page.waitForTimeout(1500);
  const box = (await letter.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await expect.poll(() => force(page, 1)).toBeGreaterThan(0.5);
  expect(await force(page, 25)).toBeLessThan(0.05);
  await page.mouse.move(1200, 780, { steps: 4 });
  await expect.poll(() => force(page, 1)).toBeLessThan(0.05);
});

test("le relief se tourne au clavier et en glissant, sans faire défiler", async ({ page }) => {
  await openHome(page);
  const right = page.getByRole("button", { name: "Tourner le relief vers la droite" });
  const left = page.getByRole("button", { name: "Tourner le relief vers la gauche" });
  await right.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => turn(page)).toBeGreaterThan(0);
  await left.press("Enter");
  await left.press("Enter");
  await expect.poll(() => turn(page)).toBeLessThan(0);

  const before = await turn(page);
  // Sur le relief, à droite du titre et sous les boutons de rotation.
  await page.mouse.move(1150, 250);
  await page.mouse.down();
  await page.mouse.move(850, 260, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => turn(page)).not.toBe(before);
  expect(await scrollTop(page)).toBe(0);
});

test("le rendu s'arrête dans un onglet masqué", async ({ page }) => {
  await watchDraws(page);
  await openHome(page);
  await expect(scene(page)).toHaveAttribute("data-rendering", "active");
  const start = await drawCalls(page);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(start);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(scene(page)).toHaveAttribute("data-rendering", "paused");
  const hidden = await drawCalls(page);
  await page.waitForTimeout(600);
  expect(await drawCalls(page)).toBe(hidden);
});

test("« réduire les animations » : scène fixe, fil complet, aucune lettre animée", async ({ page }) => {
  await watchDraws(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "static", { timeout: 30_000 });
  await expect.poll(() => progress(page)).toBe(1);
  await expect(scene(page)).not.toHaveAttribute("data-anime");
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  await expect.poll(() => drawCalls(page)).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  const drawn = await drawCalls(page);

  const box = (await page.locator("h1 .lettre").nth(1).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
  await page.mouse.wheel(0, 900);
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(600);
  await page.waitForTimeout(600);
  expect(await snapType(page), "défilement libre").toBe("none");
  expect(await force(page, 1)).toBe(0);
  expect(await drawCalls(page)).toBe(drawn);
  await expect(page.locator("h1 .lettre").nth(1)).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expectWhole(page);
  await expect(page.locator(".actions .revele").nth(3)).toHaveCSS("opacity", "1");
});

test("sans WebGL : courbes de niveau, fil fixe et tout le contenu", async ({ page }) => {
  await withoutWebgl(page);
  await page.goto("/fr");
  await expect(scene(page)).toHaveAttribute("data-scene", "fallback");
  await expect(page.locator(".hero-art")).toBeVisible();
  await expect(page.locator(".hero-thread")).toBeVisible();
  await expect(page.locator(".scene-3d canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Tourner le relief/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  await expectWhole(page);
  await expect(page.locator(".actions").getByRole("link", { name: "Préparer une sortie" })).toBeInViewport({ ratio: 1 });
  for (const [name] of ACTIONS) await expect(action(page, name)).toBeVisible();
});

test("si le contexte graphique est perdu, les courbes de niveau reviennent", async ({ page }) => {
  await openHome(page);
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".scene-3d canvas")!;
    canvas.getContext("webgl2")!.getExtension("WEBGL_lose_context")!.loseContext();
  });
  await expect(scene(page)).toHaveAttribute("data-scene", "fallback");
  await expect(page.locator(".hero-art")).toBeVisible();
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("accroche, fonctions, limite et fil fixe, tout visible", async ({ page }) => {
    await page.goto("/fr");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const [name] of ACTIONS) await expect(action(page, name)).toBeVisible();
    await expect(page.getByText("Une carte ne dit pas si tu peux y aller.")).toBeVisible();
    await expect(page.locator(".hero-thread")).toBeVisible();
    await expect(page.locator(".hero-credit")).toContainText("pas un itinéraire");
    expect(await background(page, "body")).toBe("rgb(0, 0, 0)");
  });
});

test("Three.js n'est téléchargé que sur l'accueil", async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") scripts.push(response.text().catch(() => ""));
  });
  const hasThree = async () => (await Promise.all(scripts)).some((body) => body.includes("__THREE_DEVTOOLS__"));
  await openMap(page);
  expect(await hasThree()).toBe(false);
  await openHome(page);
  expect(await hasThree()).toBe(true);
});

test("revenir sur l'accueil après la carte relance la scène", async ({ page }) => {
  await openHome(page);
  await page.getByRole("link", { name: "Explorer la carte" }).click();
  await expect(page).toHaveURL(/\/fr\/carte$/);
  expect(await snapType(page), "l'arrêt par catégorie reste sur l'accueil").toBe("none");
  await page.getByRole("link", { name: "AlpiSafe" }).click();
  await expect(scene(page)).toHaveAttribute("data-scene", "ready", { timeout: 30_000 });
  await expect(page.locator(".scene-3d canvas")).toHaveCount(1);
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité du relief (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("en haut et en bas de page", async ({ page }) => {
      await openHome(page);
      for (const where of ["top", "bottom"] as const) {
        await scrollTo(page, where);
        await page.waitForTimeout(1800);
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      }
    });
  });
}

for (const [width, height] of [[1920, 1080], [1280, 800], [768, 1024], [412, 915]]) {
  test(`catégories et boutons de rotation au bord, alignés sur l'en-tête (${width} × ${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openHome(page);
    await expect(scene(page)).toHaveAttribute("data-scene", "ready");
    const edges = await page.evaluate(() => {
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
      const header = document.querySelector(".site-header")!;
      const style = getComputedStyle(header);
      return {
        left: parseFloat(style.paddingLeft),
        right: header.clientWidth - parseFloat(style.paddingRight),
        odd: box(".actions li:nth-child(1) .button").left,
        even: box(".actions li:nth-child(2) .button").right,
        turn: box(".tourner").right,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(Math.abs(edges.odd - edges.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(edges.even - edges.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(edges.turn - edges.right)).toBeLessThanOrEqual(1);
    expect(edges.overflow).toBe(0);
  });
}
