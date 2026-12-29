import type { Page } from "@playwright/test";
import { expect, test } from "./support";

const place = { kind: "lieu", name: "Col Fictif", where: "", lat: 45.38, lng: 6.83, zoom: 11, source: "ign", url: null };
const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="45.0458" lon="6.405"><ele>1500</ele></trkpt><trkpt lat="45.05" lon="6.41"><ele>1600</ele></trkpt></trkseg></trk></gpx>`;
const model = { name: "Modèle fictif", activity: "", season: "toute", duration: "", labels: ["Lampe fictive", "Gourde fictive"] };

/** Une sortie posée dans la base de l'appareil, puis ouverte à l'étape Organisation. */
async function seed(page: Page, extra: Record<string, unknown> = {}) {
  await page.goto("/fr/preparer");
  await expect(page.getByText("Aucun lieu choisi.")).toBeVisible();
  await page.evaluate((outing) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open("alpisafe", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sorties", { keyPath: "id" });
    request.onsuccess = () => {
      const transaction = request.result.transaction("sorties", "readwrite");
      transaction.objectStore("sorties").put(outing);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  }), { version: 1, id: "posee", savedAt: "2026-11-02T10:00:00.000Z", title: "Sortie fictive", prep: { place }, ...extra });
  await page.goto("/fr/preparer/organisation?sortie=posee");
}

const kit = (page: Page) => page.locator(".prep-kit:not(.prep-group)");
const openKit = (page: Page) => page.locator(".prep-kit:not(.prep-group) > summary").click();
const fold = (page: Page, title: string) => kit(page).locator("details.prep-sub", { has: page.locator("summary", { hasText: title }) });
const openFold = (page: Page, title: string) => fold(page, title).locator("> summary").click();
const addPerson = async (page: Page, name: string) => {
  await page.getByLabel("Prénom").fill(name);
  await page.getByRole("button", { name: "Ajouter", exact: true }).click();
};
const piece = (page: Page, label: string, person: string) => kit(page).getByRole("group", { name: `${label} : ${person}` });
const checklist = (page: Page) => kit(page).getByRole("list", { name: "Lignes de la checklist" }).getByRole("listitem");
const saved = (page: Page) => expect(page.getByText(/^Gardée sur cet appareil/).first()).toBeVisible();
const weigh = async (page: Page, name: string, grams: string) => {
  const pack = fold(page, "Sac et poids");
  await pack.getByLabel("Objet", { exact: true }).fill(name);
  await pack.getByLabel("Poids d’un objet, en grammes").fill(grams);
  await pack.getByRole("button", { name: "Ajouter au sac", exact: true }).first().click();
};

test("matériel replié, puis modèle, poids et déclaration gardés après rechargement", async ({ page, network }) => {
  await page.addInitScript((value) => localStorage.setItem("alpisafe.modeles-checklist", value), JSON.stringify([model]));
  await seed(page);
  await expect(kit(page).locator("> summary")).toContainText("aucune ligne");
  await expect(kit(page).getByRole("button", { name: "Ajouter une ligne" })).toBeHidden();

  await addPerson(page, "Sam Fictif");
  await openKit(page);
  await kit(page).getByText("Mes modèles (1)").click();
  await kit(page).getByLabel("Modèle à reprendre").selectOption("Modèle fictif");
  await kit(page).getByRole("button", { name: "Reprendre ce modèle" }).click();
  await expect(checklist(page)).toHaveCount(2);
  await checklist(page).filter({ hasText: "Lampe fictive" }).getByRole("checkbox").check();
  await expect(kit(page).locator("> summary")).toContainText("1 coché sur 2");

  await expect(fold(page, "Sac et poids")).not.toHaveAttribute("open", "");
  await openFold(page, "Sac et poids");
  await weigh(page, "Corde fictive", "3100");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("Pesé : 3,1 kg");

  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  await piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré").check();
  await expect(fold(page, "DVA, pelle, sonde")).toContainText("AlpiSafe ne contrôle ni les DVA ni le matériel");
  // Ce qui se dit d'une personne est un compte de saisie, rien d'autre.
  await expect(fold(page, "DVA, pelle, sonde").getByTestId("person-card").locator(".party-head .hint")).toHaveText("1 sur 3 renseigné");
  await saved(page);

  await page.reload();
  await openKit(page);
  await expect(checklist(page)).toHaveCount(2);
  await openFold(page, "Sac et poids");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("Pesé : 3,1 kg");
  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Déclaré")).toBeChecked();

  // Retirer puis réajouter une personne ne ressuscite pas sa déclaration.
  await page.getByRole("button", { name: "Retirer Sam Fictif" }).click();
  await expect(fold(page, "DVA, pelle, sonde")).toContainText("Ajoute les prénoms dans « Le groupe »");
  await addPerson(page, "Sam Fictif");
  await expect(piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non renseigné")).toBeChecked();
  expect(network.requests.filter((r) => r.method !== "GET")).toEqual([]);
});

test("le rappel s'ajoute à la liste écrite à la main, pas à une seconde", async ({ page }) => {
  await seed(page);
  await openKit(page);
  await kit(page).getByLabel("Ce que tu emportes").fill("Ligne fictive");
  await kit(page).getByRole("button", { name: "Ajouter une ligne" }).click();
  await openFold(page, "Rappel par activité et saison");
  await fold(page, "Rappel par activité et saison").getByRole("button", { name: "Ajouter à ma checklist" }).click();
  const lines = await fold(page, "Rappel par activité et saison").getByRole("list", { name: "Lignes du rappel" }).getByRole("listitem").count();
  await expect(checklist(page)).toHaveCount(lines + 1);
  await expect(checklist(page).first()).toContainText("Ligne fictive");
  await expect(kit(page).locator("> summary")).toContainText(`0 coché sur ${lines + 1}`);

  // Une seconde fois, rien ne manque : la sortie n'est pas réécrite.
  await saved(page);
  const stamp = () => page.evaluate(() => new Promise<string>((resolve) => {
    indexedDB.open("alpisafe").onsuccess = (event) => {
      const get = (event.target as IDBOpenDBRequest).result.transaction("sorties").objectStore("sorties").get("posee");
      get.onsuccess = () => resolve(get.result.savedAt);
    };
  }));
  const before = await stamp();
  await fold(page, "Rappel par activité et saison").getByRole("button", { name: "Ajouter à ma checklist" }).click();
  await page.waitForTimeout(1200);
  expect(await stamp()).toBe(before);
});

test("sans activité, le rappel demande l'activité ; une période donne sa saison", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-07-15T12:00:00"));
  await seed(page, { prep: { place, period: { from: "2027-01-09", to: "2027-01-17" } } });
  await openKit(page);
  await openFold(page, "Rappel par activité et saison");
  const reminder = fold(page, "Rappel par activité et saison");
  await expect(reminder.getByLabel("Saison du rappel")).toHaveValue("hiver");
  await expect(reminder).toContainText("Saison d’après la date de ta sortie. Activité non connue : choisis-la pour voir ses lignes.");
  await expect(reminder).not.toContainText("Choisies d’après ta sortie");
});

test("la déclaration retire la coche « J'ai vérifié »", async ({ page }) => {
  await seed(page, { details: { participants: ["Sam Fictif"] } });
  const steps = page.getByRole("navigation", { name: "Étapes de la préparation" });
  const check = page.getByRole("checkbox", { name: "Organisation : j’ai vérifié" });
  await steps.getByRole("link", { name: /^Relire/ }).click();
  await check.check();
  await steps.getByRole("link", { name: /^Organisation/ }).click();
  await openKit(page);
  await openFold(page, "DVA, pelle, sonde");
  await piece(page, "Contrôle du DVA effectué", "Sam Fictif").getByLabel("Non fait").check();
  await steps.getByRole("link", { name: /^Relire/ }).click();
  await expect(check).not.toBeChecked();
});

test("changer de sortie sans recharger ne garde rien du bloc précédent", async ({ page }) => {
  await seed(page, { id: "autre", checklist: [{ label: "Ligne de l'autre sortie", done: false }] });
  await seed(page, { checklist: [{ label: "Ligne de la première", done: false }] });
  await openKit(page);
  await openFold(page, "Sac et poids");
  await fold(page, "Sac et poids").getByLabel("Objet", { exact: true }).fill("Saisie en cours");
  await page.evaluate(() => history.pushState(null, "", "/fr/preparer/organisation?sortie=autre"));
  await expect(kit(page).locator("> summary")).toContainText("0 coché sur 1");
  await expect(kit(page)).not.toHaveAttribute("open", "");
  await openKit(page);
  await expect(checklist(page)).toHaveText([/Ligne de l'autre sortie/]);
  await openFold(page, "Sac et poids");
  await expect(fold(page, "Sac et poids").getByLabel("Objet", { exact: true })).toHaveValue("");
});

test.describe("le code du bloc ne se charge pas", () => {
  test.use({ serviceWorkers: "block" });
  test("le bloc le dit, le reste de l'étape marche", async ({ page }) => {
    let aborted = 0;
    await page.route("**/_next/static/**/*.js", async (route) => {
      const response = await route.fetch();
      if (!(await response.text()).includes("prep-sub")) return route.fulfill({ response });
      aborted += 1;
      return route.abort();
    });
    await seed(page);
    await openKit(page);
    await expect(kit(page).getByRole("alert")).toContainText("Ce bloc n’a pas pu être chargé");
    expect(aborted).toBeGreaterThan(0);
    await addPerson(page, "Sam Fictif");
    await expect(page.getByRole("button", { name: "Retirer Sam Fictif" })).toBeVisible();
  });
});

const old = {
  prep: null,
  main: { fileName: "fictive.gpx", demo: false, text: gpx },
  details: { area: "Secteur fictif", date: "2026-12-31", days: "1", participants: ["Alix Fictif"], checks: { "Alix Fictif": { sonde: "non-fait" } } },
  checklist: [{ label: "Frontale fictive", done: true }],
  pack: [{ name: "Gourde fictive", weight: { grams: 500, basis: "estime" }, count: 2 }],
};

test("une sortie enregistrée depuis l'ancienne carte s'ouvre avec son matériel", async ({ page }) => {
  await seed(page, old);
  await openKit(page);
  await expect(checklist(page)).toHaveCount(1);
  await expect(checklist(page).getByRole("checkbox")).toBeChecked();
  await openFold(page, "Sac et poids");
  await expect(kit(page).getByTestId("pack-totals")).toHaveText("estimé : 1,0 kg");
  await openFold(page, "DVA, pelle, sonde");
  await expect(piece(page, "Sonde emportée", "Alix Fictif").getByLabel("Non fait")).toBeChecked();
});

test("la fiche des sorties hors ligne reprend ce qui est saisi dans Préparer", async ({ page }) => {
  await seed(page, old);
  await openKit(page);
  await openFold(page, "Sac et poids");
  await weigh(page, "Corde fictive", "3100");
  await openFold(page, "DVA, pelle, sonde");
  await piece(page, "Pelle emportée", "Alix Fictif").getByLabel("Déclaré").check();
  await saved(page);
  await page.goto("/fr/hors-ligne");
  await page.getByRole("button", { name: "Voir la fiche" }).click();
  const sheet = page.frameLocator("iframe");
  await expect(sheet.locator("body")).toContainText("Frontale fictive");
  await expect(sheet.locator("body")).toContainText("Corde fictive");
  await expect(sheet.locator("body")).toContainText("pelle : déclarée");
  await expect(sheet.locator("body")).not.toContainText("Alix Fictif");
});

test("qui porte quoi : noté sur la ligne, lu par personne, retiré avec le prénom", async ({ page }) => {
  await seed(page, { details: { participants: ["Sam Fictif", "Lou Fictive"] }, checklist: [{ label: "Corde fictive", done: false }, { label: "Réchaud fictif", done: false }] });
  await openKit(page);
  const rope = checklist(page).filter({ hasText: "Corde fictive" });
  await rope.locator(".prep-holders > summary").click();
  await rope.getByRole("checkbox", { name: "Lou Fictive" }).check();
  await expect(rope.locator(".prep-holders > summary")).toHaveText("porté par Lou Fictive");
  await openFold(page, "Qui porte quoi");
  const carried = fold(page, "Qui porte quoi");
  await expect(carried.locator("dl > div").filter({ hasText: "Lou Fictive" }).locator("dd")).toHaveText("Corde fictive");
  await expect(carried.locator("dl > div").filter({ hasText: "Sam Fictif" }).locator("dd")).toHaveText("rien de noté");
  await expect(carried).toContainText("Sans porteur noté : 1 ligne.");
  await saved(page);

  await page.reload();
  await openKit(page);
  await expect(rope.locator(".prep-holders > summary")).toHaveText("porté par Lou Fictive");
  await page.getByRole("button", { name: "Retirer Lou Fictive" }).click();
  await addPerson(page, "Lou Fictive");
  await expect(rope.locator(".prep-holders > summary")).toHaveText("noter qui le porte");
});

test("mon matériel garde deux dates et donne l’ancienneté, sans jugement", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-29T12:00:00"));
  await page.addInitScript(() => { if (!localStorage.getItem("alpisafe.materiel")) localStorage.setItem("alpisafe.materiel", '[{"name":"DVA fictif","weight":null}]'); });
  await seed(page);
  await openKit(page);
  await openFold(page, "Sac et poids");
  const pack = fold(page, "Sac et poids");
  await pack.getByText("Mon matériel (1)").click();
  await pack.getByLabel("Objet de mon matériel").selectOption("DVA fictif");
  await pack.getByLabel("Mise en service").fill("2023-03-12");
  await expect(pack).toContainText("il y a 3 ans et 9 mois");
  await expect(pack).toContainText("lis la notice du fabricant");
  await expect(pack).not.toContainText(/périmé|valable|en bon état/i);

  await page.reload();
  await openKit(page);
  await openFold(page, "Sac et poids");
  await pack.getByText("Mon matériel (1)").click();
  await pack.getByLabel("Objet de mon matériel").selectOption("DVA fictif");
  await expect(pack.getByLabel("Mise en service")).toHaveValue("2023-03-12");
});

test("« Relire » compte ce qui reste à faire sur le matériel, sans prénom", async ({ page }) => {
  await seed(page, {
    rating: { activity: "ski", scale: "", grade: "", source: "", year: "" },
    details: { participants: ["Sam Fictif", "Lou Fictive"] },
    checklist: [{ label: "Corde fictive", done: false, holders: ["Lou Fictive"] }, { label: "Réchaud fictif", done: false }],
  });
  await page.getByRole("navigation", { name: "Étapes de la préparation" }).getByRole("link", { name: /^Relire/ }).click();
  await expect(page.getByText("AlpiSafe ne le vérifie pas.")).toBeVisible();
  await expect(page.getByText("Checklist : 2 lignes non cochées. 1 ligne sans porteur noté. DVA non déclaré pour 2 personnes sur 2.")).toBeVisible();
});

/** Même empreinte que `trackKey` : le terrain gardé ne vaut que pour sa trace. */
const keyOf = (text: string) => {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return `${text.length.toString(36)}-${(hash >>> 0).toString(36)}`;
};
const glacierRead = {
  track: keyOf(gpx), readAt: 1_790_000_000_000,
  slopes: { status: "failed" },
  glaciers: { asked: ["ign"], failed: [], truncated: false, border: [], uncovered: [], uncoveredM: 0, uncoveredTotal: 0, crossed: [{ fromM: 100, toM: 300, name: "Glacier fictif", source: "ign", year: 2024 }], crossedTotal: 1 },
  bulletin: null,
};
const skiing = { rating: { activity: "ski", scale: "", grade: "", source: "", year: "" }, main: { fileName: "f.gpx", text: gpx, demo: false } };
const openReminder = async (page: Page) => {
  await openKit(page);
  await openFold(page, "Rappel par activité et saison");
  return fold(page, "Rappel par activité et saison");
};

test("les cases du rappel restent à leur sortie ; une autre part de cases vides", async ({ page }) => {
  await seed(page);
  let reminder = await openReminder(page);
  await reminder.getByRole("checkbox", { name: "Frontale, piles vérifiées" }).check();
  await page.reload();
  reminder = await openReminder(page);
  await expect(reminder.getByRole("checkbox", { name: "Frontale, piles vérifiées" })).toBeChecked();

  await seed(page, { id: "autre" });
  await page.goto("/fr/preparer/organisation?sortie=autre");
  reminder = await openReminder(page);
  await expect(reminder.getByRole("checkbox", { name: "Frontale, piles vérifiées" })).not.toBeChecked();
});

test("glacier lu : les lignes de glacier, la corde du reste et la source du mémento", async ({ page }) => {
  await seed(page, { ...skiing, prep: { place, relief: glacierRead } });
  const reminder = await openReminder(page);
  await expect(reminder).toContainText("Un glacier est lu sous ta trace");
  await expect(reminder).toContainText("d’après le mémento de La Chamoniarde (sans date), liste donnée pour un stage encadré");
  await expect(reminder).toContainText("Le secours en crevasse s’apprend avant, avec une personne formée.");
  await expect(reminder.getByRole("link", { name: /La Chamoniarde/ })).toHaveAttribute("href", "https://www.chamoniarde.com/images/files/MEMENTO-ecran-8mega.pdf");
  await expect(reminder.getByRole("checkbox", { name: "Corde de 40 à 60 m pour le glacier, une par cordée" })).toBeVisible();
});

test("glacier non lu : le dire, sans conclure qu’il n’y en a pas", async ({ page }) => {
  await seed(page, skiing);
  const reminder = await openReminder(page);
  await expect(reminder).toContainText("La traversée d’un glacier n’est pas lue");
  await expect(reminder).toContainText("Cela ne veut pas dire qu’il n’y en a pas.");
  await expect(reminder.getByRole("link", { name: /La Chamoniarde/ })).toHaveCount(0);
});
