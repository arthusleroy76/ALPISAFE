import { fixture, choose, expect, explorer, importTrack, isUncovered, openMap, pointAtVisibleCenter, shift, test, visibleCenter } from "./support";

test("sur téléphone, le panneau inférieur change de hauteur en laissant la carte visible", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "deux-segments-fictif.gpx");
  await expect(explorer(page)).toHaveAttribute("data-sheet", "half");
  // La carte fait toute la page ; la partie dégagée va de l'en-tête au haut du panneau.
  expect(await page.locator(".map-area").boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  const mapHeight = async () =>
    (await page.locator(".panel").boundingBox())!.y - (await page.locator(".site-header").boundingBox())!.height;
  const half = await mapHeight();
  expect(half).toBeGreaterThan(250);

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
  for (const selector of [".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", '[data-testid="map-center"]', '[aria-label="Zoomer"]']) {
    expect(await isUncovered(page.locator(selector)), selector).toBe(true);
  }
});

test("sur un petit téléphone, sources, échelle et repère de centre ne se chevauchent pas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await importTrack(page, "ligne-fictive.gpx");
  await expect(page.getByTestId("stat-distance")).toBeAttached();
  const boxes = await page.evaluate(() =>
    [".maplibregl-ctrl-attrib", ".maplibregl-ctrl-scale", '[data-testid="map-center"]', ".sheet-handle"].map((selector) => {
      const { left, top, right, bottom } = document.querySelector(selector)!.getBoundingClientRect();
      return { selector, left, top, right, bottom };
    }),
  );
  const overlaps = boxes.flatMap((a, i) =>
    boxes.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map((b) => `${a.selector} × ${b.selector}`),
  );
  expect(overlaps).toEqual([]);
});

test("sur téléphone, parcourir l'onglet Sortie ne décale jamais la page", async ({ page }) => {
  await openMap(page);
  await importTrack(page, "montee-fictive.gpx");
  await page.getByRole("tab", { name: "Sortie" }).tap();
  await page.getByLabel("Comparer avec une variante").setInputFiles(fixture("ligne-fictive.gpx"));
  await expect(page.getByRole("table", { name: "Trace principale et variante" })).toBeVisible();
  // La comparaison tient dans la largeur du panneau.
  expect(await page.locator(".panel-content").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).evaluate((el) => el.scrollIntoView({ block: "center" }));
  expect(await shift(page)).toEqual({ explorer: 0, extra: 0, window: 0 });
});

test("sur un petit téléphone, panneau en grand : les sources de la carte restent dégagées", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await openMap(page);
  await page.getByRole("button", { name: "Agrandir le panneau" }).tap();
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
  await page.getByRole("tab", { name: "Lieux" }).tap();
  const field = page.getByRole("searchbox", { name: /Nom d’un sommet/ });
  await field.fill("col fictif");
  await field.press("Enter");
  for (const target of [field, page.getByRole("button", { name: "Chercher", exact: true }), page.locator(".search .segmented span").first()]) {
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

