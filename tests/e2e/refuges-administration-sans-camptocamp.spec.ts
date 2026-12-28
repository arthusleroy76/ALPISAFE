import type { Locator, Page, Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { frAdministration as t } from "../../src/shared/i18n/fr-refuges-administration";
import { declarationErrors } from "../../src/shared/i18n/fr-refuges-declarations";
import { expect, test } from "./support";

/**
 * Réseau gardiens allumé, Supabase et catalogue simulés : comptes, refuges et déclarations sont tous inventés,
 * rien ne part vers un vrai projet.
 */
test.use({ serviceWorkers: "block" });

const SUPABASE = "http://127.0.0.1:54321";
const ADMIN = "admin@exemple.test";
const GARDIENNE = "gardienne.fictive@exemple.test";
const [LAC, COL, ABSENT] = ["r000000000001", "r000000000002", "r00000000000f"];
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const POINTS = {
  v: 2, massifs: ["Massif fictif"], id: [LAC, COL], name: ["Refuge fictif du Lac", "Cabane fictive du Col"],
  category: [0, 1], lat: [45.1, 45.2], lng: [6.1, 6.2], altitude: [2100, 2450], countries: ["FR", "FR"], massif: [0, 0],
  aliases: {}, winterRoom: {}, missing: [], claims: {},
};

const declaration = (over: Record<string, unknown>) => ({
  id: "d1", etat: "en_attente", adresse: GARDIENNE, structure: LAC, champ: "eau", valeur: "non", role: "contributeur",
  debut: day(0), fin: null, declare_le: day(-2), confirme_le: day(-2), validite_jours: 14, ...over,
});

const line = (id: number, over: Record<string, unknown> = {}) => ({
  id, le: "2026-12-20T09:30:00+00:00", action: "declaration_ajoutee", structure: LAC, champ: "eau", valeur: "non",
  detail: {}, acteur_adresse: GARDIENNE, cible_adresse: null, ...over,
});

type Call = { name: string; args: Record<string, unknown> };
type Fake = {
  admin: boolean; calls: Call[]; errors: Record<string, string>; down: Set<string>;
  /** Réponses retenues : le parcours les libère quand il veut. */
  gates: Record<string, Promise<void>>; published: Record<string, unknown>[] | null; points: typeof POINTS; moved: Record<string, string>; catalogueDown: boolean;
  /** Ce que la base rend pour un refuge : publié en cours ou à venir, et propositions en attente. */
  declared: Record<string, unknown>[];
  pending: Record<string, unknown>[]; outdated: Record<string, unknown>[]; habilitations: Record<string, unknown>[]; journal: Record<string, unknown>[];
  requests: Record<string, unknown>[];
};

const fake = (over: Partial<Fake> = {}): Fake => ({
  admin: true, calls: [], errors: {}, down: new Set(), gates: {}, published: null, points: POINTS, moved: {}, catalogueDown: false, declared: [], pending: [], outdated: [], habilitations: [], journal: [], requests: [], ...over,
});

const json = async (route: Route, status: number, body: unknown) => {
  await new Promise((resolve) => setTimeout(resolve, 120));
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
};

async function mock(page: Page, db: Fake) {
  await page.route("**/data/refuges/points.json", (route) => (db.catalogueDown ? route.fulfill({ status: 500, body: "" }) : route.fulfill({ json: db.points })));
  await page.route("**/data/refuges/index.json", (route) => route.fulfill({ json: { cells: {}, dataDate: day(0), moved: db.moved } }));
  await page.route(`${SUPABASE}/auth/v1/logout*`, (route) => route.fulfill({ status: 204, body: "" }));
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) => json(route, 200, {
    access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "rafraichissement-factice", user: { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: ADMIN },
  }));
  await page.route(`${SUPABASE}/rest/v1/rpc/*`, async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    const args = (route.request().postDataJSON() ?? {}) as Record<string, unknown>;
    if (route.request().headers().authorization !== "Bearer jeton-factice") return json(route, 401, { code: "42501", message: "permission denied" });
    db.calls.push({ name, args });
    await db.gates[name];
    if (db.down.has(name)) return json(route, 500, { code: "XX000", message: "panne" });
    if (db.errors[name]) return json(route, 400, { code: "P0001", message: db.errors[name] });
    if (name === "refuge_mon_espace") return json(route, 200, { administrateur: db.admin, habilitations: [] });
    if (name === "refuge_admin_declarations") return json(route, 200, args.p_filtre === "perimees" ? db.outdated : db.pending);
    if (name === "refuge_mes_declarations") return json(route, 200, db.declared.filter((row) => row.structure === args.p_structure));
    if (name === "refuge_declarations_publiques") {
      const [first] = args.p_structures as string[];
      return json(route, 200, db.published ?? [declaration({ structure: first, valeur: "oui", role: "gardien" })]);
    }
    if (name === "refuge_admin_habilitations") return json(route, 200, db.habilitations);
    if (name === "refuge_admin_journal") {
      const before = (args.p_avant as number | null) ?? Infinity;
      return json(route, 200, db.journal.filter((row) => (row.id as number) < before && (!args.p_structure || row.structure === args.p_structure)).slice(0, 50));
    }
    if (name === "refuge_admin_demandes") return json(route, 200, db.requests);
    if (name === "refuge_admin_traiter_demande") db.requests = db.requests.filter((row) => row.id !== args.p_demande);
    if (name === "refuge_admin_decider") db.pending = db.pending.filter((row) => row.id !== args.p_declaration);
    if (name === "refuge_retirer_declaration") {
      db.outdated = db.outdated.filter((row) => row.id !== args.p_declaration);
      db.declared = db.declared.filter((row) => row.id !== args.p_declaration);
    }
    if (name === "refuge_admin_retirer") db.habilitations = db.habilitations.filter((row) => row.id !== args.p_habilitation);
    return json(route, 200, {});
  });
}

async function signIn(page: Page) {
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(ADMIN);
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${ADMIN}`)).toBeVisible();
}

async function open(page: Page, db: Fake, tab?: string) {
  await mock(page, db);
  await signIn(page);
  await page.goto("/fr/refuges/administration");
  await expect(page.getByRole("heading", { level: 1, name: "Administration des refuges" })).toBeVisible();
  if (tab) await page.getByRole("tab", { name: tab }).click();
  return page.getByRole("tabpanel");
}

/** Le formulaire d'habilitation est replié tant qu'on ne l'ouvre pas. */
const openGrant = (panel: Locator) => panel.getByRole("button", { name: t.grants.formTitle }).click();

/** Retient les réponses d'une fonction jusqu'à `release()`. */
function hold(db: Fake, name: string) {
  let release!: () => void;
  db.gates[name] = new Promise<void>((resolve) => (release = resolve));
  return () => {
    delete db.gates[name];
    release();
  };
}

const adminCalls = (db: Fake, name?: string) => db.calls.filter((call) => (name ? call.name === name : call.name.startsWith("refuge_admin")));
const noViolation = async (page: Page) => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

test("non connecté : un lien vers le compte, et la page servie ne dit rien", async ({ page, request }) => {
  const served = await (await request.get("/fr/refuges/administration")).text();
  for (const word of ["À valider", "Habilitations", "Journal"]) expect(served).not.toContain(word);
  const db = fake();
  await mock(page, db);
  await page.goto("/fr/refuges/administration");
  await expect(page.getByRole("link", { name: "Se connecter" })).toHaveAttribute("href", "/fr/compte");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("tab")).toHaveCount(0);
  expect(adminCalls(db)).toEqual([]);
  await noViolation(page);
});

test("compte ordinaire : « Page introuvable », aucune fonction d'administration appelée", async ({ page }) => {
  const db = fake({ admin: false });
  await mock(page, db);
  await signIn(page);
  await page.goto("/fr/refuges/administration");
  await expect(page.getByRole("heading", { level: 1, name: "Cette page n’est pas sur la carte." })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  expect(adminCalls(db)).toEqual([]);
  await noViolation(page);
});

test("onglets au clavier", async ({ page }) => {
  await open(page, fake());
  await expect(page.getByRole("tabpanel")).toContainText("Aucune proposition à valider.");
  await page.getByRole("tab", { name: "À valider" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Demandes" })).toBeFocused();
  await expect(page.getByRole("tab", { name: "Demandes" })).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Journal" })).toBeFocused();
});

test("à valider : la proposition, ce qui est publié aujourd'hui, accepter puis refuser avec un motif", async ({ page }) => {
  const db = fake({ pending: [declaration({}), declaration({ id: "d2", structure: ABSENT, champ: "information", valeur: "Passerelle retirée.", declare_le: day(-1) })] });
  const panel = await open(page, db);
  await expect(panel).toContainText("Déclaré");
  await expect(panel).toContainText("pas « Confirmé »");
  const items = panel.getByRole("article");
  await expect(items).toHaveCount(2);
  const first = items.first();
  for (const text of ["Refuge fictif du Lac", "Eau au refuge", "Pas d’eau", "Contributeur", GARDIENNE, "Publié aujourd’hui", "Eau disponible"]) {
    await expect(first).toContainText(text);
  }
  await expect(items.nth(1)).toContainText(`${ABSENT} (absent du catalogue)`);
  await noViolation(page);

  const accept = first.getByRole("button", { name: "Accepter" });
  await accept.click();
  await expect(accept).toBeDisabled();
  await expect(panel.getByRole("status")).toContainText("Proposition acceptée");
  await expect(panel.getByRole("status")).toBeFocused();
  await expect(items).toHaveCount(1);

  await items.first().getByLabel("Motif (facultatif)").fill("Déjà dit autrement.");
  await items.first().getByRole("button", { name: "Refuser" }).click();
  await expect(panel.getByRole("status")).toContainText("Proposition refusée");
  await expect(panel).toContainText("Aucune proposition à valider.");
  expect(adminCalls(db, "refuge_admin_decider").map((call) => call.args)).toEqual([
    { p_declaration: "d1", p_accepter: true, p_motif: null },
    { p_declaration: "d2", p_accepter: false, p_motif: "Déjà dit autrement." },
  ]);
});

test("à valider : « plus récente » dite, aucun succès annoncé", async ({ page }) => {
  const db = fake({ pending: [declaration({})], errors: { refuge_admin_decider: "plus_recente" } });
  const panel = await open(page, db);
  await panel.getByRole("button", { name: "Accepter" }).click();
  await expect(panel.getByRole("status")).toContainText("Une déclaration plus récente existe déjà pour ce champ.");
  await expect(panel).not.toContainText("Proposition acceptée");
  await expect(panel.getByRole("article")).toHaveCount(1);
});

const request = (over: Record<string, unknown> = {}) => ({
  id: "q1", adresse: GARDIENNE, structure: LAC, role: "gardien", message: "Je garde ce refuge fictif l’été.", demandee_le: day(-3),
  role_actuel: null, publication_directe_actuelle: null, expire_le_actuel: null, ...over,
});

test("demandes : accepter après un résumé, sans publication directe par défaut", async ({ page }) => {
  const db = fake({ requests: [request(), request({ id: "q2", structure: COL, message: null, demandee_le: day(-1) })] });
  const panel = await open(page, db, "Demandes");
  await expect(panel).toContainText("Le message ne prouve rien");
  await expect(panel).toContainText("contact public officiel");
  await expect(panel).toContainText("Aucun e-mail n’est envoyé");
  const items = panel.getByRole("article");
  await expect(items).toHaveCount(2);
  const first = items.first();
  for (const text of ["Refuge fictif du Lac", /2.100 m · FR · Massif fictif/, GARDIENNE, "Gardien", "affirmé par la personne", "Je garde ce refuge fictif l’été."]) {
    await expect(first).toContainText(text);
  }
  await expect(first).not.toContainText("Rôle actuel");
  await expect(items.nth(1)).toContainText("Aucun message.");
  await expect(first.getByLabel("Publication directe")).not.toBeChecked();
  await noViolation(page);
  const accept = first.getByRole("button", { name: "Accepter" });
  await accept.click();
  const summary = first.getByRole("group", { name: "Résumé avant d’accepter" });
  await expect(summary.getByRole("heading")).toBeFocused();
  for (const text of [GARDIENNE, "Gardien", "Refuge fictif du Lac", "Publication directe : non", "sans date de fin"]) await expect(summary).toContainText(text);
  expect(adminCalls(db, "refuge_admin_traiter_demande")).toEqual([]);
  await noViolation(page);
  await summary.getByRole("button", { name: "Modifier" }).click();
  await expect(accept).toBeFocused();
  await accept.click();
  await summary.getByRole("button", { name: "Confirmer l’acceptation" }).click();
  await expect(panel.getByRole("status")).toContainText("Demande acceptée");
  await expect(panel.getByRole("status")).toBeFocused();
  await expect(items).toHaveCount(1);
  expect(adminCalls(db, "refuge_admin_traiter_demande").map((call) => call.args)).toEqual([
    { p_demande: "q1", p_accepter: true, p_publication_directe: false, p_expire_le: null, p_motif: null },
  ]);
});

test("demandes : publication directe, fin et motif choisis ; le rôle remplacé est dit", async ({ page }) => {
  const db = fake({ requests: [request({ role: "gestionnaire", role_actuel: "gardien", publication_directe_actuelle: true })] });
  const panel = await open(page, db, "Demandes");
  const item = panel.getByRole("article");
  await expect(item).toContainText("En place : Gardien. Publication directe : oui. Jusqu’au retrait, sans date de fin. Accepter remplace tout par les choix faits ici.");
  const direct = item.getByLabel("Publication directe");
  const mark = () => direct.evaluate((box) => getComputedStyle(box, "::after").content);
  expect(await mark()).toBe("none");
  await direct.check();
  expect(await mark()).not.toBe("none");
  await item.getByLabel("Fin (facultative)").fill(day(-3));
  await item.getByRole("button", { name: "Accepter" }).click();
  await expect(panel.getByRole("status")).toContainText("La fin ne peut pas être passée.");
  await item.getByLabel("Fin (facultative)").fill(day(30));
  await expect(item).toContainText("La personne le lit, et il reste au journal.");
  await item.getByLabel("Motif (facultatif)").fill("Lien fictif vérifié.");
  await item.getByRole("button", { name: "Accepter" }).click();
  await expect(item).toContainText("Remplace : Gardien. Publication directe : oui. Jusqu’au retrait, sans date de fin.");
  await item.getByRole("button", { name: "Confirmer l’acceptation" }).click();
  await expect(panel.getByRole("status")).toContainText("Demande acceptée");
  expect(adminCalls(db, "refuge_admin_traiter_demande")[0].args).toEqual(
    { p_demande: "q1", p_accepter: true, p_publication_directe: true, p_expire_le: day(30), p_motif: "Lien fictif vérifié." });
});

test("demandes : refuser en un geste, au clavier, avec un motif contrôlé", async ({ page }) => {
  const db = fake({ requests: [request()] });
  const panel = await open(page, db, "Demandes");
  const item = panel.getByRole("article");
  await item.getByLabel("Publication directe").check();
  await item.getByLabel("Motif (facultatif)").fill("voir www.exemple.test");
  await item.getByRole("button", { name: "Refuser" }).press("Enter");
  await expect(panel.getByRole("status")).toContainText("Motif refusé");
  expect(adminCalls(db, "refuge_admin_traiter_demande")).toEqual([]);
  await item.getByLabel("Motif (facultatif)").fill("Lien non vérifié.");
  await item.getByRole("button", { name: "Refuser" }).press("Enter");
  await expect(panel.getByRole("status")).toContainText("Demande refusée : Refuge fictif du Lac");
  await expect(panel.getByRole("status")).toBeFocused();
  await expect(panel).toContainText("Aucune demande en attente.");
  expect(adminCalls(db, "refuge_admin_traiter_demande")[0].args).toEqual(
    { p_demande: "q1", p_accepter: false, p_publication_directe: false, p_expire_le: null, p_motif: "Lien non vérifié." });
});

test("demandes : déjà traitée ou compte introuvable, aucun succès annoncé et la liste relue", async ({ page }) => {
  const db = fake({ requests: [request()], errors: { refuge_admin_traiter_demande: "demande_introuvable" } });
  const panel = await open(page, db, "Demandes");
  await panel.getByRole("button", { name: "Refuser" }).click();
  await expect(panel.getByRole("status")).toContainText("Cette demande n’est plus en attente.");
  await expect(panel).not.toContainText("Demande refusée :");
  await expect.poll(() => adminCalls(db, "refuge_admin_demandes").length).toBe(2);
  db.errors.refuge_admin_traiter_demande = "compte_introuvable";
  await panel.getByRole("button", { name: "Accepter" }).click();
  await panel.getByRole("button", { name: "Confirmer l’acceptation" }).click();
  await expect(panel.getByRole("status")).toContainText("L’adresse de ce compte n’est pas confirmée, ou deux comptes l’emploient. La demande reste en attente.");
  await expect(panel).not.toContainText("Demande acceptée");
  db.errors.refuge_admin_traiter_demande = "deja_habilite";
  await panel.getByRole("button", { name: "Confirmer l’acceptation" }).click();
  await expect(panel.getByRole("status")).toContainText("a été accordée depuis la demande. La demande reste en attente");
});

test("demandes : le rôle demandé est déjà tenu : dit, et « Accepter » ne part pas", async ({ page }) => {
  const db = fake({ requests: [request({ role_actuel: "gardien" })] });
  const item = (await open(page, db, "Demandes")).getByRole("article");
  await expect(item).toContainText("A déjà ce rôle : Gardien. Publication directe : non.");
  await expect(item).not.toContainText("Accepter remplace");
  await expect(item.getByRole("button", { name: "Accepter" })).toBeDisabled();
  await expect(item.getByRole("button", { name: "Refuser" })).toBeEnabled();
});

test("demandes : pendant l'envoi, le résumé reste et dit « Envoi… »", async ({ page }) => {
  const db = fake({ requests: [request()] });
  const panel = await open(page, db, "Demandes");
  await panel.getByRole("button", { name: "Accepter" }).click();
  const release = hold(db, "refuge_admin_traiter_demande");
  await panel.getByRole("button", { name: "Confirmer l’acceptation" }).press("Enter");
  const summary = panel.getByRole("group", { name: "Résumé avant d’accepter" });
  await expect(summary.getByRole("button", { name: t.grants.sending })).toBeDisabled();
  await expect(summary.getByRole("heading")).toBeFocused();
  release();
  await expect(panel.getByRole("status")).toContainText("Demande acceptée");
  await expect(panel).toContainText("Aucune demande en attente.");
});

test("demandes : sans catalogue, « Accepter » attend et dit pourquoi", async ({ page }) => {
  const db = fake({ requests: [request()], catalogueDown: true });
  const panel = await open(page, db, "Demandes");
  const item = panel.getByRole("article");
  await expect(item).toContainText("Catalogue non lu : accepter attend le catalogue.");
  await expect(item.getByRole("button", { name: "Accepter" })).toBeDisabled();
  await expect(item.getByRole("button", { name: "Refuser" })).toBeEnabled();
});

test("demandes : 360 px sans défilement de côté, cibles de 44 px, thème sombre", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 360, height: 800 });
  const db = fake({ requests: [request({ adresse: "une.adresse.fictive.vraiment.tres.longue@exemple.test", role_actuel: "gestionnaire" })] });
  const panel = await open(page, db, "Demandes");
  await expect(panel.getByRole("article")).toBeVisible();
  for (const target of await panel.locator("button, input:not([type=checkbox]), .radm-check").all()) {
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await noViolation(page);
});

test("journal : les quatre actions des demandes, avec le rôle, le compte visé et le motif", async ({ page }) => {
  const role = { champ: null, valeur: "gardien" };
  const db = fake({ journal: [
    line(4, { action: "demande_refusee", ...role, detail: { demande: "q1", motif: "Lien non vérifié." }, acteur_adresse: ADMIN, cible_adresse: GARDIENNE }),
    line(3, { action: "demande_acceptee", ...role, acteur_adresse: ADMIN, cible_adresse: GARDIENNE }),
    line(2, { action: "demande_annulee", ...role }),
    line(1, { action: "demande_ajoutee", ...role }),
  ] });
  const panel = await open(page, db, "Journal");
  const items = panel.getByRole("article");
  for (const [rank, text] of ["Demande de rattachement refusée", "Demande de rattachement acceptée", "Demande de rattachement annulée", "Demande de rattachement envoyée"].entries()) {
    await expect(items.nth(rank)).toContainText(text);
    await expect(items.nth(rank)).toContainText("Rôle : Gardien");
  }
  await expect(items.first()).toContainText("Lien non vérifié.");
  await expect(items.first()).toContainText(GARDIENNE);
});

test("panne : dite, puis « Réessayer »", async ({ page }) => {
  const db = fake({ pending: [declaration({})], down: new Set(["refuge_admin_declarations"]) });
  const panel = await open(page, db);
  await expect(panel).toContainText(t.readFailed);
  await expect(panel).not.toContainText("Aucune proposition");
  db.down.clear();
  await panel.getByRole("button", { name: "Réessayer" }).click();
  await expect(panel.getByRole("article")).toHaveCount(1);
  await expect(panel).toBeFocused();
});

test("habilitations : plusieurs refuges accordés d'un coup, après un résumé", async ({ page }) => {
  const db = fake();
  const panel = await open(page, db, "Habilitations");
  await expect(panel).toContainText("Aucune habilitation accordée.");
  await openGrant(panel);
  const form = panel.getByRole("form", { name: "Accorder une habilitation" });
  await form.getByLabel("Adresse du compte").fill(GARDIENNE);
  await form.getByLabel("Rôle").selectOption("contributeur");
  await expect(form.getByLabel("Publication directe")).toBeDisabled();
  await expect(form).toContainText("validées avant d’être publiées");
  await form.getByLabel("Rôle").selectOption("gardien");
  await expect(form.getByLabel("Publication directe")).toBeChecked();
  await form.getByLabel("Ajouter un refuge").fill("lac");
  await form.getByRole("button", { name: /^Ajouter Refuge fictif du Lac/ }).click();
  await form.getByLabel("Ajouter un refuge").fill("col");
  await form.getByRole("button", { name: /^Ajouter Cabane fictive du Col/ }).click();
  await form.getByRole("button", { name: "Vérifier avant d’accorder" }).click();
  const summary = panel.getByRole("group", { name: "Résumé avant d’accorder" });
  for (const text of [GARDIENNE, "Gardien", "2 refuges", "Refuge fictif du Lac", "Cabane fictive du Col", "sans date de fin"]) await expect(summary).toContainText(text);
  expect(adminCalls(db, "refuge_admin_accorder")).toEqual([]);
  await noViolation(page);
  await summary.getByRole("button", { name: "Modifier" }).click();
  await expect(form.getByLabel("Adresse du compte")).toBeFocused();
  await form.getByRole("button", { name: "Enlever Cabane fictive du Col" }).click();
  await expect(form.getByLabel("Ajouter un refuge")).toBeFocused();
  await form.getByLabel("Ajouter un refuge").fill("col");
  await form.getByRole("button", { name: /^Ajouter Cabane fictive du Col/ }).click();
  await form.getByRole("button", { name: "Vérifier avant d’accorder" }).click();
  await summary.getByRole("button", { name: "Accorder", exact: true }).click();
  await expect(panel.getByRole("status").filter({ hasText: "Habilitation accordée" })).toBeFocused();
  expect(adminCalls(db, "refuge_admin_accorder").map((call) => call.args)).toEqual([
    { p_email: GARDIENNE, p_role: "gardien", p_structures: [LAC, COL], p_publication_directe: true, p_expire_le: null },
  ]);
});

test("habilitations : compte introuvable, rien n'est annoncé", async ({ page }) => {
  const db = fake({ errors: { refuge_admin_accorder: "compte_introuvable" } });
  const panel = await open(page, db, "Habilitations");
  await openGrant(panel);
  await panel.getByLabel("Adresse du compte").fill("personne@exemple.test");
  await panel.getByLabel("Ajouter un refuge").fill("lac");
  await panel.getByRole("button", { name: /^Ajouter Refuge fictif du Lac/ }).click();
  await panel.getByRole("button", { name: "Vérifier avant d’accorder" }).click();
  await panel.getByRole("button", { name: "Accorder", exact: true }).click();
  await expect(panel).toContainText("Aucun compte confirmé à cette adresse.");
  await expect(panel).not.toContainText("Habilitation accordée");
});

test("habilitations : recherche, puis retrait confirmé avec les déclarations publiées", async ({ page }) => {
  const row = (id: string, adresse: string, structure: string) => ({ id, adresse, structure, role: "gardien", publication_directe: true, expire_le: null, accordee_le: day(-30) });
  const db = fake({ habilitations: [row("h1", GARDIENNE, LAC), row("h2", "autre@exemple.test", COL)] });
  const panel = await open(page, db, "Habilitations");
  await expect(panel.getByRole("article")).toHaveCount(2);
  await panel.getByLabel("Chercher une adresse ou un refuge").fill("cabane");
  await expect(panel.getByRole("article")).toHaveCount(1);
  await panel.getByLabel("Chercher une adresse ou un refuge").fill("gardienne");
  const item = panel.getByRole("article");
  const revoke = item.getByRole("button", { name: "Retirer l’habilitation" });
  await revoke.click();
  await expect(item).toContainText("L’accès tombe aussitôt");
  await item.getByRole("button", { name: "Annuler" }).click();
  await expect(revoke).toBeFocused();
  await revoke.click();
  await item.getByLabel("Retirer aussi ses déclarations publiées").check();
  await item.getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(panel.getByRole("status").filter({ hasText: "Habilitation retirée" })).toBeFocused();
  expect(adminCalls(db, "refuge_admin_retirer").map((call) => call.args)).toEqual([{ p_habilitation: "h1", p_retirer_declarations: true }]);
});

test("à actualiser : la plus ancienne d'abord, avec son âge, et le retrait confirmé", async ({ page }) => {
  const stale = (id: string, structure: string, age: number) =>
    declaration({ id, structure, etat: "publiee", role: "gardien", debut: day(-age), declare_le: day(-age), confirme_le: day(-age) });
  const db = fake({ outdated: [stale("v1", COL, 20), stale("v2", LAC, 90)] });
  const panel = await open(page, db, "À actualiser");
  const items = panel.getByRole("article");
  await expect(items.first()).toContainText("Refuge fictif du Lac");
  await expect(items.first()).toContainText(/il y a (89|90|91) jours/);
  await noViolation(page);
  await items.first().getByRole("button", { name: "Retirer", exact: true }).click();
  await items.first().getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(panel.getByRole("status")).toContainText("Déclaration retirée");
  await expect(items).toHaveCount(1);
  expect(db.calls.filter((call) => call.name === "refuge_retirer_declaration").map((call) => call.args)).toEqual([{ p_declaration: "v2" }]);
});

test("journal : mots français, compte supprimé, suite à la demande, filtre par refuge", async ({ page }) => {
  const journal = [
    line(60, { action: "habilitation_accordee", champ: null, valeur: "gardien", acteur_adresse: null, cible_adresse: null }),
    line(59, { action: "declaration_refusee", detail: { motif: "Doublon." }, acteur_adresse: ADMIN, cible_adresse: GARDIENNE }),
    ...Array.from({ length: 58 }, (_, i) => line(58 - i, { structure: i === 57 ? COL : LAC })),
  ];
  const db = fake({ journal });
  const panel = await open(page, db, "Journal");
  const items = panel.getByRole("article");
  await expect(items).toHaveCount(50);
  for (const text of ["Habilitation accordée", "Gardien", "compte supprimé"]) await expect(items.first()).toContainText(text);
  for (const text of ["Proposition refusée", "Doublon.", GARDIENNE]) await expect(items.nth(1)).toContainText(text);
  await noViolation(page);
  await panel.getByRole("button", { name: "Voir les lignes plus anciennes" }).click();
  await expect(items).toHaveCount(60);
  await expect(panel.getByRole("button", { name: "Voir les lignes plus anciennes" })).toHaveCount(0);
  expect(adminCalls(db, "refuge_admin_journal").at(-1)!.args).toEqual({ p_structure: null, p_avant: 11 });
  await panel.getByLabel("Filtrer par refuge").fill("col");
  await panel.getByRole("button", { name: /^Voir Cabane fictive du Col/ }).click();
  await expect(items).toHaveCount(1);
  await panel.getByRole("button", { name: "Tous les refuges" }).click();
  await expect(panel.getByLabel("Filtrer par refuge")).toBeFocused();
  await expect(items).toHaveCount(50);
});

test("droit retiré en cours d'usage : l'écran redevient introuvable", async ({ page }) => {
  const db = fake({ pending: [declaration({})] });
  const panel = await open(page, db);
  await expect(panel.getByRole("article")).toHaveCount(1);
  db.errors.refuge_admin_decider = "refuge_reserve";
  await panel.getByRole("button", { name: "Accepter" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Cette page n’est pas sur la carte." })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
});

test("« Accepter » attend la relecture du publié après une décision, même si une réponse tarde", async ({ page }) => {
  const db = fake({ pending: [declaration({}), declaration({ id: "d2", structure: COL })] });
  const release = hold(db, "refuge_declarations_publiques");
  const panel = await open(page, db);
  await expect(panel.getByRole("article")).toHaveCount(2);
  const second = panel.getByRole("article").nth(1);
  await expect(second.getByRole("button", { name: "Accepter" })).toBeDisabled();
  release();
  await expect(second.getByRole("button", { name: "Accepter" })).toBeEnabled();
  const releaseNext = hold(db, "refuge_declarations_publiques");
  await panel.getByRole("article").first().getByRole("button", { name: "Refuser" }).click();
  await expect(panel.getByRole("article")).toHaveCount(1);
  const left = panel.getByRole("article");
  await expect(left.getByRole("button", { name: "Refuser" })).toBeEnabled();
  await expect(left.getByRole("button", { name: "Accepter" })).toBeDisabled();
  releaseNext();
  await expect(left.getByRole("button", { name: "Accepter" })).toBeEnabled();
});

test("envoi en cours : les onglets ne bougent pas, la ligne reste désactivée jusqu'à la liste fraîche", async ({ page }) => {
  const db = fake({ pending: [declaration({})] });
  const panel = await open(page, db);
  const accept = panel.getByRole("button", { name: "Accepter" });
  await expect(accept).toBeEnabled();
  const releaseWrite = hold(db, "refuge_admin_decider");
  const releaseList = hold(db, "refuge_admin_declarations");
  await accept.click();
  const journal = page.getByRole("tab", { name: "Journal" });
  await expect(journal).toHaveAttribute("aria-disabled", "true");
  await journal.click({ force: true });
  await journal.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "À valider" })).toHaveAttribute("aria-selected", "true");
  releaseWrite();
  await expect(panel.getByRole("status")).toContainText("Proposition acceptée");
  await expect(panel.getByRole("button", { name: "Refuser" })).toBeDisabled();
  await expect(journal).toHaveAttribute("aria-disabled", "true");
  releaseList();
  await expect(panel).toContainText(t.pending.empty);
  await expect(journal).not.toHaveAttribute("aria-disabled", "true");
});

test("envoi en panne : dit avec les mots communs, et la liste est relue", async ({ page }) => {
  const db = fake({ pending: [declaration({})], down: new Set(["refuge_admin_decider"]) });
  const panel = await open(page, db);
  await panel.getByRole("button", { name: "Refuser" }).click();
  await expect(panel.getByRole("status")).toContainText(declarationErrors.panne);
  await expect.poll(() => adminCalls(db, "refuge_admin_declarations").length).toBe(2);
  await expect(panel.getByRole("button", { name: "Refuser" })).toBeEnabled();
});

test("homonymes : altitude, pays et massif départagent partout", async ({ page }) => {
  const points = { ...POINTS, name: ["Cabane fictive", "Cabane fictive"], altitude: [2100, 3010] };
  const row = (id: string, structure: string) => ({ id, adresse: GARDIENNE, structure, role: "gardien", publication_directe: true, expire_le: null, accordee_le: day(-1) });
  const db = fake({ points, pending: [declaration({ structure: COL })], habilitations: [row("h1", LAC), row("h2", COL)] });
  const panel = await open(page, db);
  await expect(panel.getByRole("article")).toContainText(/3.010 m · FR · Massif fictif/);
  await page.getByRole("tab", { name: "Habilitations" }).click();
  await expect(panel.getByRole("article").nth(0)).toContainText(/2.100 m · FR · Massif fictif/);
  await expect(panel.getByRole("article").nth(1)).toContainText(/3.010 m · FR · Massif fictif/);
  await openGrant(panel);
  await panel.getByLabel("Adresse du compte").fill(GARDIENNE);
  await panel.getByLabel("Ajouter un refuge").fill("cabane");
  await panel.getByRole("button", { name: /^Ajouter Cabane fictive.*3.010/ }).click();
  await expect(panel.getByRole("list", { name: "Refuges choisis" })).toContainText(/3.010 m · FR · Massif fictif/);
  await panel.getByRole("button", { name: "Vérifier avant d’accorder" }).click();
  await expect(panel.getByRole("group", { name: "Résumé avant d’accorder" })).toContainText(/3.010 m · FR · Massif fictif/);
});

test("sans catalogue : rien n'est dit « publié », « Accepter » attend et dit pourquoi", async ({ page }) => {
  const db = fake({ pending: [declaration({})], catalogueDown: true });
  const panel = await open(page, db);
  const item = panel.getByRole("article");
  await expect(item).toContainText(t.pending.noCatalogue);
  await expect(item).not.toContainText(t.pending.nothing);
  await expect(item.getByRole("button", { name: "Accepter" })).toBeDisabled();
  await expect(item.getByRole("button", { name: "Refuser" })).toBeEnabled();
  db.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(item.getByRole("button", { name: "Accepter" })).toBeEnabled();
});

test("journal filtré : anciens identifiants compris, dans l'ordre, sans ligne sautée", async ({ page }) => {
  const OLD = "r0000000000aa";
  // 120 lignes, une sur trois sous l'ancien identifiant, et des lignes d'un autre refuge entre elles.
  const journal = Array.from({ length: 180 }, (_, i) => 180 - i).map((id) => line(id, { structure: id % 3 === 0 ? COL : id % 3 === 1 ? OLD : LAC, valeur: "non" }));
  const db = fake({ journal, moved: { [OLD]: LAC } });
  const panel = await open(page, db, "Journal");
  await panel.getByLabel("Filtrer par refuge").fill("lac");
  await panel.getByRole("button", { name: /^Voir Refuge fictif du Lac/ }).click();
  const items = panel.getByRole("article");
  const expected = journal.filter((row) => row.structure !== COL).map((row) => String(row.id));
  const shown = () => items.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-line")));
  await expect(items).toHaveCount(50);
  expect(await shown()).toEqual(expected.slice(0, 50));
  await panel.getByRole("button", { name: t.journal.more }).click();
  await expect(items).toHaveCount(100);
  await panel.getByRole("button", { name: t.journal.more }).click();
  await expect(items).toHaveCount(120);
  expect(await shown()).toEqual(expected);
  await expect(panel.getByRole("button", { name: t.journal.more })).toHaveCount(0);
});

test("à actualiser : « sa durée est passée », sans dire ce que la fiche affiche", async ({ page }) => {
  const db = fake({ outdated: [declaration({ etat: "publiee", role: "gardien", debut: day(-40), declare_le: day(-40), confirme_le: day(-40) })] });
  const panel = await open(page, db, "À actualiser");
  await expect(panel.getByRole("article")).toContainText("Sa durée est passée.");
  await expect(panel.getByRole("article")).not.toContainText("La fiche dit");
});

test("clavier : « Réessayer » au premier écran et après « plus anciennes » ; zone d'annonce jamais retirée", async ({ page }) => {
  const db = fake({ journal: Array.from({ length: 60 }, (_, i) => line(60 - i)), down: new Set(["refuge_mon_espace"]) });
  await mock(page, db);
  await signIn(page);
  await page.goto("/fr/refuges/administration");
  await expect(page.getByText(t.readFailed)).toBeVisible();
  db.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).press("Enter");
  const panel = page.getByRole("tabpanel");
  await expect(panel).toBeFocused();
  await expect(panel.getByRole("status")).not.toHaveCSS("display", "none");
  await page.getByRole("tab", { name: "Journal" }).click();
  await expect(panel.getByRole("article")).toHaveCount(50);
  db.down.add("refuge_admin_journal");
  await panel.getByRole("button", { name: t.journal.more }).press("Enter");
  await expect(panel.getByRole("button", { name: "Réessayer" })).toBeFocused();
  db.down.clear();
  await panel.getByRole("button", { name: "Réessayer" }).press("Enter");
  await expect(panel.getByRole("article")).toHaveCount(60);
  await expect(panel.getByRole("article").nth(50)).toBeFocused();
});

/** Catalogue fictif d'une liste de noms, tous à la même altitude et dans le même massif. */
const catalogueOf = (names: string[]): typeof POINTS => ({
  ...POINTS,
  id: names.map((_, i) => `r${String(i + 1).padStart(12, "0")}`),
  name: names,
  category: names.map(() => 0), lat: names.map((_, i) => 45 + i / 100), lng: names.map(() => 6.1),
  altitude: names.map(() => 2000), countries: names.map(() => "FR"), massif: names.map(() => 0),
});

test("recherche : le nom exact d'abord, « Voir plus » jusqu'au dernier, le choix annoncé", async ({ page }) => {
  const names = [...Array.from({ length: 20 }, (_, i) => `Chalet de la Pra ${i + 1}`), "Refuge de La Pra"];
  const panel = await open(page, fake({ points: catalogueOf(names) }), "Habilitations");
  await openGrant(panel);
  await panel.getByLabel("Ajouter un refuge").fill("Refuge de La Pra");
  const results = panel.getByRole("button", { name: /^Ajouter / });
  await expect(results).toHaveCount(8);
  await expect(results.first()).toHaveAccessibleName(/^Ajouter Refuge de La Pra,/);
  await noViolation(page);
  const more = panel.getByRole("button", { name: /^Voir plus/ });
  await more.press("Enter");
  await expect(results).toHaveCount(16);
  await expect(results.nth(8)).toBeFocused();
  await more.click();
  await expect(results).toHaveCount(21);
  await expect(more).toHaveCount(0);
  await results.last().click();
  await expect(panel.locator("[aria-live]").filter({ hasText: "Refuge choisi : Chalet de la Pra 20" })).toBeAttached();
});

test("homonymes de même altitude et massif : les coordonnées les départagent", async ({ page }) => {
  const panel = await open(page, fake({ points: catalogueOf(["Cabane jumelle", "Cabane jumelle"]) }), "Habilitations");
  await openGrant(panel);
  await panel.getByLabel("Ajouter un refuge").fill("jumelle");
  await expect(panel.getByRole("button", { name: /^Ajouter .*45,000° N/ })).toHaveCount(1);
  await expect(panel.getByRole("button", { name: /^Ajouter .*45,010° N/ })).toHaveCount(1);
});

test("publié d'un refuge réuni : un seul appel, la dernière déclarée l'emporte", async ({ page }) => {
  const OLD = "r0000000000aa";
  const db = fake({
    moved: { [OLD]: LAC }, pending: [declaration({})],
    // Même jour : seul l'ordre rendu par la base les départage.
    published: [declaration({ structure: OLD, valeur: "non", role: "gardien" }), declaration({ valeur: "oui", role: "gardien" })],
  });
  const panel = await open(page, db);
  const item = panel.getByRole("article");
  await expect(item.getByRole("button", { name: "Accepter" })).toBeEnabled();
  await expect(item).not.toContainText("Eau disponible");
  await expect(item).toContainText("Pas d’eau");
  expect(db.calls.filter((call) => call.name === "refuge_declarations_publiques").map((call) => call.args)).toEqual([{ p_structures: [LAC, OLD] }]);
});

test("plus de cinq identifiants : toutes les valeurs publiées du champ sont montrées", async ({ page }) => {
  const moved = Object.fromEntries(["a", "b", "c", "d", "e"].map((letter) => [`r0000000000a${letter}`, LAC]));
  const db = fake({ moved, pending: [declaration({})], published: [declaration({ valeur: "non", role: "gardien" }), declaration({ valeur: "oui", role: "gardien" })] });
  const panel = await open(page, db);
  const item = panel.getByRole("article");
  await expect(item.getByRole("button", { name: "Accepter" })).toBeEnabled();
  await expect(item).toContainText("Eau disponible");
  const asked = db.calls.filter((call) => call.name === "refuge_declarations_publiques").map((call) => (call.args.p_structures as string[]).length);
  expect(asked.sort()).toEqual([1, 5]);
});

test("retraits : l'avertissement nomme le compte, le refuge et le champ ; « Annuler » décoche", async ({ page }) => {
  const db = fake({
    habilitations: [{ id: "h1", adresse: GARDIENNE, structure: LAC, role: "gardien", publication_directe: true, expire_le: null, accordee_le: day(-1) }],
    outdated: [declaration({ etat: "publiee", role: "gardien", debut: day(-40), declare_le: day(-40), confirme_le: day(-40) })],
  });
  const panel = await open(page, db, "Habilitations");
  const item = panel.getByRole("article");
  await item.getByRole("button", { name: "Retirer l’habilitation" }).click();
  for (const name of ["Confirmer le retrait", "Annuler"]) {
    await expect(item.getByRole("button", { name })).toHaveAccessibleDescription(new RegExp(`${GARDIENNE}.*Refuge fictif du Lac`));
  }
  await item.getByLabel("Retirer aussi ses déclarations publiées").check();
  await item.getByRole("button", { name: "Annuler" }).click();
  await item.getByRole("button", { name: "Retirer l’habilitation" }).click();
  await expect(item.getByLabel("Retirer aussi ses déclarations publiées")).not.toBeChecked();
  await page.getByRole("tab", { name: "À actualiser" }).click();
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Confirmer le retrait" })).toHaveAccessibleDescription(new RegExp(`${GARDIENNE}.*Refuge fictif du Lac.*Eau au refuge`));
});

test("journal filtré : le titre départage ; fermeture ou non, « annonce datée » ; plafond des habilitations", async ({ page }) => {
  const db = fake({
    outdated: [declaration({ etat: "publiee", role: "gardien", debut: day(-40), fin: day(10), declare_le: day(-40), confirme_le: day(-40) })],
    habilitations: Array.from({ length: 500 }, (_, i) => ({ id: `h${i}`, adresse: `g${i}@exemple.test`, structure: LAC, role: "gardien", publication_directe: true, expire_le: null, accordee_le: day(-1) })),
  });
  const panel = await open(page, db, "Journal");
  await panel.getByLabel("Filtrer par refuge").fill("lac");
  await panel.getByRole("button", { name: /^Voir Refuge fictif du Lac/ }).click();
  await expect(panel.getByText(/^Refuge affiché : Refuge fictif du Lac, 2.100 m/)).toBeVisible();
  await page.getByRole("tab", { name: "À actualiser" }).click();
  await expect(panel.getByRole("article")).toContainText("Annonce datée");
  await page.getByRole("tab", { name: "Habilitations" }).click();
  await expect(panel).toContainText("Seules les 500 habilitations les plus récentes sont affichées et cherchées.");
});

/** Compte, refuge et dates d'une habilitation inventée, telle que la base la rend. */
const habilitation = (over: Record<string, unknown> = {}) => ({
  id: "h1", adresse: GARDIENNE, structure: LAC, role: "gardien", publication_directe: true, expire_le: null, accordee_le: day(-30), ...over,
});
const staleDeclaration = (over: Record<string, unknown> = {}) =>
  declaration({ etat: "publiee", role: "gardien", debut: day(-40), declare_le: day(-40), confirme_le: day(-40), ...over });
const frenchDay = (offset: number) =>
  new Date(`${day(offset)}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).replace(/^1 /, "1er ");

for (const [width, height] of [[375, 812], [1280, 800]]) {
  test(`habilitations à ${width} px : la liste dans le premier écran, le formulaire replié`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const panel = await open(page, fake({ habilitations: [habilitation()] }), "Habilitations");
    await expect(panel.getByRole("heading", { level: 2, name: t.grants.listTitle })).toBeVisible();
    await expect(panel.getByRole("article").getByRole("heading")).toBeInViewport({ ratio: 1 });
    await expect(panel.getByLabel("Adresse du compte")).toBeHidden();
    const toggle = panel.getByRole("button", { name: t.grants.formTitle });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(panel.getByLabel("Adresse du compte")).toBeInViewport({ ratio: 1 });
  });
}

test("habilitations à 375 px : une panne de lecture se dit dans le premier écran", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const panel = await open(page, fake({ down: new Set(["refuge_admin_habilitations"]) }), "Habilitations");
  await expect(panel.getByText(t.readFailed)).toBeInViewport({ ratio: 1 });
});

test("habilitations : accordée, le formulaire se referme et la liste revient à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const db = fake({ habilitations: [habilitation()] });
  const panel = await open(page, db, "Habilitations");
  await openGrant(panel);
  await panel.getByLabel("Adresse du compte").fill(GARDIENNE);
  await panel.getByLabel("Ajouter un refuge").fill("lac");
  await panel.getByRole("button", { name: /^Ajouter Refuge fictif du Lac/ }).click();
  await panel.getByRole("button", { name: "Vérifier avant d’accorder" }).click();
  await panel.getByRole("button", { name: "Accorder", exact: true }).click();
  await expect(panel.getByRole("status").filter({ hasText: "Habilitation accordée" })).toBeInViewport({ ratio: 1 });
  await expect(panel.getByLabel("Adresse du compte")).toBeHidden();
  await expect(panel.getByRole("article").getByRole("heading")).toBeInViewport({ ratio: 1 });
});

test("habilitations : une habilitation expirée dit son dernier jour valable, sous un titre qui ne la dit pas en cours", async ({ page }) => {
  const panel = await open(page, fake({ habilitations: [habilitation({ expire_le: day(-1) })] }), "Habilitations");
  await expect(panel.getByRole("article")).toContainText(`Expirée : valait jusqu’au ${frenchDay(-1)} inclus.`);
  await expect(panel.getByRole("article")).not.toContainText("depuis");
  await expect(panel.getByRole("heading", { level: 2 }).last()).toHaveText("Habilitations accordées");
});

test("retrait d'une déclaration d'un compte supprimé : « compte » n'est dit qu'une fois", async ({ page }) => {
  const panel = await open(page, fake({ outdated: [staleDeclaration({ adresse: null })] }), "À actualiser");
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Confirmer le retrait" })).toHaveAccessibleDescription(/^Compte supprimé, sur Refuge fictif du Lac/);
});

test("retrait à 375 px : la confirmation entière vient à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const panel = await open(page, fake({ outdated: [staleDeclaration(), staleDeclaration({ id: "v2", structure: COL })] }), "À actualiser");
  const withdraw = panel.getByRole("button", { name: "Retirer", exact: true }).first();
  await withdraw.evaluate((button) => window.scrollBy(0, button.getBoundingClientRect().top - 690));
  await withdraw.click();
  await expect(panel.getByRole("button", { name: "Confirmer le retrait" })).toBeInViewport({ ratio: 1 });
  await expect(panel.getByRole("button", { name: "Annuler" })).toBeInViewport({ ratio: 1 });
  // Le guillemet fermant ne passe pas seul à la ligne.
  await expect(panel.locator(".radm-confirm .notice")).toHaveText(/champ «\u00a0Eau au refuge\u00a0»/);
});

test("« Annoncé ensuite » : chaque période dit qui l'a déclarée et quand", async ({ page }) => {
  const published = [declaration({ valeur: "non", role: "gestionnaire", debut: day(20), fin: day(40), declare_le: day(-60), confirme_le: day(-50) })];
  const panel = await open(page, fake({ pending: [declaration({})], published }));
  await expect(panel.getByRole("article")).toContainText(t.pending.confirmed("Gestionnaire", frenchDay(-50)));
});

test("lecture du publié en panne : un seul message, avec « Réessayer »", async ({ page }) => {
  const panel = await open(page, fake({ pending: [declaration({})], down: new Set(["refuge_declarations_publiques"]) }));
  const item = panel.getByRole("article");
  await expect(item).toContainText(t.pending.publishedFailed);
  await expect(item.locator(".notice")).toHaveCount(1);
  await expect(item.getByRole("button", { name: "Réessayer" })).toBeVisible();
});

test("faits à 375 px : l'adresse et « Publication directe » tiennent sur une ligne", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const oneLine = (element: Element) => element.getBoundingClientRect().height < 1.6 * parseFloat(getComputedStyle(element).lineHeight);
  const panel = await open(page, fake({ pending: [declaration({})], habilitations: [habilitation()] }));
  expect(await panel.locator("dd", { hasText: GARDIENNE }).evaluate(oneLine)).toBe(true);
  await page.getByRole("tab", { name: "Habilitations" }).click();
  expect(await panel.locator("dt", { hasText: t.grants.direct }).evaluate(oneLine)).toBe(true);
});

test("recherche : l'arrivée des résultats est annoncée", async ({ page }) => {
  const panel = await open(page, fake(), "Journal");
  const announced = panel.locator("[aria-live]").filter({ hasText: /lieux? trouvés?/ });
  await panel.getByLabel("Filtrer par refuge").fill("fictif");
  await expect(announced).toHaveText("1 lieu trouvé.");
  await panel.getByLabel("Filtrer par refuge").fill("fi");
  await expect(announced).toHaveText("2 lieux trouvés.");
});

const publishedDeclaration = (over: Record<string, unknown> = {}) => declaration({ etat: "publiee", role: "gardien", adresse: undefined, de_moi: false, ...over });
async function choose(panel: Locator, query: string, name: RegExp) {
  await panel.getByLabel("Chercher un refuge").fill(query);
  await panel.getByRole("button", { name }).click();
}
const LAC_CHOICE = /^Voir Refuge fictif du Lac/;
const COL_CHOICE = /^Voir Cabane fictive du Col/;

test("publiées : une déclaration encore valable se retire, ancien identifiant et période à venir compris", async ({ page }) => {
  const OLD = "r0000000000aa";
  const db = fake({
    moved: { [OLD]: LAC },
    declared: [
      publishedDeclaration({ id: "p1", valeur: "oui" }),
      publishedDeclaration({ id: "p2", structure: OLD, champ: "ouverture", valeur: "ferme", debut: day(20), fin: day(30) }),
      publishedDeclaration({ id: "p3", champ: "acces", valeur: "restreint", debut: day(-40), declare_le: day(-40), confirme_le: day(-40), validite_jours: 7 }),
      declaration({ id: "p4", champ: "repas", valeur: "oui" }),
      publishedDeclaration({ id: "p5", structure: COL }),
    ],
  });
  const panel = await open(page, db, "Publiées");
  expect(db.calls.filter((call) => call.name === "refuge_mes_declarations")).toEqual([]);
  await choose(panel, "lac", LAC_CHOICE);
  await expect(panel.getByRole("heading", { level: 2 })).toContainText("Refuge fictif du Lac");
  const items = panel.getByRole("article");
  await expect(items).toHaveCount(3);
  const water = items.filter({ hasText: "Eau disponible" });
  await expect(water).toContainText(`En cours. Confirmée le ${frenchDay(-2)}.`);
  await expect(items.filter({ hasText: "Ouverture du refuge" })).toContainText("La période n’a pas commencé.");
  await expect(items.filter({ hasText: "Accès" })).toContainText("Sa durée est passée.");
  await noViolation(page);
  await water.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(water.getByRole("button", { name: "Confirmer le retrait" })).toHaveAccessibleDescription(/Refuge fictif du Lac.*Eau au refuge.*disparaît de la fiche/);
  const closing = items.filter({ hasText: "Ouverture du refuge" });
  await closing.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(closing.getByRole("button", { name: "Confirmer le retrait" })).toHaveAccessibleDescription(new RegExp(`Ouverture du refuge.*, du ${frenchDay(20)} au ${frenchDay(30)}\\.`));
  await water.getByRole("button", { name: "Annuler" }).click();
  await expect(water.getByRole("button", { name: "Retirer", exact: true })).toBeFocused();
  await water.getByRole("button", { name: "Retirer", exact: true }).click();
  await water.getByRole("button", { name: "Confirmer le retrait" }).click();
  await expect(panel.getByRole("status")).toContainText("Déclaration retirée : Refuge fictif du Lac");
  await expect(panel.getByRole("status")).toBeFocused();
  await expect(items).toHaveCount(2);
  expect(db.calls.filter((call) => call.name === "refuge_retirer_declaration").map((call) => call.args)).toEqual([{ p_declaration: "p1" }]);
});

test("publiées : rien pour ce refuge, puis une panne avec « Réessayer »", async ({ page }) => {
  const db = fake();
  const panel = await open(page, db, "Publiées");
  await choose(panel, "lac", LAC_CHOICE);
  await expect(panel).toContainText("Rien de publié pour ce refuge, en cours ou à venir.");
  db.down.add("refuge_mes_declarations");
  await choose(panel, "col", COL_CHOICE);
  await expect(panel).toContainText(t.readFailed);
  await expect(panel).not.toContainText("Rien de publié");
  db.down.clear();
  db.declared = [publishedDeclaration({ structure: COL })];
  await panel.getByRole("button", { name: "Réessayer" }).click();
  await expect(panel.getByRole("article")).toHaveCount(1);
});

test("publiées : un autre refuge choisi avant la réponse du retrait, l'écran ne reste pas bloqué", async ({ page }) => {
  const db = fake({ declared: [publishedDeclaration({ id: "p1" }), publishedDeclaration({ id: "p2", structure: COL })] });
  const panel = await open(page, db, "Publiées");
  await choose(panel, "lac", LAC_CHOICE);
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  const release = hold(db, "refuge_retirer_declaration");
  await panel.getByRole("button", { name: "Confirmer le retrait" }).click();
  await choose(panel, "col", COL_CHOICE);
  await expect(panel.getByRole("heading", { level: 2 })).toContainText("Cabane fictive du Col");
  release();
  await expect(panel.getByRole("status")).toContainText("Déclaration retirée : Refuge fictif du Lac");
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Confirmer le retrait" })).toBeEnabled();
});

test("publiées : un autre refuge choisi pendant la relecture qui suit, l'écran ne reste pas bloqué", async ({ page }) => {
  const db = fake({ declared: [publishedDeclaration({ id: "p1" }), publishedDeclaration({ id: "p2", structure: COL })] });
  const panel = await open(page, db, "Publiées");
  await choose(panel, "lac", LAC_CHOICE);
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  await panel.getByLabel("Chercher un refuge").fill("col");
  const release = hold(db, "refuge_mes_declarations");
  await panel.getByRole("button", { name: "Confirmer le retrait" }).click();
  // Le retrait est écrit, la liste du Lac est en cours de relecture.
  await expect(panel.getByRole("status")).toContainText("Déclaration retirée");
  await panel.getByRole("button", { name: COL_CHOICE }).click();
  release();
  await expect(panel.getByRole("heading", { level: 2 })).toContainText("Cabane fictive du Col");
  await panel.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Confirmer le retrait" })).toBeEnabled();
  await expect(page.getByRole("tab", { name: "Journal" })).not.toHaveAttribute("aria-disabled", "true");
});

test("publiées : droit d'administrateur retiré en cours d'usage, l'écran redevient introuvable", async ({ page }) => {
  const db = fake({ errors: { refuge_mes_declarations: "refuge_non_habilite" } });
  const panel = await open(page, db, "Publiées");
  await choose(panel, "lac", LAC_CHOICE);
  await expect(page.getByRole("heading", { level: 1, name: "Cette page n’est pas sur la carte." })).toBeVisible();
});

test("publiées à 375 px : les onglets tiennent, la confirmation entière vient à l'écran", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const db = fake({ declared: ["eau", "douche", "repas"].map((champ) => publishedDeclaration({ id: champ, champ, valeur: "oui" })) });
  const panel = await open(page, db, "Publiées");
  await choose(panel, "lac", LAC_CHOICE);
  const withdraw = panel.getByRole("button", { name: "Retirer", exact: true }).first();
  await withdraw.evaluate((button) => window.scrollBy(0, button.getBoundingClientRect().top - 690));
  await withdraw.click();
  for (const name of ["Confirmer le retrait", "Annuler"]) await expect(panel.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("journal : une reconfirmation annulée dit de quel compte elle venait", async ({ page }) => {
  const db = fake({ journal: [line(9, { action: "confirmation_retiree", acteur_adresse: ADMIN, cible_adresse: GARDIENNE })] });
  const panel = await open(page, db, "Journal");
  await expect(panel.getByRole("article")).toContainText("Reconfirmation annulée");
  await expect(panel.getByRole("article")).toContainText(GARDIENNE);
});

test("deux écritures en même temps : dit comme tel, pas comme une panne", async ({ page }) => {
  const db = fake({ pending: [declaration({})] });
  const panel = await open(page, db);
  await expect(panel.getByRole("button", { name: "Accepter" })).toBeEnabled();
  await page.route(`${SUPABASE}/rest/v1/rpc/refuge_admin_decider`, (route) => json(route, 409, { code: "23505", message: "duplicate key value violates unique constraint" }));
  await panel.getByRole("button", { name: "Accepter" }).click();
  await expect(panel.getByRole("status")).toContainText("Une autre écriture est passée en même temps.");
});
