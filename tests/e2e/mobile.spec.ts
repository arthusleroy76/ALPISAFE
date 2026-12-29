import type { Page } from "@playwright/test";
import { center, choose, chooseSource, closeViewMenu, expect, explorer, fixture, goToStep, importTrack, isUncovered, openFold, openLayers, openExplorer, openMap, openSearch, PALETTE, pointAtVisibleCenter, rgb, searchZone, shift, test, visibleCenter } from "./support";

/** Paires d'éléments dont les cadres se chevauchent de plus d'un pixel. */
const overlaps = (page: Page, selectors: string[]) =>
  page.evaluate((list) => {
    const boxes = list.map((selector) => {
      const { left, top, right, bottom } = document.querySelector(selector)!.getBoundingClientRect();
      return { selector, left, top, right, bottom };
    });
    return boxes.flatMap((a, i) =>
      boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => `${a.selector} × ${b.selector}`),
    );
  }, selectors);

test("sur téléphone, le panneau inférieur change de hauteur en laissant la carte visible", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
  // La carte fait toute la page ; la partie dégagée va de l'en-tête au haut du panneau.
  expect(await page.locator(".map-area").boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  const mapHeight = async () =>
    (await page.locator(".panel").boundingBox())!.y - (await page.locator(".site-header").boundingBox())!.height;
  const half = await mapHeight();
  expect(half).toBeGreaterThan(180);

  await page.getByRole("button", { name: "Réduire le panneau" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
  expect(await mapHeight()).toBeGreaterThan(half);
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await expect(page.getByTestId("stat-distance")).toBeVisible();
});

test("au doigt : bascule 3D, point du profil et cibles assez grandes", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  // Le menu « Vue » n'existe qu'une fois la trace affichée, panneau à mi-hauteur : `choose` regarde tout de suite s'il est là.
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
  await choose(page, "Vue en deux ou trois dimensions", "3D");
  await expect(explorer(page)).toHaveAttribute("data-mode", "3d");
  const slider = page.getByRole("slider");
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width - 14, box.y + box.height / 2);
  await expect(page.getByTestId("profile-readout")).toContainText("altitude");

  for (const button of await page.locator(".overlay-camera button, .sheet-handle button, .tabs button, .theme-toggle").all()) {
    const size = (await button.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("sur téléphone, la trace est cadrée au-dessus du panneau et les sources restent lisibles", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  await pointAtVisibleCenter(page, true);
  await expect(page.getByTestId("profile-readout")).toContainText(/altitude 1\s100\sm/);
  // Panneau ouvert, le repère de centre n'est plus sur la carte (il est dans le menu « Vue »).
  for (const selector of [".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", '[aria-label="Zoomer"]']) {
    expect(await isUncovered(page.locator(selector)), selector).toBe(true);
  }
});

for (const width of [375, 320]) {
  test(`à ${width} px, « Rechercher dans cette zone » ne recouvre pas les crédits de la carte`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await openMap(page);
    const see = page.getByRole("button", { name: "Voir la carte" });
    if (await see.isVisible()) await see.click();
    await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    const zone = page.getByRole("button", { name: "Rechercher dans cette zone" });
    await expect(zone).toBeVisible();
    expect(await overlaps(page, [".maplibregl-ctrl-attrib", ".overlay-zone button", ".maplibregl-ctrl-scale", '[data-testid="map-center"]', '[aria-label="Dézoomer"]'])).toEqual([]);
    // Un lien peut tenir sur deux lignes : on touche le milieu de chacun de ses morceaux.
    const covered = await page.locator(".maplibregl-ctrl-attrib a").evaluateAll((links) => links.flatMap((link) => [...link.getClientRects()].filter((r) => {
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !(hit && link.contains(hit));
    }).map(() => `${link.textContent} sous ${document.elementFromPoint(link.getClientRects()[0].x + 1, link.getClientRects()[0].y + 1)?.className}`)));
    expect(covered).toEqual([]);
  });
}

test("sur un petit téléphone, sources, échelle et repère de centre ne se chevauchent pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  expect(await overlaps(page, [".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", ".sheet-handle"])).toEqual([]);
  // La légende de raideur du chemin ne fait pas déborder le panneau à 375 px.
  await openFold(page, "Raideur et altitudes");
  await expect(page.getByTestId("gradient-legend")).toBeVisible();
  expect(await page.getByTestId("gradient-legend").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.locator(".panel-content").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
});

test("sur téléphone, parcourir l'onglet Sortie ne décale jamais la page", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).tap();
  await goToStep(page, "Itinéraire");
  await page.getByLabel("Comparer avec une variante").setInputFiles(fixture("ligne-fictive.gpx"));
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toBeVisible();
  // La comparaison tient dans la largeur du panneau.
  expect(await page.locator(".panel-content").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await goToStep(page, "Fiche");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
});

test("sur un petit téléphone, panneau en grand : les sources de la carte restent dégagées", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  // Le premier écran ouvre déjà le panneau en grand : la recherche d'abord.
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  const boxes = await page.evaluate(() =>
    [".maplibregl-ctrl-attrib", ".overlay-top", ".site-header"].map((selector) => document.querySelector(selector)!.getBoundingClientRect().toJSON()),
  );
  const [attrib, controls, header] = boxes;
  expect(attrib.top).toBeGreaterThanOrEqual(header.bottom - 1);
  expect(controls.height === 0 || controls.bottom <= attrib.top + 1).toBe(true);
  expect(await isUncovered(page.locator(".maplibregl-ctrl-attrib"))).toBe(true);
});

test("sur téléphone, un lieu trouvé reste visible au-dessus du panneau replié", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await openExplorer(page);
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  for (const target of [field, page.getByRole("search").getByRole("button", { name: "Chercher", exact: true }), page.locator(".search .segmented label > span").first()]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("button", { name: /Col Fictif/ }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
  const marker = page.getByRole("img", { name: "Repère : Col Fictif" });
  await expect(marker).toBeVisible();
  await expect.poll(() => isUncovered(marker)).toBe(true);
  expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
});

test("sur téléphone, tracer au doigt au-dessus du panneau", async ({ page }) => {
  await openMap(page);
  await page.getByRole("button", { name: "Tracer à la main" }).tap();
  for (const dx of [-70, 70]) {
    const { x, y } = await visibleCenter(page);
    await page.touchscreen.tap(x + dx, y);
  }
  const points = page.getByRole("list", { name: "Points du tracé" }).getByRole("listitem");
  await expect(points).toHaveCount(2);
  for (const name of ["Ajouter le centre de la carte", "Terminer le tracé", "Retirer le point 1"]) {
    expect((await page.getByRole("button", { name }).boundingBox())!.height, name).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("button", { name: "Terminer le tracé" }).tap();
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
});


test("sur téléphone, la clé des pentes tient sur la carte sans recouvrir les commandes", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await openSearch(page, "Massifs");
  await page.getByRole("button", { name: /Écrins/ }).tap();
  // Un panneau redimensionné pendant le vol l'arrêterait en route.
  await expect(center(page)).toContainText("44.9200, 6.3300");
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
  await openLayers(page, "Pentes et domaines skiables");
  await page.getByRole("checkbox", { name: /^Pentes de plus de 30° \(IGN\)/ }).check();
  for (const size of ["half", "peek"] as const) {
    if (size === "half") await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
    else {
      await page.getByRole("button", { name: "Réduire le panneau" }).tap();
      await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
    }
    const key = page.getByTestId("slopes-key");
    await expect(key).toBeVisible();
    // Panneau ouvert, le repère de centre est dans le menu « Vue » ; replié, il est sur la carte.
    for (const selector of ['[data-testid="slopes-key"]', '[aria-label="Zoomer"]', ".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", ...(size === "peek" ? ['[data-testid="map-center"]'] : [])]) {
      expect(await isUncovered(page.locator(selector)), `${size} ${selector}`).toBe(true);
    }
    // Sur les deux fonds : la mention des pentes allonge les sources, qui ne doivent rien recouvrir.
    for (const basemap of ["IGN topo", "Topo Alpes"]) {
      await choose(page, "Fond de carte", basemap);
      await closeViewMenu(page);
      await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Pentes : © IGN – Carte des pentes");
      if (basemap === "Topo Alpes") await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("OpenMapTiles");
      await expect
        .poll(() => overlaps(page, ['[data-testid="slopes-key"]', ".overlay-camera", ".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", ...(size === "peek" ? ['[data-testid="map-center"]'] : []), ".sheet-handle"]), { message: `${size} ${basemap}` })
        .toEqual([]);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

for (const height of [700, 812]) {
  test(`sur téléphone (375 × ${height}), la clé des pentes calculées ne recouvre aucune commande`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height });
    await openMap(page);
    await openSearch(page, "Massifs");
    await page.getByRole("button", { name: /Écrins/ }).tap();
    await expect(center(page)).toContainText("44.9200, 6.3300");
    await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
    await openLayers(page, "Pentes et domaines skiables");
    await page.getByRole("checkbox", { name: /^Pentes de plus de 30° \(calculées\)/ }).check();
    for (let i = 0; i < 4 && !/zoom 1[2-9]/.test((await center(page).textContent()) ?? ""); i += 1) {
      await page.getByRole("button", { name: "Zoomer", exact: true }).click();
    }
    await expect(center(page)).toContainText(/zoom 1[2-9]/);
    for (const size of ["half", "peek"] as const) {
      if (size === "half") await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
      else {
        await page.getByRole("button", { name: "Réduire le panneau" }).tap();
        await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
      }
      const key = page.getByTestId("slopes-key");
      await expect(key).toBeVisible();
      await expect(key).toContainText("Pente calculée par AlpiSafe sur le relief");
      await expect(key).toContainText("finesse variable selon la région");
      await expect(key).toContainText("Une pente, pas un danger d’avalanche.");
      for (const basemap of ["IGN topo", "Topo Alpes"]) {
        await choose(page, "Fond de carte", basemap);
        await closeViewMenu(page);
        for (const selector of ['[data-testid="slopes-key"]', '[aria-label="Zoomer"]', ".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", ...(size === "peek" ? ['[data-testid="map-center"]'] : [])]) {
          expect(await isUncovered(page.locator(selector)), `${size} ${basemap} ${selector}`).toBe(true);
        }
        await expect
          .poll(() => overlaps(page, ['[data-testid="slopes-key"]', ".overlay-camera", ".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", ...(size === "peek" ? ['[data-testid="map-center"]'] : []), ".sheet-handle"]), { message: `${size} ${basemap}` })
          .toEqual([]);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("sur téléphone, choisir un point au doigt et lire la prévision sans défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).tap();
  // La météo s'ouvre en grand : on passe à la carte pour choisir le point, puis on revient lire la prévision.
  await page.getByRole("button", { name: "Voir la carte", exact: true }).tap();
  const { x, y } = await visibleCenter(page);
  await page.touchscreen.tap(x, y);
  await page.getByRole("button", { name: "Revenir aux conditions", exact: true }).tap();
  await expect(page.getByTestId("weather-point")).toBeVisible();
  await page.getByRole("button", { name: "Demander la prévision" }).tap();
  await page.locator("summary", { hasText: "Voir le détail heure par heure" }).tap();
  const table = page.getByRole("table", { name: /Prévision heure par heure/ });
  await expect(table).toBeVisible();
  const fits = await page.evaluate(() => {
    const panel = document.querySelector(".panel")!;
    const table = panel.querySelector(".forecast")!;
    return { page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth, table: table.getBoundingClientRect().right - panel.getBoundingClientRect().right };
  });
  expect(fits.page).toBeLessThanOrEqual(0);
  expect(fits.panel).toBeLessThanOrEqual(0);
  expect(fits.table).toBeLessThanOrEqual(0);
  for (const tab of await page.locator(".tabs button").all()) {
    const size = (await tab.boundingBox())!;
    expect(Math.min(size.width, size.height)).toBeGreaterThanOrEqual(44);
  }
});

for (const width of [320, 375, 412]) {
  test(`sur téléphone de ${width} px, tous les onglets du haut se touchent sans débordement`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const path of ["/fr", "/fr/carte", "/fr/marketplace"]) {
      await page.goto(path);
      await expect(page.locator(".site-header nav a")).toHaveCount(7);
      // Les liens d'avant la lecture de l'adresse sont remplacés d'un coup. L'accueil n'a pas d'onglet courant à attendre.
      if (path !== "/fr") await expect(page.locator('.site-header [aria-current="page"]')).toBeVisible();
      // Une seule lecture pour les sept : pris puis mesuré en deux temps, un lien remplacé entre les deux fait 0 px.
      const links = await page.evaluate(() => [...document.querySelectorAll(".site-header nav a")].map((link) => {
        const box = link.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return { name: link.textContent, left: box.left, right: box.right, side: Math.min(box.width, box.height), uncovered: !!hit && (link === hit || link.contains(hit)) };
      }));
      expect(links).toHaveLength(7);
      for (const link of links) {
        expect(link.side, `${path} ${link.name}`).toBeGreaterThanOrEqual(44);
        expect(link.left).toBeGreaterThanOrEqual(0);
        expect(link.right).toBeLessThanOrEqual(width);
        expect(link.uncovered, `${path} ${link.name}`).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
      await expect(page.getByRole("navigation", { name: "Navigation principale" }).getByRole("link", { name: "Préparer une sortie" })).toBeVisible();
    }
  });
}

test("sur téléphone, le bulletin d'avalanche se lit sans défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).tap();
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).tap();
  await chooseSource(page, "slf");
  const button = page.getByRole("button", { name: "Voir le bulletin pour ce point" });
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await button.tap();
  await expect(page.getByRole("region", { name: "Bulletin d’avalanche" })).toContainText("Degré 3−");
  const fits = await page.evaluate(() => {
    const panel = document.querySelector(".panel")!;
    return { page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth };
  });
  expect(fits.page).toBeLessThanOrEqual(0);
  expect(fits.panel).toBeLessThanOrEqual(0);
});

test("sur téléphone, le sac se remplit sans défilement horizontal, avec des cibles assez grandes", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).tap();
  await goToStep(page, "Équipe");
  const section = page.getByRole("region", { name: "Sac et poids" });
  await section.getByLabel("Objet", { exact: true }).fill("Une longue ligne sans coupure possible ".repeat(2));
  await section.getByLabel("Poids d’un objet, en grammes").fill("450");
  await section.getByRole("button", { name: "Ajouter au sac", exact: true }).tap();
  await expect(section.getByTestId("pack-totals")).toHaveText("Pesé : 450 g");
  for (const target of [section.getByLabel("Objet", { exact: true }), section.getByLabel(/^Quantité de/), section.getByRole("button", { name: /^Retirer/ }), section.getByRole("button", { name: /^Garder/ })]) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  const fits = await page.evaluate(() => {
    const panel = document.querySelector(".panel")!;
    return { page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth };
  });
  expect(fits.page).toBeLessThanOrEqual(0);
  expect(fits.panel).toBeLessThanOrEqual(0);
});

test("sur téléphone, les quatre onglets forment une barre en bas, sous le pouce, et le panneau se pose au-dessus", async ({ page }) => {
  await openMap(page);
  const height = page.viewportSize()!.height;
  const tabs = (await page.locator(".tabs").boundingBox())!;
  expect(Math.round(tabs.y + tabs.height)).toBe(height);
  expect(tabs.width).toBe(page.viewportSize()!.width);
  const panel = (await page.locator(".panel").boundingBox())!;
  expect(panel.y + panel.height).toBeLessThanOrEqual(tabs.y + 1);
  const buttons = await page.locator(".tabs button").evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  expect(buttons).toHaveLength(4);
  for (const box of buttons) expect(box.y).toBeGreaterThanOrEqual(tabs.y - 1);
  // Un onglet ouvre son contenu sans que la barre bouge.
  await page.getByRole("tab", { name: "Conditions" }).tap();
  expect(Math.round((await page.locator(".tabs").boundingBox())!.y)).toBe(Math.round(tabs.y));
});

test("sur téléphone, le tableau des étapes avec les heures de départ tient dans le panneau", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).tap();
  await goToStep(page, "Objectif");
  await page.getByLabel("Nombre de jours").fill("2");
  await goToStep(page, "Itinéraire");
  const stages = page.getByRole("region", { name: "Étapes par jour" });
  await stages.getByRole("checkbox", { name: /Col fictif/ }).check();
  const field = stages.getByLabel("Heure de départ du jour 1");
  await field.scrollIntoViewIfNeeded();
  expect((await field.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const fits = await page.evaluate(() => {
    const panel = document.querySelector(".panel")!;
    return { page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth };
  });
  expect(fits.page).toBeLessThanOrEqual(0);
  expect(fits.panel).toBeLessThanOrEqual(0);
});

test("sur téléphone, la barre d'onglets Glacier : quatre cases à trait fin, l'onglet ouvert en gris plein, la poignée en trait fin", async ({ page }) => {
  await openMap(page);
  const bar = await page.locator(".tabs").evaluate((el) => ({ top: getComputedStyle(el).borderTopWidth, color: getComputedStyle(el).borderTopColor }));
  expect(bar).toEqual({ top: "1px", color: rgb(PALETTE.light.accent) });
  const tabs = await page.locator(".tabs button").evaluateAll((nodes) => nodes.map((n) => {
    const css = getComputedStyle(n);
    const label = getComputedStyle(n.querySelector(".rail-label")!);
    return { selected: n.getAttribute("aria-selected") === "true", bg: css.backgroundColor, transform: label.textTransform, size: parseFloat(label.fontSize), radius: css.borderTopLeftRadius };
  }));
  for (const tab of tabs) {
    expect(tab.bg).toBe(tab.selected ? rgb(PALETTE.light.accent) : "rgba(0, 0, 0, 0)");
    expect([tab.transform, tab.radius]).toEqual(["none", "0px"]);
    expect(tab.size).toBeLessThanOrEqual(12);
    expect(tab.size).toBeGreaterThanOrEqual(12);
  }
  // Le trait de poignée laisse la place à « Voir la carte », présent dans toutes les vues (configurateur, 22/12/2026).
  const seeMap = page.locator(".sheet-handle").getByRole("button", { name: "Voir la carte" });
  await expect(seeMap).toBeVisible();
  expect(await seeMap.evaluate((el) => ({ radius: getComputedStyle(el).borderTopLeftRadius, border: getComputedStyle(el).borderTopWidth }))).toEqual({ radius: "75px", border: "1px" });
  const handle = await page.locator(".sheet-handle button").first().evaluate((el) => ({ radius: getComputedStyle(el).borderTopLeftRadius, border: getComputedStyle(el).borderTopWidth }));
  expect(handle).toEqual({ radius: "75px", border: "1px" });
});

test("sur un petit téléphone, la liste et la fiche des itinéraires en ligne tiennent sans défilement horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openMap(page);
  const section = page.getByRole("region", { name: "Itinéraires en ligne" });
  await searchZone(page);
  const fits = () =>
    page.evaluate(() => {
      const panel = document.querySelector(".panel")!;
      return { page: document.documentElement.scrollWidth - window.innerWidth, panel: panel.scrollWidth - panel.clientWidth };
    });
  await expect(section.getByRole("list", { name: "Itinéraires trouvés" }).getByRole("button").first()).toBeVisible();
  expect(await fits()).toEqual({ page: 0, panel: 0 });
  await section.getByRole("button", { name: /depuis le Col du Lautaret/ }).tap();
  const sheet = section.getByRole("article");
  const prepare = sheet.getByRole("button", { name: "Ouvrir cet itinéraire" });
  await expect(prepare).toBeVisible();
  expect((await prepare.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await sheet.getByRole("button", { name: "Voir sur la carte" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await fits()).toEqual({ page: 0, panel: 0 });
});

test("sur téléphone, l'accueil et la carte ne se décalent pas pendant le chargement", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((list) => list.getEntries().forEach((e) => {
      const shift = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
      if (!shift.hadRecentInput) w.__cls += shift.value;
    })).observe({ type: "layout-shift", buffered: true });
  });
  for (const path of ["/fr", "/fr/carte"]) {
    await page.goto(path, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    // Seuil « bon » des Core Web Vitals.
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), path).toBeLessThan(0.1);
  }
});

test("sur téléphone, Préparer s'ouvre en grand ; « Voir la carte » et « Revenir à la préparation » rendent la lecture", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  await page.getByRole("tab", { name: "Organisation" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await goToStep(page, "Itinéraire");
  const panel = page.locator(".panel");
  await panel.evaluate((element) => { element.scrollTop = 150; });
  await expect.poll(() => panel.evaluate((element) => Math.round(element.scrollTop))).toBe(150);
  // On attend la fin du cadrage de la trace avant de relever le centre.
  await page.waitForTimeout(2000);
  const before = await center(page).textContent();

  await page.getByRole("button", { name: "Voir la carte", exact: true }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
  await expect(page.getByRole("button", { name: "Revenir à la préparation", exact: true })).toBeVisible();
  for (const target of await page.locator(".sheet-handle button").all()) expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(await page.locator(".sheet-handle").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  expect(await center(page).textContent()).toBe(before);

  await page.getByRole("button", { name: "Revenir à la préparation", exact: true }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await expect.poll(() => panel.evaluate((element) => Math.round(element.scrollTop))).toBe(150);
  expect(await center(page).textContent()).toBe(before);
  // Les commandes d'ordinateur ne s'affichent pas sur téléphone.
  await expect(page.getByRole("button", { name: "Agrandir la carte" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Masquer la carte" })).toBeHidden();
});

test("sur téléphone, ouvrir la météo ouvre le panneau en grand et la bascule dit « Revenir à la météo »", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openMap(page);
  await page.getByRole("tab", { name: "Conditions" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await page.getByRole("button", { name: "Voir la carte", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Revenir aux conditions", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Revenir aux conditions", exact: true }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
});

test("sur téléphone, l'alerte de la sortie se lit sur la carte, et « Voir le détail » ramène à elle", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Organisation" }).tap();
  await goToStep(page, "Objectif");
  await page.getByLabel("Date de départ").fill("2031-01-12");
  await goToStep(page, "Conditions");
  await page.getByRole("button", { name: "Prendre le centre de la carte" }).tap();
  await page.getByRole("button", { name: "Demander la prévision" }).tap();
  await expect(page.getByTestId("weather-alerts")).toContainText("hors de la prévision");
  await page.getByRole("button", { name: "Voir la carte", exact: true }).tap();
  const strip = page.getByRole("group", { name: "Alertes de la sortie" });
  await expect(strip).toContainText("hors de la prévision");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await strip.getByRole("button", { name: "Voir le détail" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  await expect(page.getByTestId("weather-alerts")).toBeFocused();
  await expect(page.getByTestId("weather-alerts")).toBeInViewport();
});

test("configurateur au téléphone : la recherche d'abord, la fiche à la place des résultats, « Voir la carte » ramène au même état", async ({ page }) => {
  await openMap(page);
  await expect(explorer(page)).toHaveAttribute("data-sheet", "full");
  const bar = page.getByRole("searchbox", { name: "Rechercher un sommet, un lieu ou un itinéraire" });
  await expect(bar).toBeInViewport();
  await bar.tap();
  await bar.fill("face");
  await bar.press("Enter");
  const row = page.getByRole("list", { name: "Itinéraires camptocamp trouvés" }).getByRole("button").filter({ hasText: "Refuge Adèle Planchard" });
  await row.tap();
  const sheet = page.getByRole("article");
  await expect(sheet.getByRole("heading", { name: /Refuge Adèle Planchard/ })).toBeVisible();
  await page.getByRole("button", { name: "Voir la carte" }).tap();
  await expect(explorer(page)).toHaveAttribute("data-sheet", "peek");
  await page.getByRole("button", { name: "Revenir à la sortie" }).tap();
  await expect(explorer(page)).not.toHaveAttribute("data-sheet", "peek");
  await expect(sheet.getByRole("heading", { name: /Refuge Adèle Planchard/ })).toBeVisible();
  await sheet.getByRole("button", { name: "Revenir aux résultats" }).tap();
  await expect(bar).toHaveValue("face");
  await expect(row).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("au toucher, un bouton s'écrase à l'appui et aucun survol ne reste collé", async ({ page }) => {
  // Écouteur posé avant le chargement : Chromium n'envoie un toucher à la page que dans les zones qu'il sait déjà écoutées.
  await page.addInitScript(() => {
    const vu = { pointeur: "", ecrase: false, liquide: false };
    Object.assign(window, { vu });
    window.addEventListener("pointerdown", (event) => { vu.pointeur = event.pointerType; }, true);
  });
  await page.goto("/fr/design", { waitUntil: "networkidle" });
  const bouton = page.locator(".theme-toggle");
  const box = (await bouton.boundingBox())!;
  // Relevé à chaque image dans la page : une lecture depuis le test peut manquer l'appui.
  await bouton.evaluate((el) => {
    const { vu } = window as unknown as { vu: { ecrase: boolean; liquide: boolean } };
    const noter = () => {
      vu.ecrase ||= el.matches(":active") && Number(getComputedStyle(el).scale.replace("none", "1")) < .98;
      vu.liquide ||= el.hasAttribute("data-liquide");
      requestAnimationFrame(noter);
    };
    noter();
  });
  const vu = () => page.evaluate(() => (window as unknown as { vu: object }).vu);
  // Appui tenu au doigt, comme le mode téléphone des outils de Chromium. Sous Linux, `Input.synthesizeTapGesture` ne pose jamais `:active`, même sur un bouton nu.
  const doigt = await page.context().newCDPSession(page);
  await doigt.send("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2, button: "left", clickCount: 1 } as const;
  // Sans attendre la réponse : converti en toucher, l'événement de souris n'en reçoit pas toujours.
  void doigt.send("Input.dispatchMouseEvent", { type: "mousePressed", buttons: 1, ...point }).catch(() => {});
  await expect.poll(vu).toEqual({ pointeur: "touch", ecrase: true, liquide: false });
  void doigt.send("Input.dispatchMouseEvent", { type: "mouseReleased", buttons: 0, ...point }).catch(() => {});
  await expect.poll(() => bouton.evaluate((el) => [el.matches(":active"), getComputedStyle(el).scale, getComputedStyle(el).borderTopLeftRadius])).toEqual([false, "none", "75px"]);
  expect(await vu()).toEqual({ pointeur: "touch", ecrase: true, liquide: false });
});
