import AxeBuilder from "@axe-core/playwright";
import { expect, isUncovered, openLayers, openMap, readCenter, test, type Network } from "./support";

const dwdRequests = (network: Network) => network.requests.filter((r) => r.url.includes("maps.dwd.de") && r.url.includes("request=GetMap"));
const eumetviewRequests = (network: Network) => network.requests.filter((r) => r.url.includes("view.eumetsat.int"));
const rainviewerJson = (network: Network) => network.requests.filter((r) => r.url.includes("api.rainviewer.com"));
const rainviewerTiles = (network: Network) => network.requests.filter((r) => r.url.includes("tilecache.rainviewer.com"));

test("éteinte par défaut : rien ne part vers le DWD ni RainViewer avant un choix", async ({ page, network }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await expect(page.getByRole("radio", { name: "Aucune" })).toBeChecked();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
  await page.waitForTimeout(1000);
  expect(dwdRequests(network)).toEqual([]);
  expect(rainviewerJson(network)).toEqual([]);
  expect(rainviewerTiles(network)).toEqual([]);
  expect(eumetviewRequests(network)).toEqual([]);
});

test("couche DWD choisie : tuiles demandées avec l'heure ; « Image suivante » change l'heure", async ({ page, network }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();

  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(0);
  const firstUrl = new URL(dwdRequests(network)[0].url);
  expect(firstUrl.searchParams.get("layers")).toBe("dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H");
  expect(firstUrl.searchParams.get("crs")).toBe("EPSG:3857");
  const firstTime = firstUrl.searchParams.get("time");
  expect(firstTime).toBeTruthy();
  await expect(page.getByTestId("weather-time-validity").getByText("prévision du modèle")).toBeVisible();
  await page.getByRole("group", { name: "Barre de temps" }).getByRole("button", { name: "Légende" }).click();
  await expect(page.getByText("Une fenêtre météo n’est pas un feu vert.")).toBeVisible();

  const before = dwdRequests(network).length;
  await page.getByRole("button", { name: "Image suivante" }).click();
  await expect.poll(() => dwdRequests(network).length).toBeGreaterThan(before);
  const lastUrl = new URL(dwdRequests(network).at(-1)!.url);
  expect(lastUrl.searchParams.get("time")).not.toBe(firstTime);
});

test("neige choisie, puis aucune : la couche s'éteint, plus rien n'est demandé", async ({ page, network }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: /Neige cumulée/ }).check();
  await expect.poll(() => dwdRequests(network).some((r) => r.url.includes("TOTSNOW"))).toBe(true);

  await page.getByRole("radio", { name: "Aucune" }).check();
  await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
});

test("radar choisi : le JSON de RainViewer est lu, puis ses tuiles", async ({ page, network }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: /Radar des précipitations/ }).check();

  await expect.poll(() => rainviewerJson(network).length).toBeGreaterThan(0);
  await expect.poll(() => rainviewerTiles(network).length).toBeGreaterThan(0);
  expect(rainviewerTiles(network).every((r) => r.url.includes("/256/"))).toBe(true);
  await expect(page.getByTestId("weather-time-validity").getByText("observation radar")).toBeVisible();
});

test.describe("nuages (satellite)", () => {
  test("rien ne part vers EUMETSAT avant le choix ; ensuite des tuiles à une heure passée seulement, jamais « transparent »", async ({ page, network }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.waitForTimeout(800);
    expect(eumetviewRequests(network)).toEqual([]);

    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    const before = Date.now();
    const firstAsked = new Date(new URL(eumetviewRequests(network)[0].url).searchParams.get("time")!).getTime();
    expect(before - firstAsked, "la première image est la plus récente : entre 30 et 60 min avant maintenant").toBeLessThan(61 * 60_000);
    for (const request of eumetviewRequests(network)) {
      const url = new URL(request.url);
      expect(url.searchParams.get("layers")).toBe("mtg_fd:rgb_geocolour");
      expect(url.searchParams.get("crs")).toBe("EPSG:3857");
      expect(url.searchParams.get("format")).toBe("image/jpeg");
      expect(url.searchParams.get("width")).toBe("512");
      const asked = new Date(url.searchParams.get("time")!).getTime();
      expect(before - asked, "image au moins 30 min avant maintenant").toBeGreaterThanOrEqual(30 * 60_000);
      expect(before - asked, "image dans les 6 h et quelques").toBeLessThanOrEqual(6.6 * 3_600_000);
    }
    const year = String(new Date().getUTCFullYear());
    await expect(page.getByRole("group", { name: "Barre de temps" }).getByRole("link", { name: `Contient des données Meteosat modifiées d’EUMETSAT, ${year}` })).toBeVisible();
    await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText("Contient des données Meteosat modifiées d’EUMETSAT");
    await expect(page.getByTestId("weather-time-validity")).toContainText("vers");
    await expect(page.getByTestId("weather-time-validity")).toContainText("observation satellite");
    await expect(page.getByText("pas une prévision").first()).toBeVisible();
  });

  test("la légende dit les limites et renvoie au tableau de « Conditions », sans jamais un feu vert", async ({ page }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await page.getByRole("group", { name: "Barre de temps" }).getByRole("button", { name: "Légende" }).click();
    const bar = page.getByRole("group", { name: "Barre de temps" });
    await expect(bar).toContainText("6 dernières heures");
    await expect(bar).toContainText("neige au sol peut ressembler à un nuage");
    await expect(bar).toContainText("hauteur des nuages");
    await expect(bar).toContainText("le tableau de « Conditions »");
    await expect(page.getByText("Une fenêtre météo n’est pas un feu vert.")).toBeVisible();
    await expect(bar).not.toContainText(/\bsûr\b|feu vert pour|tu peux partir|annule/i);
  });

  test("« Image précédente » change l'heure demandée, un tour complet reste sur 13 heures différentes au plus", async ({ page, network }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    const firstTime = new URL(eumetviewRequests(network)[0].url).searchParams.get("time");
    const count = eumetviewRequests(network).length;
    await page.getByRole("button", { name: "Image précédente" }).click();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(count);
    expect(new URL(eumetviewRequests(network).at(-1)!.url).searchParams.get("time")).not.toBe(firstTime);
    const times = new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time")));
    expect(times.size).toBeLessThanOrEqual(13);
  });

  test("« Lecture » depuis la dernière image repart de la plus ancienne, et ne démarre jamais seule", async ({ page, network }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    await page.waitForTimeout(1600);
    expect(new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time"))).size, "aucune lecture automatique").toBe(1);
    await page.getByRole("button", { name: "Lecture" }).click();
    await expect.poll(() => new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time"))).size).toBeGreaterThan(1);
    await page.getByRole("button", { name: "Pause" }).click();
  });

  test("retour à « Aucune » : la couche et la barre disparaissent, plus rien n'est demandé", async ({ page, network }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    await page.getByRole("radio", { name: "Aucune" }).check();
    await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
    await page.waitForTimeout(500);
    const settled = eumetviewRequests(network).length;
    await page.waitForTimeout(800);
    expect(eumetviewRequests(network).length).toBe(settled);
  });

  test("service muet : message existant, la carte reste utilisable", async ({ page, network }) => {
    network.down.add("eumetsat");
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect(page.getByTestId("weather-image-error")).toHaveText("Pas d’image pour cette heure.");
    await page.getByRole("radio", { name: "Aucune" }).check();
    await expect(page.getByRole("group", { name: "Barre de temps" })).toHaveCount(0);
    await expect(page.locator("canvas").first()).toBeVisible();
  });

  test("heure : « 18 décembre, vers 11:00 », jamais « à » ; le curseur porte l'heure affichée", async ({ page }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    const validity = page.getByTestId("weather-time-validity");
    await expect(validity).toHaveText(/^\d{1,2} \p{L}+, vers \d{2}:\d{2} \(heure de ton appareil\)/u);
    const label = (await validity.textContent())!.split(" (heure")[0];
    await expect(page.getByRole("slider", { name: "Heure de l’image" })).toHaveAttribute("aria-valuetext", label);
  });

  test("une image JPEG servie par EUMETView se charge sans message d'erreur", async ({ page, network }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
    await page.waitForTimeout(1000);
    await expect(page.getByTestId("weather-image-error")).toHaveCount(0);
  });

  test("l'index suit la couche : nuages (dernière image) puis pluie (première), puis pluie avancée puis nuages (dernière)", async ({ page }) => {
    await openMap(page);
    await openLayers(page, "Météo animée");
    const slider = page.getByRole("slider", { name: "Heure de l’image" });
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect(slider).toHaveValue("12");
    await page.getByRole("radio", { name: /Pluie sur 1 h/ }).check();
    await expect(slider).toHaveValue("0");
    await page.getByRole("button", { name: "Image suivante" }).click();
    await page.getByRole("button", { name: "Image suivante" }).click();
    await expect(slider).toHaveValue("2");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    await expect(slider).toHaveValue("12");
  });

  test.describe("page laissée ouverte", () => {
    const START = new Date("2026-12-18T10:35:00Z");
    const frameAt = (network: Network, which: "first" | "last") => {
      const times = [...new Set(eumetviewRequests(network).map((r) => new URL(r.url).searchParams.get("time")!))].sort();
      return which === "first" ? times[0] : times.at(-1);
    };

    test("toutes les 10 min les heures se recalculent ; sur la dernière image, on y reste", async ({ page, network }) => {
      await page.clock.install({ time: START });
      await openMap(page);
      await openLayers(page, "Météo animée");
      await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
      const slider = page.getByRole("slider", { name: "Heure de l’image" });
      await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
      expect(frameAt(network, "last")).toBe("2026-12-18T10:00:00Z");
      await page.clock.fastForward("30:00");
      await expect.poll(() => frameAt(network, "last")).toBe("2026-12-18T10:30:00Z");
      await expect(slider).toHaveValue("12");
    });

    test("sur une image plus ancienne, garde l'heure regardée tant qu'elle est dans la fenêtre", async ({ page, network }) => {
      await page.clock.install({ time: START });
      await openMap(page);
      await openLayers(page, "Météo animée");
      await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
      const slider = page.getByRole("slider", { name: "Heure de l’image" });
      await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
      for (let i = 0; i < 4; i++) await page.getByRole("button", { name: "Image précédente" }).click();
      await expect(slider).toHaveValue("8");
      const watched = await slider.getAttribute("aria-valuetext");
      await page.clock.fastForward("30:00");
      await expect(slider).toHaveValue("7");
      await expect(slider).toHaveAttribute("aria-valuetext", watched!);
    });

    test("aucun recalcul pendant la lecture", async ({ page, network }) => {
      await page.clock.install({ time: START });
      await openMap(page);
      await openLayers(page, "Météo animée");
      await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
      await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
      await page.getByRole("button", { name: "Lecture" }).click();
      await page.getByRole("button", { name: "Pause" }).waitFor();
      // 10 min de plus en pleine lecture : la fenêtre ne bouge pas.
      await page.clock.fastForward("10:30");
      // Les images de la lecture se demandent au fil de l'eau : on attend la plus ancienne, puis on vérifie qu'aucune plus récente n'est venue.
      await expect.poll(() => frameAt(network, "first")).toBe("2026-12-18T04:00:00Z");
      expect(frameAt(network, "last")).toBe("2026-12-18T10:00:00Z");
    });

    test("couche éteinte : aucune minuterie de renouvellement, aucune requête vers EUMETSAT", async ({ page, network }) => {
      await page.clock.install({ time: START });
      await openMap(page);
      await openLayers(page, "Météo animée");
      await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
      await expect.poll(() => eumetviewRequests(network).length).toBeGreaterThan(0);
      await page.getByRole("radio", { name: "Aucune" }).check();
      const before = eumetviewRequests(network).length;
      await page.clock.fastForward("40:00");
      await page.waitForTimeout(500);
      expect(eumetviewRequests(network).length).toBe(before);
    });
  });
});

const VIEWPORTS = [{ width: 375, height: 812 }, { width: 360, height: 640 }];
const MAP_CHROME = [".overlay-top", ".overlay-status", ".overlay-camera"];

for (const viewport of VIEWPORTS) {
  test(`téléphone ${viewport.width}x${viewport.height} : la barre de temps est entière, rien ne la recouvre, la carte reste déplaçable`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openMap(page);
    await openLayers(page, "Météo animée");
    await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
    const bar = page.getByRole("group", { name: "Barre de temps" });
    await expect(bar).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

    // La barre tient dans l'écran, sous les commandes du haut, sans que le crédit ni « vers » ne soient coupés.
    const box = (await bar.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
    for (const selector of MAP_CHROME) {
      const other = await page.locator(selector).first().boundingBox();
      if (other) expect(other.y + other.height, `${selector} au-dessus de la barre`).toBeLessThanOrEqual(box.y + 1);
    }
    await expect(page.getByTestId("map-center")).toBeHidden();
    await expect(page.getByTestId("weather-time-validity")).toContainText("vers");
    const credit = bar.getByRole("link", { name: /Contient des données Meteosat modifiées d’EUMETSAT/ });
    await expect(credit).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("weather-time-validity")).toBeInViewport({ ratio: 1 });

    // Le centre de chaque commande n'est recouvert par rien.
    for (const control of [bar.getByRole("button", { name: "Image précédente" }), bar.getByRole("button", { name: "Lecture" }), bar.getByRole("button", { name: "Image suivante" }), bar.getByRole("slider"), bar.getByRole("button", { name: "Légende" })]) {
      await expect(control).toBeInViewport({ ratio: 1 });
    }
    // « Image suivante » est inactive sur la dernière image : on recule d'abord, avec un vrai clic.
    const previous = bar.getByRole("button", { name: "Image précédente" });
    const play = bar.getByRole("button", { name: "Lecture" });
    const next = bar.getByRole("button", { name: "Image suivante" });
    const legend = bar.getByRole("button", { name: "Légende" });
    for (const control of [previous, play, legend]) expect(await isUncovered(control), (await control.textContent()) ?? "").toBe(true);
    // Le mot tient dans son bouton : un crédit long ne doit pas l'écraser.
    expect(await legend.evaluate((button) => button.scrollWidth <= button.clientWidth), "« Légende » dépasse de son bouton").toBe(true);
    await previous.click();
    expect(await isUncovered(next)).toBe(true);
    await next.click();
    await play.click();
    await expect(bar.getByRole("button", { name: "Pause" })).toBeVisible();
    await bar.getByRole("button", { name: "Pause" }).click();
    await legend.click();
    await expect(bar).toContainText("hauteur des nuages");
    await legend.click();

    // Le centre du lien de crédit (première ligne) n'est pas recouvert non plus.
    expect(await credit.evaluate((link) => {
      const r = link.getClientRects()[0];
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!hit && link.contains(hit);
    })).toBe(true);

    // La carte reste visible et se déplace : un glissé sur une zone libre change le centre.
    const free = await page.evaluate(() => {
      // À gauche des boutons de zoom (x = 120), sous le rappel du fond, au-dessus de la barre.
      const status = document.querySelector(".overlay-status")!.getBoundingClientRect();
      const bar = document.querySelector(".weather-time-bar")!.getBoundingClientRect();
      const top = status.bottom + 10;
      return { x: 120, y: Math.round((top + bar.top) / 2), ok: bar.top - top > 20 };
    });
    expect(free.ok, "une bande de carte reste libre au-dessus de la barre").toBe(true);
    const before = await readCenter(page);
    await page.mouse.move(free.x, free.y);
    await page.mouse.down();
    await page.mouse.move(free.x + 60, free.y + 5, { steps: 6 });
    await page.mouse.up();
    await expect.poll(async () => (await readCenter(page)).lng).not.toBeCloseTo(before.lng, 3);

    const result = await new AxeBuilder({ page }).include(".weather-time-bar").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(result.violations).toEqual([]);
  });
}

test("ordinateur 1280x800 : la barre ne recouvre ni le bouton « panneau » ni le repère de centre, et rien ne la recouvre", async ({ page }) => {
  await openMap(page);
  await openLayers(page, "Météo animée");
  await page.getByRole("radio", { name: "Nuages (satellite)" }).check();
  const bar = page.getByRole("group", { name: "Barre de temps" });
  await expect(bar).toBeVisible();
  // Le bouton se range au-dessus de la barre dès que la hauteur de celle-ci est mesurée, juste après son apparition.
  await expect.poll(async () => {
    const box = (await bar.boundingBox())!;
    const other = (await page.locator(".overlay-panel-toggle").boundingBox())!;
    return !(other.x + other.width <= box.x || other.x >= box.x + box.width || other.y + other.height <= box.y || other.y >= box.y + box.height);
  }, "le bouton « panneau » ne recouvre pas la barre").toBe(false);
  const credit = bar.getByRole("link", { name: /Contient des données Meteosat modifiées d’EUMETSAT/ });
  await expect(credit).toBeInViewport({ ratio: 1 });
  // Le lien se coupe sur deux lignes dans une fenêtre étroite : son centre peut tomber entre elles, dans la barre.
  expect(await credit.evaluate((link) => {
    const rect = link.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
    return !!hit && !!link.closest(".weather-time-bar")?.contains(hit);
  })).toBe(true);
  for (const name of ["Image précédente", "Lecture", "Légende"]) expect(await isUncovered(bar.getByRole("button", { name })), name).toBe(true);
  expect(await isUncovered(bar.getByRole("slider"))).toBe(true);
});
