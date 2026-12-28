import { expect, openMap, test } from "./support";

type Page = import("@playwright/test").Page;

// Ces parcours interceptent les services eux-mêmes : un service worker les contournerait.
test.use({ serviceWorkers: "block" });

const square = (lng: number, lat: number) => ({
  type: "MultiPolygon",
  coordinates: [[[[lng - 0.005, lat - 0.005], [lng + 0.005, lat - 0.005], [lng + 0.005, lat + 0.005], [lng - 0.005, lat + 0.005], [lng - 0.005, lat - 0.005]]]],
});
const swiss = (id: number, name: string, kanton: string, lng: number, lat: number) => ({
  featureId: id, geometry: square(lng, lat),
  properties: { wrz_name: name, kanton, schutzs_fr: "contraignant", best_fr: "Interdiction fictive.", schutzzeit: "10.01. - 31.07.", url_kanton: null },
});
const french = (code: string, nom: string, idLocal: string, lng: number, lat: number) => ({
  id: code, geometry: square(lng, lat), properties: { id_mnhn: code, id_local: idLocal, nom, url: `https://inpn.mnhn.fr/espace/protege/${code}` },
});

const biotope = {
  id: "apb.1", geometry: square(6.90123, 46.00123),
  properties: { nom_site: "Biotope Fictif", modif_geo: "2018-03-02Z", url_fiche: "https://inpn.mnhn.fr/espace/protege/FR3800999" },
};
const firingRange = {
  featureId: "1", geometry: square(6.95, 46.04),
  properties: {
    belplan_id: "1", bezeichnung: "Place De Tir Fictive", infotelefonnr: "058 000 00 00", url_fr: "https://www.armee.ch/avisdetir/1",
    belegungsdatum: ["04.01.2027", "05.01.2027"], zeit_von: ["", "0730"], zeit_bis: ["", "1800"], kein_schiessen: [true, false],
  },
};

/** Une trace inventée à la frontière : les deux services sont interrogés. */
const undatedRange = {
  featureId: "2", geometry: square(6.95, 46.04),
  properties: { belplan_id: "2", bezeichnung: "Place Sans Date Fictive", infotelefonnr: "058 111 11 11", belegungsdatum: null, kein_schiessen: null },
};

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Trace fictive frontière</name><trkseg>
<trkpt lat="46.00123" lon="6.90123"/><trkpt lat="46.04" lon="6.95"/></trkseg></trk></gpx>`;

async function services(page: Page, down: Set<string> = new Set(), swissZones?: unknown[]) {
  const asked: string[] = [];
  const headers = { "access-control-allow-origin": "*" };
  await page.route("https://api3.geo.admin.ch/**", (route) => {
    const url = decodeURIComponent(route.request().url());
    asked.push(url);
    if (url.includes("jagdbanngebiete")) return route.fulfill({ headers, json: { results: [] } });
    if (url.includes("schiessanzeigen")) return route.fulfill({ headers, json: { results: [firingRange, undatedRange] } });
    if (down.has("ch")) return route.fulfill({ headers, status: 500, json: {} });
    return route.fulfill({ headers, json: { results: swissZones ?? [
      swiss(1, "Tranquillité Fictive", "VS", 6.95, 46.04),
      swiss(2, "Zone Vaudoise Fictive", "VD", 6.95, 46.04),
      swiss(3, "Zone Éloignée Fictive", "VS", 6.87, 46.04),
    ] } });
  });
  await page.route("https://data.geopf.fr/wfs/**", (route) => {
    const url = route.request().url();
    asked.push(decodeURIComponent(url));
    const features = url.includes("patrinat_apb") ? [biotope] : [];
    return route.fulfill({ headers, json: { type: "FeatureCollection", features } });
  });
  await page.route("https://apicarto.ign.fr/**", (route) => {
    const url = route.request().url();
    asked.push(decodeURIComponent(url));
    const features = url.includes("/nature/rnn") ? [french("FR3600999", "Réserve Fictive", "x", 6.90123, 46.00123)]
      : url.includes("/nature/pn") ? [french("FR3400999", "Parc Fictif [Aire D'Adhésion]", "AA_X", 6.90123, 46.00123)] : [];
    return route.fulfill({ headers, json: { type: "FeatureCollection", features } });
  });
  return asked;
}

async function loadTrace(page: Page) {
  await openMap(page);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "frontiere.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX) });
  await page.getByRole("button", { name: "Zones protégées" }).click();
  return page.getByRole("region", { name: "Zones protégées" });
}

test("rien ne part sans geste, puis zones touchées avec leurs limites et repère sur la carte", async ({ page }) => {
  const asked = await services(page);
  const zones = await loadTrace(page);
  await expect(zones).toContainText("le rectangle qui entoure ta trace");
  expect(asked).toEqual([]);

  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  const items = zones.getByRole("list", { name: "Zones traversées ou touchées" }).getByRole("listitem");
  await expect(items).toHaveCount(5);
  await expect(items.first()).toContainText("Réserve Fictive");
  await expect(items.first()).toContainText("Réserve naturelle nationale");
  await expect(items.first()).toContainText("Règle : non fournie par la source");
  await expect(items.first().getByRole("link", { name: "Fiche et réglementation" })).toHaveAttribute("href", "https://inpn.mnhn.fr/espace/protege/FR3600999");
  await expect(items.nth(1)).toContainText("Biotope Fictif");
  await expect(items.nth(1)).toContainText("Arrêté de protection de biotope");
  await expect(items.nth(1)).not.toContainText("Règle :");
  await expect(items.nth(2)).toContainText("Tranquillité Fictive");
  // Statut, règle et période donnés par la source se lisent sans geste.
  for (const line of ["Statut : contraignant", "Règle : Interdiction fictive.", "Période déclarée : 10.01. - 31.07."]) await expect(items.nth(2).getByText(line)).toBeVisible();
  await expect(items.first().getByText("Statut : protection réglementaire")).toBeVisible();
  await expect(items.first().getByText("Règle : non fournie par la source")).toBeHidden();
  await expect(items.nth(3)).toContainText("Tirs annoncés : 05/01/2027 07:30-18:00.");
  await expect(items.nth(3).getByText("Dernier jour publié pour cette place : 05/01/2027. Un jour non annoncé ne veut pas dire sans tir.")).toBeVisible();
  await expect(items.nth(3)).not.toContainText("04/01/2027");
  const phone = items.nth(3).getByRole("link", { name: "058 000 00 00" });
  await expect(phone).toHaveAttribute("href", "tel:0580000000");
  expect((await phone.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(items.nth(3).getByRole("link", { name: "Bulletin officiel des tirs" })).toHaveAttribute("href", "https://www.armee.ch/avisdetir/1");
  await expect(items.nth(4).getByText("Aucune date de tir dans la réponse lue : cela ne veut pas dire aucun tir.")).toBeVisible();
  await expect(items.nth(4).getByText(/^Lu le \d{2}\/\d{2} à .*Le bulletin officiel fait foi\.$/)).toBeVisible();
  await expect(items.nth(4).getByRole("link", { name: "058 111 11 11" })).toBeVisible();
  await expect(items.nth(4)).not.toContainText("Dernier jour publié");
  for (const hidden of ["Zone Vaudoise", "Zone Éloignée", "Aire D'Adhésion"]) await expect(zones).not.toContainText(hidden);
  for (const words of [/pas un feu vert/, /escalade/, /battue/, /arrêtés communaux/, /Vaud, Nidwald, Obwald et Saint-Gall/, /périmètre et les règles qui comptent/, /hors du rectangle : Vorarlberg, Tyrol du Sud/, /espaces protégés du Vorarlberg/, /zones de tranquillité du Tyrol du Sud/, /Demandé le \d{2}\/\d{2} à/]) await expect(zones).toContainText(words);
  // Paragraphe par paragraphe, détails repliés compris : le texte entier colle les phrases et cacherait un mot en bout de ligne.
  for (const said of await zones.locator("p, li, summary, a, button").allTextContents()) expect(said.toLowerCase()).not.toMatch(/\bsûr\b|autorisé|hors zone/);
  expect(asked).toHaveLength(10);
  expect(asked.join(" ")).not.toContain("6.90123");

  // Le détail s'ouvre au clavier.
  const detail = items.nth(1).locator("summary");
  await expect(detail).toHaveAccessibleName("Détail et source : Biotope Fictif");
  await detail.press("Enter");
  await expect(items.nth(1).getByText("Contour du 02/03/2018")).toBeVisible();
  await expect(items.nth(1).getByText("Source : Muséum national d’Histoire naturelle (PatriNat), via la Géoplateforme de l’IGN")).toBeVisible();

  await items.first().getByRole("button", { name: "Voir Réserve Fictive sur la carte" }).click();
  await expect(page.locator(".place-marker")).toContainText("Réserve Fictive");
  await zones.getByRole("button", { name: "Retirer le repère de la zone" }).click();
  await expect(page.locator(".place-marker")).toHaveCount(0);
});

test("une source en échec est dite, jamais lue comme « aucune zone »", async ({ page }) => {
  await services(page, new Set(["ch"]));
  const zones = await loadTrace(page);
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("alert")).toContainText("Sans réponse complète : zones de tranquillité (Suisse, Liechtenstein).");
  await expect(zones.getByRole("list", { name: "Zones traversées ou touchées" }).getByRole("listitem")).toHaveCount(4);
});

test("une zone d'un canton non affiché est signalée sans détail, jamais « aucune zone »", async ({ page }) => {
  await services(page, new Set(), [swiss(2, "Zone Vaudoise Fictive", "VD", 6.95, 46.04)]);
  const zones = await loadTrace(page);
  for (const elsewhere of ["https://apicarto.ign.fr/**", "https://data.geopf.fr/wfs/**", "https://api3.geo.admin.ch/**schiessanzeigen**"]) {
    await page.route(elsewhere, (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { features: [], results: [] } }));
  }
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("alert")).toContainText("une zone d’un canton non affiché est touchée, ouvre la carte officielle");
  await expect(zones).not.toContainText("Aucun contour trouvé");
  await expect(zones.getByRole("status")).toContainText("Couches lues : ");
  await expect(zones.getByRole("status")).toContainText("arrêtés de protection de biotope (France)");
  await expect(zones).not.toContainText("Zone Vaudoise");
  await expect(zones.getByRole("link", { name: "Carte officielle suisse des zones de tranquillité" })).toBeVisible();
});

test("au clavier sur téléphone, et la réponse disparaît avec une autre trace", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await services(page);
  const zones = await loadTrace(page);
  await zones.getByRole("button", { name: "Chercher les zones" }).press("Enter");
  await expect(zones.getByRole("list", { name: "Zones traversées ou touchées" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles({ name: "autre.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(GPX.replace("frontière", "deux")) });
  await expect(page.getByRole("list", { name: "Zones traversées ou touchées" })).toHaveCount(0);
});

test("liste vide : les couches interrogées sont nommées, sans dire que l'accès est libre", async ({ page }) => {
  await services(page);
  const zones = await loadTrace(page);
  for (const all of ["https://apicarto.ign.fr/**", "https://data.geopf.fr/wfs/**", "https://api3.geo.admin.ch/**"]) {
    await page.route(all, (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { features: [], results: [] } }));
  }
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("status")).toContainText("Aucun contour trouvé dans les couches interrogées (");
  await expect(zones.getByRole("status")).toContainText("arrêtés de protection de biotope (France)");
  await expect(zones.getByRole("status")).toContainText("Ça ne veut pas dire que l’accès est libre, ni qu’aucune règle ne s’applique.");
});

test("liste vide et une couche en panne : la couche manquante n'est pas comptée comme lue", async ({ page }) => {
  await services(page);
  const zones = await loadTrace(page);
  const headers = { "access-control-allow-origin": "*" };
  for (const all of ["https://apicarto.ign.fr/**", "https://data.geopf.fr/wfs/**", "https://api3.geo.admin.ch/**"]) {
    await page.route(all, (route) => (route.request().url().includes("patrinat_apb") ? route.fulfill({ headers, status: 500, json: {} }) : route.fulfill({ headers, json: { features: [], results: [] } })));
  }
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  await expect(zones.getByRole("alert")).toContainText("arrêtés de protection de biotope (France)");
  await expect(zones.getByRole("status")).toContainText("Aucun contour trouvé");
  await expect(zones.getByRole("status")).not.toContainText("biotope");
});

test("au Vorarlberg : période recopiée, source, décision et licence", async ({ page }) => {
  await services(page);
  await page.route("**/api/zones/vorarlberg", (route) => route.fulfill({ json: { features: [{
    id: "wildruhezone.1", geometry: square(10.01, 47.1),
    properties: { name: "Muttwald Fictif", befristet_: "01.11.", befristet1: "30.04.", bescheid_d: "12.02.2018", zahl: "X-1" },
  }] } }));
  await openMap(page);
  const trace = GPX.replace('lat="46.00123" lon="6.90123"', 'lat="47.099" lon="10.009"').replace('lat="46.04" lon="6.95"', 'lat="47.101" lon="10.011"');
  await page.locator('input[type="file"]').first().setInputFiles({ name: "vorarlberg.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(trace) });
  await page.getByRole("button", { name: "Zones protégées" }).click();
  const zones = page.getByRole("region", { name: "Zones protégées" });
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  const item = zones.getByRole("listitem").filter({ hasText: "Muttwald Fictif" });
  await expect(item.getByText("Période, recopiée de la source : 01.11. – 30.04.")).toBeVisible();
  await item.locator("summary").click();
  await expect(item.getByText("Source : Land Vorarlberg, CC BY 4.0")).toBeVisible();
  await expect(item.getByText("Décision du 12.02.2018")).toBeVisible();
  await expect(item.getByRole("link", { name: "Licence CC BY 4.0 (Vorarlberg)" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by/4.0/deed.fr");
});

const spanish = (id: string, name: string, designation: string, community: string, extra = {}) => ({ id, name, designation, community, geometry: square(0.0, 42.65), ...extra });
const spanishFile = {
  dataDate: "décembre 2025", prepared: "2026-12-28", tolerance: 20,
  zones: [
    spanish("ES1", "Parc Fictif d’Aragon", "Parque Nacional", "Aragón"),
    spanish("ES2", "Réserve Fictive de Navarre", "Reserva Natural", "Navarra", { declared: { url: "https://www.lexnavarra.navarra.es/detalle.asp?r=1", date: "2009-05-08" } }),
    spanish("ES3", "Cap Fictif", "Reserva Natural Integral", "Cataluña"),
    spanish("ES4", "Cap Fictif", "Reserva Natural Parcial", "Cataluña"),
  ],
};
const UNDER_LIST = "Dans ces espaces, le bivouac, les chiens, l’accès en voiture, l’escalade ou le ski de randonnée peuvent être limités ou interdits, parfois à certaines dates. AlpiSafe n’a pas ces règles : vérifie-les avant de partir.";
const REVISED = "Ce texte a pu être modifié depuis, et les règles peuvent être dans d’autres textes.";

async function loadSpanishTrace(page: Page, file: "served" | "missing" | "offline", south = 42.649) {
  await services(page);
  const headers = { "access-control-allow-origin": "*" };
  for (const elsewhere of ["https://apicarto.ign.fr/**", "https://data.geopf.fr/wfs/**"]) {
    await page.route(elsewhere, (route) => route.fulfill({ headers, json: { type: "FeatureCollection", features: [] } }));
  }
  await page.route("**/zones/pyrenees-espagne.json", (route) =>
    file === "served" ? route.fulfill({ json: spanishFile }) : file === "offline" ? route.abort("internetdisconnected") : route.fulfill({ status: 404, body: "" }),
  );
  await openMap(page);
  const trace = GPX.replace('lat="46.00123" lon="6.90123"', `lat="${south}" lon="-0.001"`).replace('lat="46.04" lon="6.95"', 'lat="42.651" lon="0.001"');
  await page.locator('input[type="file"]').first().setInputFiles({ name: "ordesa.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(trace) });
  await page.getByRole("button", { name: "Zones protégées" }).click();
  const zones = page.getByRole("region", { name: "Zones protégées" });
  await zones.getByRole("button", { name: "Chercher les zones" }).click();
  return zones;
}

test("dans les Pyrénées espagnoles : appellation, règles absentes dites, tolérance, dates et licence", async ({ page }) => {
  const zones = await loadSpanishTrace(page, "served");
  const item = zones.getByRole("listitem").filter({ hasText: "Parc Fictif d’Aragon" });
  await expect(item).toContainText("Parc (Espagne)");
  await expect(item.getByText("Statut : Parque Nacional")).toBeVisible();
  await expect(item.getByText("Les règles d’accès ne sont pas dans ces données : demande au gestionnaire de l’espace.")).toBeVisible();
  await expect(zones.getByText(UNDER_LIST)).toHaveCount(1);
  await item.locator("summary").click();
  await expect(item.getByText("Espaces déclarés jusqu’à décembre 2025")).toBeVisible();
  await expect(item.getByText("Contour simplifié par AlpiSafe, à 20 m près. La précision du contour d’origine n’est pas donnée : près d’un bord, ne conclus ni que tu es dedans ni que tu es dehors. Fichier préparé le 28/12/2026.")).toBeVisible();
  await expect(item.getByRole("link", { name: "Licence CC BY 4.0 (Espagne)" })).toBeVisible();
  await expect(item.getByRole("link", { name: "Page du jeu de données" })).toHaveAttribute("href", /miteco\.gob\.es/);
  await expect(item).not.toContainText(REVISED);
  await expect(zones).not.toContainText("elle n’a pas été examinée");
});

test("en Navarre : texte de déclaration, sa limite et la mention d’IDENA ; homonymes distincts", async ({ page }) => {
  const zones = await loadSpanishTrace(page, "served");
  const item = zones.getByRole("listitem").filter({ hasText: "Réserve Fictive de Navarre" });
  await expect(item.getByRole("link", { name: "Texte de déclaration" })).toHaveAttribute("href", "https://www.lexnavarra.navarra.es/detalle.asp?r=1");
  await item.locator("summary").click();
  await expect(item.getByText(REVISED)).toBeVisible();
  await expect(item.getByText("Lien vers le texte de déclaration relevé dans IDENA (Gouvernement de Navarre, CC BY 4.0), donnée du 08/05/2009.")).toBeVisible();
  for (const designation of ["Integral", "Parcial"]) {
    await expect(zones.getByRole("button", { name: `Voir Cap Fictif, Reserva Natural ${designation} sur la carte` })).toHaveCount(1);
    await expect(zones.locator(`summary[aria-label="Détail et source : Cap Fictif, Reserva Natural ${designation}"]`)).toHaveCount(1);
  }
});

test("trace qui passe sous le 42e parallèle : la partie non examinée est dite", async ({ page }) => {
  const zones = await loadSpanishTrace(page, "served", 41.95);
  await expect(zones).toContainText("Une partie de ton tracé est au sud du 42e parallèle ou à l’ouest de la Navarre : pour l’Espagne, elle n’a pas été examinée.");
});

for (const [file, cas] of [["missing", "qui ne charge pas"], ["offline", "hors ligne"]] as const) {
  test(`fichier d’Espagne ${cas} : dit, jamais « aucune zone »`, async ({ page }) => {
    const zones = await loadSpanishTrace(page, file);
    await expect(zones.getByRole("alert")).toContainText("Sans réponse complète : parcs, réserves, monuments et sites naturels (Pyrénées espagnoles).");
    await expect(zones.getByRole("status")).not.toContainText("Pyrénées espagnoles");
  });
}
