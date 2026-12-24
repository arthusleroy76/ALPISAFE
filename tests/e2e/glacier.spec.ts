import type { Page } from "@playwright/test";
import { openHome } from "./home-support";
import { chooseSource, expect, goToStep, importTrack, openLayers, openMap, openViewMenu, PALETTE, rgb, test } from "./support";

/** Refonte « Glacier », lot 1 : couleurs, police, formes, en-tête, pied de page et pages de texte. */
const TEXT_PAGES = ["/fr/sources", "/fr/securite", "/fr/marketplace"];

const fontsUsed = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((nodes) => [...new Set(nodes.flatMap((n) => [n, ...n.querySelectorAll("*")]).map((n) => getComputedStyle(n).fontFamily))]);

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`pages de texte, thème ${colorScheme === "light" ? "clair" : "sombre"}`, () => {
    test.use({ colorScheme });
    test("le fond suit le thème, un titre géant, la nappe une seule fois sous lui, un sommaire qui mène aux sections", async ({ page }) => {
      for (const path of TEXT_PAGES) {
        await page.goto(path);
        expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), path).toBe(rgb(PALETTE[colorScheme].bg));
        const title = page.locator("h1");
        expect(await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)), path).toBeGreaterThanOrEqual(64);
        const nappe = page.locator(".nappe");
        await expect(nappe, path).toHaveCount(1);
        await expect(nappe).toHaveAttribute("aria-hidden", "true");
        expect((await nappe.boundingBox())!.y, `${path} : la nappe est sous le titre, jamais derrière`).toBeGreaterThanOrEqual((await title.boundingBox())!.y + (await title.boundingBox())!.height);
        const summary = page.getByRole("navigation", { name: "Sommaire" });
        const links = summary.getByRole("link");
        expect(await links.count(), path).toBeGreaterThanOrEqual(2);
        for (const link of await links.all()) {
          const href = (await link.getAttribute("href"))!;
          expect(href, path).toMatch(/^#[a-z-]+$/);
          await expect(page.locator(href), `${path} ${href}`).toHaveCount(1);
          expect((await link.boundingBox())!.height, `${path} ${href}`).toBeGreaterThanOrEqual(44);
        }
        expect(await summary.evaluate((el) => getComputedStyle(el).position), path).toBe("sticky");
        await expect(page.locator(".page .button-primary")).toHaveCount(0);
        for (const font of await fontsUsed(page, ".site-header, .page, .site-footer")) expect(font, path).toMatch(/^"Inter Variable"/);
      }
    });
  });
}

test("la page introuvable a la même grammaire : titre géant et nappe sous lui", async ({ page }) => {
  await page.goto("/fr/page-inexistante");
  await expect(page.locator("h1")).toHaveText("Cette page n’est pas sur la carte.");
  await expect(page.locator(".nappe")).toHaveCount(1);
  await expect(page.getByRole("link", { name: "carte des Alpes" })).toBeVisible();
});

test("en-tête : transparent, 66 px, logo en minuscules à gauche, menu en petites capitales à droite", async ({ page }) => {
  await page.goto("/fr/sources");
  const header = await page.locator(".site-header").evaluate((el) => {
    const css = getComputedStyle(el);
    return { height: el.getBoundingClientRect().height, background: css.backgroundColor, border: css.borderBottomWidth, shadow: css.boxShadow };
  });
  expect(header).toEqual({ height: 66, background: "rgba(0, 0, 0, 0)", border: "0px", shadow: "none" });
  const logo = page.locator(".wordmark");
  expect(await logo.evaluate((el) => getComputedStyle(el).textTransform)).toBe("lowercase");
  expect((await logo.boundingBox())!.x).toBeLessThan(80);
  for (const link of await page.locator(".site-header nav a").all()) {
    const style = await link.evaluate((el) => ({ transform: getComputedStyle(el).textTransform, size: parseFloat(getComputedStyle(el).fontSize) }));
    expect(style.transform).toBe("uppercase");
    expect(style.size).toBeLessThanOrEqual(12);
    expect((await link.boundingBox())!.x, "le menu est à droite").toBeGreaterThan(640 - 200);
  }
});

test("pied de page en petits blocs gris : les pages, les sources des données, la mise en garde", async ({ page }) => {
  await page.goto("/fr/securite");
  const footer = page.locator(".site-footer");
  for (const name of ["Carte", "Préparer une sortie", "Marketplace", "Sources et données", "Sécurité et limites"]) {
    const link = footer.getByRole("link", { name, exact: true });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  }
  await expect(footer).toContainText("OpenStreetMap");
  await expect(footer).toContainText("ne remplace ni l’expérience");
  const blocks = await footer.locator(":scope > div > *").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
  expect(blocks.length, "plusieurs blocs côte à côte sur ordinateur").toBeGreaterThanOrEqual(3);
  expect(new Set(blocks.map(Math.round)).size, "les blocs sont alignés sur une ligne").toBe(1);
});

for (const colorScheme of ["light", "dark"] as const) {
  const { cta, ctaInk, ctaLine } = PALETTE[colorScheme];
  test(`le bouton principal est plein, à l'encre, et le focus clavier se voit (thème ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/fr/carte/outils");
    const primary = page.locator(".panel .button-primary:visible").first();
    await expect.poll(() => primary.evaluate((el) => { const css = getComputedStyle(el); return [css.backgroundColor, css.color, css.borderTopColor]; }))
      .toEqual([cta, ctaInk, ctaLine].map(rgb));
    await page.keyboard.press("Tab");
    expect(await page.locator(":focus-visible").evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThanOrEqual(2);
  });
}

test("formes : boutons et bouton de thème en pilule, sans ombre portée", async ({ page }) => {
  await page.goto("/fr/carte/outils");
  for (const selector of [".button >> nth=0", ".theme-toggle"]) {
    const shape = await page.locator(selector).evaluate((el) => ({ radius: getComputedStyle(el).borderTopLeftRadius, shadow: getComputedStyle(el).boxShadow }));
    expect(shape, selector).toEqual({ radius: "75px", shadow: "none" });
  }
});

test("la nappe dérive doucement, et s'arrête avec « réduire les animations »", async ({ page }) => {
  await page.goto("/fr/securite");
  expect(await page.locator(".nappe i").first().evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.locator(".nappe i").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});

/** Lot 2 : l'accueil. La scène 3D et sa météo ne changent pas ; tout ce qui est posé dessus, si. */
test.describe("accueil Glacier", () => {
  const LINES = ["Explorer les Alpes", "Préparer une sortie", "Météo et avalanche", "Matériel"];

  test("titre géant en poids léger ; ses lettres prennent du poids sous la souris, sans rougeoyer", async ({ page }) => {
    await openHome(page);
    const title = page.locator("h1");
    const style = await title.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), weight: getComputedStyle(el).fontWeight, shadow: getComputedStyle(el).textShadow }));
    expect(style.size).toBeGreaterThanOrEqual(94);
    expect(style.weight).toBe("400");
    expect(style.shadow, "ombre légère teintée glacier").toContain("rgba(72, 96, 178");
    const letter = page.locator("h1 .lettre").nth(2);
    const box = (await letter.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
    await expect.poll(() => letter.evaluate((el) => Number(/"wght" ([\d.]+)/.exec(getComputedStyle(el).fontVariationSettings)?.[1] ?? 400))).toBeGreaterThan(450);
    expect(await letter.evaluate((el) => getComputedStyle(el).color)).toBe(await title.evaluate((el) => getComputedStyle(el).color));
  });

  test("le premier écran : l'accroche, l'accès à la carte et le badge « défile », qui s'arrête avec « réduire les animations »", async ({ page }) => {
    await openHome(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
    await expect(page.getByRole("link", { name: "Ouvrir la carte" })).toBeInViewport();
    const badge = page.locator(".badge-defile");
    await expect(badge).toHaveAttribute("aria-hidden", "true");
    await expect(badge).toBeInViewport();
    expect(await badge.evaluate((el) => getComputedStyle(el).animationName)).not.toBe("none");
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await badge.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  });

  test("les étapes du fil sont posées sur la scène, sans cartes de verre", async ({ page }) => {
    await page.goto("/fr");
    for (const card of await page.locator(".etape .carte").all()) {
      const look = await card.evaluate((el) => {
        const css = getComputedStyle(el);
        return { background: css.backgroundColor, blur: css.backdropFilter, radius: css.borderTopLeftRadius, shadow: css.boxShadow };
      });
      expect(look).toEqual({ background: "rgba(0, 0, 0, 0)", blur: "none", radius: "0px", shadow: "none" });
    }
  });

  test("la dernière vue porte le manifeste, en poids léger", async ({ page }) => {
    await page.goto("/fr");
    const manifesto = page.getByRole("heading", { name: /Tout ce qu’on regarde avant de partir/ });
    expect(await manifesto.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("300");
    expect(await manifesto.evaluate((el) => el.closest("[data-etage]") === [...document.querySelectorAll("[data-etage]")].at(-1))).toBe(true);
  });

  test("quatre lignes numérotées sur fond blanc, qui se remplissent de la nappe au survol", async ({ page }) => {
    await page.goto("/fr");
    const doors = page.getByRole("region", { name: "Par où commencer" });
    expect(await doors.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
    const rows = doors.getByRole("listitem");
    await expect(rows).toHaveCount(4);
    for (const [i, name] of LINES.entries()) {
      await expect(rows.nth(i)).toContainText(`0${i + 1}`);
      await expect(rows.nth(i).getByRole("heading", { name })).toBeVisible();
    }
    await expect(rows.nth(0).getByRole("link")).toHaveAttribute("href", "/fr/carte");
    await expect(rows.nth(1).getByRole("link")).toHaveAttribute("href", "/fr/preparer");
    await expect(rows.nth(2).getByRole("link")).toHaveAttribute("href", "/fr/meteo");
    await expect(rows.nth(3)).toContainText("Pas encore ouvert");
    await expect(rows.nth(3).getByRole("link")).toHaveCount(0);
    const fill = (i: number) => rows.nth(i).locator(".porte").evaluate((el) => getComputedStyle(el, "::before").clipPath);
    expect(await fill(0)).not.toBe("inset(0px)");
    await rows.nth(0).hover();
    await expect.poll(() => fill(0)).toBe("inset(0px)");
  });

  test("une bande noire dit la limite en grand et mène à la page Sécurité", async ({ page }) => {
    await page.goto("/fr");
    const band = page.locator(".bande");
    expect(await band.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(0, 0, 0)");
    await expect(band.getByRole("heading", { name: "Une carte ne dit pas si tu peux y aller." })).toBeVisible();
    await expect(band.getByRole("link", { name: "Lire la page Sécurité" })).toHaveAttribute("href", "/fr/securite");
  });
});

/** Lot 3 : la carte et la préparation. Panneau blanc à angles vifs, étapes en gros chiffres, chiffres légers et statuts en pilule. */
test.describe("carte Glacier", () => {
  const style = (page: Page, selector: string, pseudo?: string) =>
    page.locator(selector).first().evaluate((el, p) => {
      const css = getComputedStyle(el, p);
      return { bg: css.backgroundColor, color: css.color, top: css.borderTopWidth, right: css.borderRightWidth, bottom: css.borderBottomWidth, left: css.borderLeftWidth, borderColor: css.borderRightColor, bottomColor: css.borderBottomColor, radius: css.borderTopLeftRadius, shadow: css.boxShadow, size: parseFloat(css.fontSize), weight: css.fontWeight, transform: css.textTransform, content: css.content, family: css.fontFamily };
    }, pseudo);
  const openOuting = async (page: Page) => {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
  };

  for (const colorScheme of ["light", "dark"] as const) {
    const { bg, accent, accentInk } = PALETTE[colorScheme];
    const [surface, ink, openText] = [bg, accent, accentInk].map(rgb);
    test.describe(`thème ${colorScheme === "light" ? "clair" : "sombre"}`, () => {
      test.use({ colorScheme });
      test("en-tête et panneau pleins, à angles vifs, la carte à côté derrière un trait fin ; plus de voile", async ({ page }) => {
        await openMap(page);
        const header = await style(page, ".site-header");
        expect([header.bg, header.bottom, header.bottomColor]).toEqual([surface, "1px", ink]);
        // Panneau à gauche, carte à droite : un trait fin à l'encre entre les deux, angles vifs, sans ombre.
        const panel = await style(page, ".panel");
        expect([panel.bg, panel.right, panel.radius, panel.shadow]).toEqual([surface, "1px", "0px", "none"]);
        expect((await style(page, ".map-area")).radius).toBe("0px");
        expect((await style(page, ".explorer", "::before")).content, "plus de voile flou entre le panneau et la carte").toBe("none");
        expect((await style(page, ".site-header", "::before")).content).toBe("none");
        // L'onglet ouvert en gris plein, les autres sans fond.
        const open = await style(page, '.tabs [aria-selected="true"]');
        expect([open.bg, open.color]).toEqual([ink, openText]);
        expect((await style(page, '.tabs [aria-selected="false"]')).bg).toBe("rgba(0, 0, 0, 0)");
        for (const font of await fontsUsed(page, ".panel")) expect(font).toMatch(/^"Inter Variable"/);
      });

      test("les étapes de la préparation en gros chiffres 01 à 05, l'étape ouverte en gris plein", async ({ page }) => {
        await openOuting(page);
        const bar = page.getByRole("navigation", { name: "Étapes de la préparation" });
        await expect(bar.getByRole("button")).toHaveText([/^01Objectif/, /^02Conditions/, /^03Itinéraire/, /^04Équipe/, /^05Fiche/]);
        const current = await style(page, '.step[aria-current="step"]');
        expect([current.bg, current.color, current.radius]).toEqual([ink, openText, "0px"]);
        expect((await style(page, ".step:not([aria-current])")).bg).toBe("rgba(0, 0, 0, 0)");
        const number = await style(page, ".step-num");
        expect(number.size).toBeGreaterThanOrEqual(20);
        expect(number.weight).toBe("300");
        expect(number.radius, "un chiffre, plus une pastille ronde").toBe("0px");
        const label = await style(page, ".step-label");
        expect(label.size).toBeLessThanOrEqual(12);
        expect(label.transform).toBe("uppercase");
        for (const box of await bar.getByRole("button").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().height))) expect(box).toBeGreaterThanOrEqual(44);
      });
    });
  }

  test("la trace : grands chiffres légers, chacun avec son statut en pilule", async ({ page }) => {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    for (const id of ["stat-distance", "stat-ascent", "stat-descent"]) {
      const figure = await style(page, `[data-testid="${id}"]`);
      expect(figure.size, id).toBeGreaterThanOrEqual(30);
      expect(figure.weight, id).toBe("300");
    }
    const pills = page.locator(".stats .pill");
    await expect(pills.first()).toHaveText("calculée");
    expect((await style(page, ".stats .pill")).radius).toBe("75px");
    const block = await style(page, ".stats");
    expect([block.radius, block.top, block.bottom]).toEqual(["0px", "1px", "1px"]);
  });

  test("l'horaire : la durée en très grand, poids léger, avec « estimé » en pilule", async ({ page }) => {
    await openOuting(page);
    await goToStep(page, "Itinéraire");
    const duration = await style(page, '[data-testid="schedule-duration"]');
    expect(duration.size).toBeGreaterThanOrEqual(56);
    expect(duration.weight).toBe("300");
    const label = page.locator(".figure-label").filter({ hasText: "Durée de la sortie" });
    await expect(label.locator(".pill")).toHaveText("estimé");
    expect((await style(page, ".figure-label .pill")).radius).toBe("75px");
  });

  test("blocs du panneau : un trait fin au-dessus, une étiquette en capitales, ni cadre ni coin", async ({ page }) => {
    await openOuting(page);
    await goToStep(page, "Équipe");
    const blocks = await page.locator(".outing > section, .step-columns > .stack > section").evaluateAll((nodes) => nodes.map((el) => {
      const css = getComputedStyle(el);
      return { top: css.borderTopWidth, left: css.borderLeftWidth, radius: css.borderTopLeftRadius, bg: css.backgroundColor, label: getComputedStyle(el.querySelector("h2")!).textTransform };
    }));
    expect(blocks.length).toBeGreaterThanOrEqual(3);
    for (const block of blocks) expect(block).toEqual({ top: "1px", left: "0px", radius: "0px", bg: "rgba(0, 0, 0, 0)", label: "uppercase" });
  });

  test("commandes posées sur la carte : rondes ou en pilule, trait fin, sans ombre portée", async ({ page }) => {
    await openMap(page);
    await openViewMenu(page);
    for (const selector of [".overlay-camera button", ".overlay-panel-toggle", ".map-menu-button", ".map-menu .segmented", ".map-menu .segmented span", '[data-testid="active-basemap"]']) {
      const css = await style(page, selector);
      expect(css.radius, selector).toBe("75px");
      expect(css.shadow, selector).toBe("none");
    }
    const zoom = await style(page, ".overlay-camera button");
    expect([zoom.right, zoom.borderColor]).toEqual(["1px", rgb(PALETTE.light.accent)]);
  });
});

/** Lot 4 : Météo, Explorer et panneaux dans la même grammaire. Listes numérotées pleine largeur, traits fins, tableaux sans fond. */
test.describe("panneaux Glacier", () => {
  const box = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((nodes) => nodes.map((el) => {
      const css = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), width: Math.round(r.width), radius: css.borderTopLeftRadius, left: css.borderLeftWidth, bottom: css.borderBottomWidth, bg: css.backgroundColor };
    }));

  test("Explorer : les massifs en liste numérotée pleine largeur, plus en grille de cartes", async ({ page }) => {
    await page.goto("/fr/carte/outils?onglet=explorer&section=massifs");
    // L'onglet s'affiche après le chargement de la page : on attend la liste avant de la mesurer.
    await expect(page.getByRole("button", { name: /^Écrins/ })).toBeVisible();
    const rows = await box(page, ".massifs button");
    expect(rows.length).toBeGreaterThanOrEqual(10);
    expect(new Set(rows.map((r) => r.x)).size, "une seule colonne").toBe(1);
    for (const row of rows) expect([row.radius, row.left, row.bottom, row.bg]).toEqual(["0px", "0px", "1px", "rgba(0, 0, 0, 0)"]);
    const width = (await page.locator(".massifs").boundingBox())!.width;
    expect(rows[0].width).toBeGreaterThanOrEqual(width - 1);
    await expect(page.locator(".massifs .num").first()).toHaveText("01");
    await expect(page.locator(".massifs .num").first()).toHaveAttribute("aria-hidden", "true");
    // Le nom reste le nom accessible du bouton.
    await expect(page.getByRole("button", { name: /^Écrins/ })).toHaveCount(1);
  });

  test("Explorer : les lieux trouvés en lignes à trait fin, sans cadre", async ({ page }) => {
    await page.goto("/fr/carte/outils?onglet=explorer");
    await expect(page.getByRole("searchbox", { name: /Nom d’un sommet/ })).toBeVisible();
    await page.getByRole("searchbox", { name: /Nom d’un sommet/ }).fill("col fictif");
    await page.getByRole("searchbox", { name: /Nom d’un sommet/ }).press("Enter");
    await expect(page.getByRole("button", { name: /Col Fictif/ })).toBeVisible();
    for (const row of await box(page, ".places button")) expect([row.radius, row.left, row.bottom]).toEqual(["0px", "0px", "1px"]);
  });

  test("Météo : tableau sans fond, en-têtes en petites capitales sur un trait à l'encre", async ({ page }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Conditions" }).click();
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await page.getByRole("button", { name: "Demander la prévision" }).click();
    await page.locator("summary", { hasText: "Voir le détail heure par heure" }).click();
    const table = page.getByRole("table", { name: /Prévision heure par heure/ });
    await expect(table).toBeVisible();
    const head = await table.locator("thead th").first().evaluate((el) => {
      const css = getComputedStyle(el);
      return { transform: css.textTransform, size: parseFloat(css.fontSize), bottom: css.borderBottomWidth, color: css.borderBottomColor };
    });
    expect(head.transform).toBe("uppercase");
    expect(head.size).toBeLessThanOrEqual(12);
    expect([head.bottom, head.color]).toEqual(["1px", rgb(PALETTE.light.accent)]);
    for (const bg of await table.locator("tr, td, th").evaluateAll((nodes) => [...new Set(nodes.map((n) => getComputedStyle(n).backgroundColor))])) expect(bg).toBe("rgba(0, 0, 0, 0)");
  });

  test("bulletin d'avalanche : le degré en grand et léger", async ({ page }) => {
    await openMap(page);
    await page.getByRole("tab", { name: "Conditions" }).click();
    await page.getByRole("button", { name: "Prendre le centre de la carte" }).click();
    await chooseSource(page, "slf");
    await page.getByRole("button", { name: "Voir le bulletin pour ce point" }).click();
    const degree = page.locator(".danger-level strong").first();
    await expect(degree).toContainText("Degré 3−");
    const css = await degree.evaluate((el) => ({ size: parseFloat(getComputedStyle(el).fontSize), weight: getComputedStyle(el).fontWeight }));
    expect(css.size).toBeGreaterThanOrEqual(29);
    expect(css.weight).toBe("300");
  });

  test("Équipe : chaque personne sur une ligne à trait fin, ses choix en pilule, le choix fait en gris plein", async ({ page }) => {
    await openMap(page);
    await importTrack(page, "montee-fictive.gpx");
    await page.getByRole("tab", { name: "Organisation" }).click();
    await goToStep(page, "Équipe");
    await page.getByLabel("Ajouter une personne").fill("Sam Fictif");
    await page.getByLabel("Ajouter une personne").press("Enter");
    const [person] = await box(page, ".party li");
    expect([person.radius, person.left, person.bg]).toEqual(["0px", "0px", "rgba(0, 0, 0, 0)"]);
    const group = page.getByRole("group", { name: "Contrôle du DVA effectué : Sam Fictif" });
    await group.getByLabel("Déclaré").check();
    // La couleur se pose par une transition : on lit l'état final.
    await expect.poll(() => group.locator("label[data-on='true']").evaluate((el) => ({ radius: getComputedStyle(el).borderTopLeftRadius, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color })))
      .toEqual({ radius: "75px", bg: rgb(PALETTE.light.accent), color: rgb(PALETTE.light.accentInk) });
  });
});

/** Lot 5 : le mouvement fin. Une seule courbe, des cases en pilule qui s'étirent, des pilules dont l'interlettrage s'ouvre ; tout s'arrête avec « réduire les animations ». */
test.describe("mouvement Glacier", () => {
  const GLACIER_EASE = "cubic-bezier(0.19, 1, 0.22, 1)";
  const box = (page: Page) =>
    page.getByRole("group", { name: "Couches de Topo Alpes" }).getByRole("checkbox").first();
  const openTopo = async (page: Page) => {
    await openMap(page);
    await openLayers(page, "Détails du fond Topo Alpes");
  };
  const shape = (page: Page) =>
    box(page).evaluate((el) => {
      const css = getComputedStyle(el);
      return { appearance: css.appearance, radius: css.borderTopLeftRadius, width: el.getBoundingClientRect().width, bg: css.backgroundColor, ease: css.transitionTimingFunction, duration: css.transitionDuration };
    });

  test("les cases à cocher sont des pilules qui s'étirent et se remplissent de gris quand on les coche", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openTopo(page);
    const before = await shape(page);
    expect(before.appearance).toBe("none");
    expect(before.radius).toBe("75px");
    const wasChecked = await box(page).isChecked();
    await box(page).click();
    await expect(box(page)).toBeChecked({ checked: !wasChecked });
    await expect.poll(async () => (await shape(page)).width).not.toBe(before.width);
    const after = await shape(page);
    const [off, on] = wasChecked ? [after, before] : [before, after];
    expect(on.width).toBeGreaterThan(off.width * 1.5);
    expect(on.bg).toBe(rgb(PALETTE.light.accent));
    expect(off.bg).not.toBe(rgb(PALETTE.light.accent));
  });

  test("l'étirement des cases suit la courbe Glacier, et s'arrête avec « réduire les animations »", async ({ page }) => {
    await openTopo(page);
    const moving = await shape(page);
    expect(moving.ease).toContain(GLACIER_EASE);
    expect(parseFloat(moving.duration)).toBeGreaterThanOrEqual(0.8);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(parseFloat((await shape(page)).duration)).toBeLessThan(0.01);
  });

  test("les pilules ouvrent leur interlettrage au survol, sur la courbe Glacier, sans saut ni rebond", async ({ page }) => {
    await page.goto("/fr/carte/outils");
    const button = page.locator(".button:visible").first();
    const css = () => button.evaluate((el) => { const s = getComputedStyle(el); return { spacing: parseFloat(s.letterSpacing) || 0, ease: s.transitionTimingFunction, translate: s.translate, scale: s.scale }; });
    const rest = await css();
    expect(rest.ease).toContain(GLACIER_EASE);
    await button.hover();
    await expect.poll(async () => (await css()).spacing).toBeGreaterThan(rest.spacing);
    const hovered = await css();
    expect([hovered.translate, hovered.scale]).toEqual(["none", "none"]);
  });

  test("plus de ressort ni de rebond : aucune courbe des feuilles de style ne déborde de sa cible", async ({ page }) => {
    await page.goto("/fr/carte/outils");
    const curves = await page.evaluate(() => {
      const texts: string[] = [];
      const walk = (rules: CSSRuleList) => { for (const rule of [...rules]) { if ("cssRules" in rule && (rule as CSSGroupingRule).cssRules) walk((rule as CSSGroupingRule).cssRules); texts.push(rule.cssText); } };
      for (const sheet of [...document.styleSheets]) { try { walk(sheet.cssRules); } catch { /* feuille d'une autre origine */ } }
      return [...new Set(texts.join(" ").match(/cubic-bezier\([^)]*\)/g) ?? [])];
    });
    const overshoot = curves.filter((c) => c.slice(13, -1).split(",").map(Number).some((v, i) => i % 2 === 1 && (v > 1 || v < 0)));
    expect(overshoot).toEqual([]);
  });
});

test("en contraste forcé, le choix coché d'un sélecteur se distingue des autres", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openMap(page);
  await openViewMenu(page);
  const group = page.locator(".map-menu .segmented").first();
  const background = (el: Element) => getComputedStyle(el).backgroundColor;
  expect(await group.locator("input:checked + span").evaluate(background)).not.toBe(await group.evaluate(background));
});
