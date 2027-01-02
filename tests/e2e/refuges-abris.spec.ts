import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, settled, test } from "./support";

/** Le catalogue publié est lu tel quel : il est servi par le site, aucun service tiers n'entre en jeu. */
const GOUTER = { id: "rfa813d3e9000", name: "Refuge du Goûter" };

const view = (page: Page) => page.locator(".catalogue");
const rows = (page: Page) => page.locator(".catalogue-list li button");
const search = (page: Page) => page.getByRole("searchbox", { name: "Chercher un refuge ou un abri" });
const row = (page: Page, name: string) => rows(page).filter({ hasText: name }).first();
const title = (page: Page, name: string) => page.getByRole("heading", { level: 2, name });

async function open(page: Page, address = "/fr/refuges") {
  await page.goto(address);
  await expect(view(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
  await expect(page.getByText("Chargement du catalogue…")).toHaveCount(0);
}

test("l'onglet mène à la page, qui le signale et dit qu'un abri n'est pas garanti", async ({ page }) => {
  await page.goto("/fr/sources");
  const nav = page.getByRole("navigation", { name: "Navigation principale" });
  await nav.getByRole("link", { name: "Refuges & Abris" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(nav.locator('[aria-current="page"]')).toHaveText("Refuges & Abris");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Refuges & Abris");
  await expect(page.getByText("n’est jamais une solution de secours garantie")).toBeVisible();
  await expect(page.getByText(/© les contributeurs d’OpenStreetMap, ODbL, données du/)).toBeVisible();
});

test("la liste suit la carte, trente lignes puis la suite ; une recherche porte sur tout le catalogue", async ({ page }) => {
  await open(page);
  await expect(page.getByText(/dans la partie visible de la carte, les plus proches de son centre d’abord/)).toBeVisible();
  await expect(rows(page)).toHaveCount(30);
  await page.getByRole("button", { name: "Afficher la suite" }).click();
  await expect(rows(page)).toHaveCount(60);
  await search(page).fill("gouter");
  await expect(page.getByText(/dans tout le catalogue/)).toBeVisible();
  await expect(page.getByText(/les plus proches de son centre/)).toHaveCount(0);
  await expect(row(page, GOUTER.name)).toBeVisible();
  // Avec une recherche, la liste reste par nom, où que soit la carte.
  await search(page).fill("refuge");
  await expect(rows(page)).toHaveCount(30);
  const names = await rows(page).locator("strong").allTextContents();
  const sortName = (name: string) => name.replace(/^[^\p{L}\p{N}]+/u, "");
  expect(names).toEqual([...names].sort((a, b) => sortName(a).localeCompare(sortName(b), "fr")));
  await search(page).fill("zzzz introuvable");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Ce n’est pas la preuve")).toBeVisible();
});

test("les écartées faute d'altitude forment leur propre phrase", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await page.getByRole("textbox", { name: "Altitude minimale (m)" }).fill("1000");
  await expect(page.getByRole("status").filter({ hasText: "dans la partie visible" })).toHaveText(/d’abord\. [\d\s]+ écartées? faute d’altitude connue\.$/);
});

test("filtre par pays ; les états inconnus sont dits, sans filtre qui viderait la carte", async ({ page }) => {
  await open(page);
  await search(page).fill("refuge");
  await page.getByRole("button", { name: /^Filtres/ }).click();
  await page.getByRole("combobox", { name: "Pays" }).selectOption("AD");
  await expect(rows(page).first()).toContainText("Andorre");
  for (const text of await rows(page).allTextContents()) expect(text).toContain("Andorre");
  await expect(page.getByText("Information inconnue aujourd’hui pour toutes les structures")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Ouverture" })).toHaveCount(0);
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  await expect(page.getByRole("combobox", { name: "Pays" })).toHaveValue("");
});

test("filtres : case carrée, vide tant qu'elle n'est pas cochée, avec une coche ensuite", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: /^Filtres/ }).click();
  const shape = (box: ReturnType<Page["locator"]>) => box.evaluate((node) => {
    const { width, height } = node.getBoundingClientRect();
    return { square: Math.abs(width - height) < 1, corner: parseFloat(getComputedStyle(node).borderTopLeftRadius) < 8, mark: getComputedStyle(node, "::after").content !== "none" };
  });
  for (const name of ["Refuge", "Bivouac", "Local d’hiver signalé"]) {
    const box = page.getByRole("checkbox", { name, exact: true });
    // Vide, la case ne porte aucun point : elle ne se lit pas comme déjà cochée.
    expect(await shape(box), name).toEqual({ square: true, corner: true, mark: false });
    await box.focus();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked();
    expect(await shape(box), name).toEqual({ square: true, corner: true, mark: true });
  }
});

test("fiche ouverte depuis la liste : six états, source et date ; retour à la ligne, et « précédent » respecté", async ({ page }) => {
  await open(page);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  await expect(page).toHaveURL(new RegExp(`\\?fiche=${GOUTER.id}$`));
  await expect(title(page, GOUTER.name)).toBeFocused();
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.locator(".sheet-state h4")).toHaveText(["Ouverture", "Gardiennage", "Présence du gardien", "Espace hiver", "Accès", "Réservation"]);
  await expect(sheet).toContainText("Dernière information : Obligatoire, OpenStreetMap, fiche modifiée le");
  await expect(sheet).not.toContainText("confirmé le");
  await expect(sheet).toContainText("Aucune confirmation datée.");
  await expect(sheet.getByRole("link", { name: "OpenStreetMap" })).toHaveAttribute("href", /^https:\/\/www\.openstreetmap\.org\//);
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(row(page, GOUTER.name)).toBeFocused();

  await row(page, GOUTER.name).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
  await page.goBack();
  await expect(title(page, GOUTER.name)).toHaveCount(0);
  await expect(search(page)).toHaveValue("gouter");
  await page.goForward();
  await expect(title(page, GOUTER.name)).toBeVisible();
});

test("fiche ouverte par son adresse, puis un point touché sur la carte la rouvre", async ({ page }) => {
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(title(page, GOUTER.name)).toBeFocused();
  await expect(page.getByRole("img", { name: `Repère : ${GOUTER.name}` })).toBeVisible();
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(view(page)).toHaveAttribute("data-zoom", "13.00");
  // La carte est restée sur le refuge : son point est au milieu.
  await page.locator(".catalogue-map").scrollIntoViewIfNeeded();
  const canvas = page.locator(".catalogue-map canvas");
  await expect(async () => {
    await canvas.click();
    await expect(page).toHaveURL(/\?fiche=r/, { timeout: 1000 });
  }).toPass({ timeout: 20_000 });
});

test("fiche ouverte par son adresse : toucher la carte n'empile rien, « Revenir à la liste » y revient", async ({ page }) => {
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(title(page, GOUTER.name)).toBeFocused();
  await expect(view(page)).toHaveAttribute("data-zoom", "13.00");
  await page.evaluate(() => {
    const moves: string[] = [];
    Object.assign(window, { moves });
    for (const name of ["pushState", "replaceState"] as const) {
      const real = history[name].bind(history);
      history[name] = (data, unused, url) => {
        if (String(url).includes("fiche=")) moves.push(name);
        real(data, unused, url);
      };
    }
  });
  const moves = () => page.evaluate(() => (window as unknown as { moves: string[] }).moves);
  await page.locator(".catalogue-map").scrollIntoViewIfNeeded();
  const map = (await page.locator(".catalogue-map canvas").boundingBox())!;
  await expect(async () => {
    await page.mouse.click(map.x + map.width / 2, map.y + map.height / 2);
    expect((await moves()).length).toBeGreaterThan(0);
  }).toPass({ timeout: 20_000 });
  expect(new Set(await moves())).toEqual(new Set(["replaceState"]));
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
});

test("fiche ouverte par son adresse puis fermée : la liste suit la carte affichée", async ({ page }) => {
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(view(page)).toHaveAttribute("data-zoom", "13.00");
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page.getByText(/dans la partie visible de la carte/)).toBeVisible();
  await expect(row(page, GOUTER.name)).toBeFocused();
  // La carte est centrée sur ce refuge : il ouvre la liste.
  await expect(rows(page).first()).toContainText(GOUTER.name);
});

test("carte hors du catalogue : la zone est dite non couverte, pas « aucune structure »", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 45.3, longitude: 3 });
  await open(page);
  await page.getByRole("button", { name: "Autour de moi" }).click();
  await expect(page.getByText("Le catalogue ne couvre pas cette zone")).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Ce n’est pas la preuve")).toHaveCount(0);
});

test("ancienne adresse d'une fiche réunie : la nouvelle la remplace, et la fiche le dit une fois", async ({ page }) => {
  const [old, to] = ["r0a227204594b", "r56ebd27ab748"];
  const note = page.getByText("Ancienne adresse : cette fiche réunit deux saisies du même lieu.");
  await open(page, `/fr/refuges?fiche=${old}`);
  await expect(page).toHaveURL(new RegExp(`\\?fiche=${to}$`));
  await expect(title(page, "Berghaus Oberaar")).toBeFocused();
  await expect(note).toBeVisible();
  await page.getByRole("button", { name: "Revenir à la liste" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges$/);
  await expect(note).toHaveCount(0);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
  await expect(note).toHaveCount(0);
});

for (const address of ["/fr/refuges?fiche=rinconnu", "/fr/refuges?fiche=%3Cx%3E", "/fr/refuges?fiche="]) {
  test(`${address} : la fiche n'existe pas, la carte reste`, async ({ page }) => {
    await open(page, address);
    if (address.endsWith("=")) await expect(page.getByText(/dans la partie visible de la carte/)).toBeVisible();
    else await expect(title(page, "Cette fiche n’existe pas ou plus.")).toBeVisible();
    await expect(page.locator(".catalogue-map canvas")).toBeVisible();
  });
}

test("catalogue en échec : ni liste vide, puis « Réessayer »", async ({ page }) => {
  await page.route("**/data/refuges/points.json", (route) => route.abort());
  await page.goto("/fr/refuges");
  await expect(page.locator(".catalogue-panel").getByRole("alert")).toContainText("Le catalogue n’a pas pu être chargé.");
  await expect(rows(page)).toHaveCount(0);
  await expect(page.getByText("Ce n’est pas la preuve")).toHaveCount(0);
  await page.unroute("**/data/refuges/points.json");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(rows(page).first()).toBeVisible();
});

test("fiche en échec, puis « Réessayer »", async ({ page }) => {
  await page.route("**/data/refuges/N45E006.json", (route) => route.abort());
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  await expect(title(page, "La fiche n’a pas pu être chargée.")).toBeVisible();
  await page.unroute("**/data/refuges/N45E006.json");
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
});

/**
 * Deux vraies fiches du catalogue publié, modifiées à la source le 19 avril et le 3 août 2026. L'horloge est fixée :
 * sinon leurs valeurs dépasseraient leur durée de validité et le parcours changerait avec le temps.
 */
const FIELDS = [
  {
    id: "r19999f2d9de6", name: "Cabane de l'Essaure", modified: "19 avril 2026",
    lines: [
      ["Fermé à clé", "Non", "Cela ne dit pas que le lieu est ouvert."],
      ["Réservation possible", "Non", null],
      ["Nuitée", "Gratuite", "Une participation ou un don peut être demandé."],
    ],
  },
  {
    id: "r6ce9d3bc8055", name: "Tierberglihütte SAC", modified: "3 août 2026",
    lines: [
      ["Lits indiqués", "70", null],
      ["Capacité du local d’hiver", "6 places", "Cela ne dit ni quand il est ouvert ni s’il y reste de la place."],
      ["Repas", "Oui", "La source ne dit pas à quelles dates."],
      ["Chiens", "Sur demande", "Cela ne dit rien des dortoirs ni des règles autour du lieu."],
      ["Espèces", "Acceptées", null],
      ["Carte bancaire", "Oui", null],
      ["Nuitée", "Payante", null],
    ],
  },
] as const;

for (const { id, name, modified, lines } of FIELDS) {
  test(`${name} : champs lus dans la source, avec source, date et ce qu'ils ne disent pas`, async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-01T12:00:00Z"));
    await open(page, `/fr/refuges?fiche=${id}`);
    await expect(title(page, name)).toBeVisible();
    const sheet = page.getByRole("region", { name: "Voir la fiche" });
    for (const [label, value, limit] of lines) {
      const line = sheet.locator(".sheet-facts > div").filter({ has: page.locator("dt").getByText(label, { exact: true }) });
      await expect(line.locator("dd"), label).toHaveText(`${value}OpenStreetMap, fiche modifiée le ${modified}${limit ?? ""}`);
    }
    await expect(sheet.locator(".sheet-unknown")).not.toContainText(/lits|cuisine|chiens|espèces|carte|nuitée|clé/);
  });
}

test("fiche d'un refuge FFCAM : lien vers sa page de réservation, sans annoncer de places", async ({ page }) => {
  await open(page, "/fr/refuges?fiche=r9f4459826fdb");
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.getByRole("link", { name: "Voir les places et réserver (site du refuge)" })).toHaveAttribute("href", "https://refugedesecrins.ffcam.fr/reservation.html");
  await expect(sheet).toContainText("AlpiSafe ne connaît pas les places. Un refuge ouvert ne rend pas son accès praticable.");
  await expect(sheet).not.toContainText("absent de l’outil");
});

test("fiche d'un refuge : son téléphone s'appelle d'une touche, avec sa source et sa date", async ({ page }) => {
  await open(page, "/fr/refuges?fiche=rcf50ef4d7673");
  const line = page.getByRole("region", { name: "Voir la fiche" }).locator(".sheet-facts > div").filter({ hasText: "Téléphone du refuge" });
  await expect(line.getByRole("link")).toHaveAttribute("href", /^tel:\+33\d{9}$/);
  await expect(line).toContainText(/OpenStreetMap, fiche modifiée le .+Il peut avoir changé\./);
});

test("site FFCAM sans page de réservation : le lien mène au site du refuge, sans page de réservation devinée", async ({ page }) => {
  await open(page, "/fr/refuges?fiche=r449b49fbe9f6");
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.getByRole("link", { name: "Ouvrir le site du refuge" })).toHaveAttribute("href", "https://refugechatelleret.ffcam.fr/");
  await expect(sheet.getByRole("link", { name: /réserver/ })).toHaveCount(0);
});

test("organismes publics : leur fiche, leur date, et la seule case utile lue à l'ouverture", async ({ page }) => {
  const read: string[] = [];
  page.on("request", (request) => void (request.url().includes("/data/refuges-officiels/") && read.push(request.url().split("/").pop()!)));
  await open(page);
  expect(read).toEqual([]);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.getByRole("heading", { name: "Selon les organismes publics" })).toBeVisible();
  await expect(sheet.locator(".sheet-official li").filter({ hasText: "IGN, BD TOPO" })).toContainText("Confirmé par l’IGN le 25 avril 2024.");
  expect(read).toEqual(["index.json", "N45E006.json"]);
  await expect(page.locator(".catalogue-panel").getByRole("link", { name: "Licence Ouverte 2.0" })).toBeVisible();
});

test("à 1280 px : dans « Sources », le site du refuge s'aligne sur les autres liens", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, "/fr/refuges?fiche=rf48133cc8e00");
  const block = page.locator(".sheet-block").filter({ has: page.getByRole("heading", { name: "Sources", exact: true }) });
  const site = block.locator(".sheet-facts a").first();
  await expect(site).toBeVisible();
  const left = async (link: ReturnType<Page["locator"]>) => (await link.boundingBox())!.x;
  expect(Math.abs((await left(site)) - (await left(block.locator("li a").first())))).toBeLessThan(2);
});

test("organismes publics : zone sans liste, c'est dit", async ({ page }) => {
  await open(page, "/fr/refuges?fiche=r00715a808610");
  await expect(page.getByText("Aucune liste d’un organisme public n’est lue pour cette zone.")).toBeVisible();
});

test("organismes publics : lecture en échec, la fiche reste, puis « Réessayer »", async ({ page }) => {
  await page.route("**/data/refuges-officiels/index.json", (route) => route.abort());
  await open(page, `/fr/refuges?fiche=${GOUTER.id}`);
  const sheet = page.getByRole("region", { name: "Voir la fiche" });
  await expect(sheet.getByRole("alert")).toContainText("n’ont pas pu être lues");
  await expect(title(page, GOUTER.name)).toBeVisible();
  await page.unroute("**/data/refuges-officiels/index.json");
  await sheet.getByRole("button", { name: "Réessayer" }).click();
  await expect(sheet.locator(".sheet-official li").first()).toBeVisible();
});

test("au clavier : chercher, ouvrir, revenir", async ({ page }) => {
  await open(page);
  await search(page).focus();
  await page.keyboard.type("gouter");
  await row(page, GOUTER.name).focus();
  await page.keyboard.press("Enter");
  await expect(title(page, GOUTER.name)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Revenir à la liste" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(row(page, GOUTER.name)).toBeFocused();
});

test("« Autour de moi » : rien sans le bouton, puis la liste au plus près", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 45.8517, longitude: 6.8306 });
  await open(page);
  await expect(rows(page).first()).not.toContainText("à vol d’oiseau");
  await page.getByRole("button", { name: "Autour de moi" }).click();
  await expect(rows(page).first()).toContainText("à vol d’oiseau");
  await expect(page.getByText(/dans la partie visible de la carte/)).toBeVisible();
  await expect(page.getByText(/les plus proches de son centre/)).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Repère : Ta position" })).toBeVisible();
  const nearest = (await rows(page).first().locator("strong").textContent())!;
  await page.getByRole("button", { name: "Oublier ma position" }).click();
  await expect(rows(page).first()).not.toContainText("à vol d’oiseau");
  // La carte est restée sur la position : la liste part de son centre, donc du même lieu, et le dit.
  await expect(rows(page).first().locator("strong")).toHaveText(nearest);
  await expect(page.getByText(/les plus proches de son centre/)).toBeVisible();
});

test("géolocalisation refusée : c'est dit, la liste reste", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, error) =>
      error?.({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" });
  });
  await open(page);
  await page.getByRole("button", { name: "Autour de moi" }).click();
  await expect(page.getByText("Position refusée.")).toBeVisible();
  await expect(rows(page).first()).toBeVisible();
});

test("rien ne part vers un tiers pour le catalogue", async ({ page, network }) => {
  await open(page);
  await search(page).fill("gouter");
  await row(page, GOUTER.name).click();
  await expect(title(page, GOUTER.name)).toBeVisible();
  expect(network.requests.filter(({ url }) => /overpass|refuges\.info|openstreetmap\.org\/api/.test(url))).toEqual([]);
});

for (const width of [320, 375]) {
  test(`à ${width} px : rien ne déborde, cibles de 44 px, carte puis liste`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await open(page);
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    const map = (await page.locator(".catalogue-map").boundingBox())!;
    expect((await search(page).boundingBox())!.y).toBeGreaterThan(map.y + map.height - 1);
    await page.getByRole("button", { name: /^Filtres/ }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    const small = await page.locator(".catalogue :is(button, input:not([type=checkbox]), select)").evaluateAll((nodes) =>
      nodes.filter((n) => !n.closest(".maplibregl-control-container") && n.getClientRects().length && n.getBoundingClientRect().height < 44).map((n) => n.outerHTML.slice(0, 80)));
    expect(small).toEqual([]);
    // L'échelle et le bouton des sources tiennent entiers dans la carte, rien ne les recouvre.
    await page.locator(".catalogue-map").scrollIntoViewIfNeeded();
    for (const selector of [".maplibregl-ctrl-scale", ".maplibregl-ctrl-attrib-button"]) {
      await expect(async () => {
        const whole = await page.locator(`.catalogue-map ${selector}`).evaluate((element) => {
          const scale = element.classList.contains("maplibregl-ctrl-scale");
          const [box, frame] = [element.getBoundingClientRect(), element.closest(".catalogue-map")!.getBoundingClientRect()];
          const inside = box.left >= frame.left && box.right <= frame.right && box.top >= frame.top && box.bottom <= frame.bottom;
          // Les coins de la carte sont arrondis : les quatre milieux des bords doivent rester atteignables.
          const points = [[box.left + 2, box.top + box.height / 2], [box.right - 2, box.top + box.height / 2], [box.left + box.width / 2, box.top + 2], [box.left + box.width / 2, box.bottom - 2]];
          // L'échelle est un rectangle : ses quatre coins aussi doivent se voir.
          if (scale) for (const x of [box.left + 1, box.right - 1]) for (const y of [box.top + 1, box.bottom - 1]) points.push([x, y]);
          return inside && points.every(([x, y]) => element.contains(document.elementFromPoint(x, y)));
        });
        expect(whole, selector).toBe(true);
      }).toPass({ timeout: 10_000 });
    }
    await search(page).fill("gouter");
    await row(page, GOUTER.name).click();
    await expect(title(page, GOUTER.name)).toBeInViewport();
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité (${colorScheme})`, () => {
    test.use({ colorScheme });
    test("liste, filtres et fiche", async ({ page }) => {
      const check = async () => {
        await settled(page);
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      };
      await open(page);
      await page.getByRole("button", { name: /^Filtres/ }).click();
      await check();
      await search(page).fill("gouter");
      await row(page, GOUTER.name).click();
      await expect(title(page, GOUTER.name)).toBeVisible();
      await check();
    });
  });
}

for (const width of [390, 1280]) {
  test(`à ${width} px : la liste ou la fiche qui arrive ne déplace rien`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const address of ["/fr/refuges", `/fr/refuges?fiche=${GOUTER.id}`]) {
      let release = () => {};
      const held = new Promise<void>((resolve) => void (release = resolve));
      await page.route("**/data/refuges/points.json", async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(address);
      await expect(view(page)).toHaveAttribute("data-status", "ready", { timeout: 30_000 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => list.getEntries().forEach((e) => void (w.__cls += (e as PerformanceEntry & { value: number }).value))).observe({ type: "layout-shift" });
      });
      release();
      await expect(address.includes("fiche") ? title(page, GOUTER.name) : rows(page).first()).toBeVisible();
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), address).toBeLessThan(0.02);
      await page.unroute("**/data/refuges/points.json");
    }
  });
}

test("captures", async ({ page }) => {
  test.skip(!process.env.CAPTURES, "à la demande : CAPTURES=1");
  test.setTimeout(120_000);
  const folder = path.join(__dirname, "../../build/captures-refuges");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 375, 1280]) {
      await page.setViewportSize({ width, height: width === 1280 ? 800 : 740 });
      await open(page);
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${folder}/liste-${width}-${colorScheme}.png`, fullPage: true });
      await page.getByRole("button", { name: /^Filtres/ }).click();
      await page.screenshot({ path: `${folder}/filtres-${width}-${colorScheme}.png` });
      await search(page).fill("tete rousse");
      await row(page, "Refuge de Tête Rousse").click();
      await expect(title(page, "Refuge de Tête Rousse")).toBeVisible();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${folder}/fiche-${width}-${colorScheme}.png`, fullPage: true });
    }
  }
});

test("français seul : les autres langues répondent 404 et la page n'en propose aucune", async ({ page }) => {
  for (const locale of ["en", "it", "es", "de"]) expect((await page.request.get(`/${locale}/refuges`)).status(), locale).toBe(404);
  await open(page);
  await expect(page.getByRole("navigation", { name: "Langue" })).toHaveCount(0);
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
});
