import type { Page, Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { packPoints } from "../../src/features/refuges/logique/catalogue/points";
import type { Structure } from "../../src/features/refuges/logique/catalogue/structure";
import { declaredDay } from "../../src/shared/i18n/fr-refuges-declarations";
import { expect, test } from "./support";

/**
 * Espace gardien, sur le serveur « sans-camptocamp » (comptes et réseau gardiens allumés, Supabase factice).
 * Refuges, comptes et déclarations fictifs ; la base est tenue en mémoire par ce fichier.
 */
const SUPABASE = "http://127.0.0.1:54321";
const USER = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "gardienne@exemple.test" };
const FIRST = "r000000000001";
const SECOND = "r000000000002";
const THIRD = "r000000000003";
const OLD = "r000000000009";
const LONG = "Passerelle fictive retirée au lieu-dit des Trois Cailloux Imaginaires, la traversée se fait plus haut par le sentier de rive droite jusqu’à nouvel ordre, compter plus de temps pour monter au refuge avec des enfants ou un sac chargé. ".repeat(2).trim();

test.use({ serviceWorkers: "block" });

/** Jours du calendrier de Paris, comptés à midi UTC : 90 fois 24 heures sautent un jour entre 23 h et minuit quand l'heure d'été arrive entre-temps. */
const day = (offset = 0) => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
  return new Date(Date.parse(`${today}T12:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
};

const hut = (id: string, name: string): Structure => ({
  id, name, otherNames: [], category: "refuge", lat: 45.5, lng: 6.5, altitude: 2500, countries: ["FR"], region: null, massif: null,
  references: [], claims: [], missingSince: null,
});

type Row = {
  id: string; etat: string; de_moi: boolean; structure: string; champ: string; valeur: string; role: string;
  debut: string; fin: string | null; declare_le: string; confirme_le: string; validite_jours: number;
};

const row = (champ: string, valeur: string, over: Partial<Row> = {}): Row => ({
  id: `d-${champ}-${valeur.slice(0, 8)}-${over.debut ?? ""}`, etat: "publiee", de_moi: true, structure: FIRST, champ, valeur, role: "gardien",
  debut: day(), fin: null, declare_le: day(), confirme_le: day(), validite_jours: 14, ...over,
});

type Base = {
  habilitations: Array<{ id: string; structure: string; role: string; publication_directe: boolean; expire_le: null }>;
  rows: Row[];
  calls: Array<{ name: string; args: Record<string, unknown> }>;
  down: Set<string>;
  /** Écrit, puis la réponse se perd. */
  lost: Set<string>;
  revoked: boolean;
  /** Fonctions qui répondent « non habilité » sans que le droit soit perdu. */
  refuse: Set<string>;
  moved: Record<string, string>;
  catalogueDown: boolean;
  /** Identifiant dont les lectures refusées tardent à revenir. */
  slowRefusal?: string;
  /** Retient le catalogue tant que la promesse dure. */
  catalogueHeld?: Promise<void>;
  delay: number;
  /** Fonctions qui répondent que le plafond de la base est atteint. */
  capped: Set<string>;
  /** Retient le refus d'une déclaration sur le premier refuge, ou la relecture du droit qui le suit. */
  heldWrite?: Promise<void>;
  heldSpace?: Promise<void>;
  /** Retient la prochaine lecture des déclarations ; elle rend ce que la base contenait à la demande. */
  heldRead?: Promise<void>;
  /** Retient la lecture des demandes. */
  heldRequests?: Promise<void>;
  /** Les demandes de rattachement du compte, dans l'ordre où la base les rend. */
  requests: Array<Record<string, unknown>>;
  /** Erreur que la base lève pour une fonction. */
  errors: Record<string, string>;
};

const habilitation = (structure = FIRST, role = "gardien", direct = true) => ({ id: `h-${structure}`, structure, role, publication_directe: direct, expire_le: null });

const request = (over: Record<string, unknown> = {}) => ({
  id: "q1", structure: SECOND, role: "gardien", etat: "en_attente", demandee_le: day(), traitee_le: null, motif: null, ...over,
});

async function json(route: Route, status: number, body: unknown, delay = 0) {
  await new Promise((resolve) => setTimeout(resolve, delay));
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** Fausse base et faux catalogue. */
async function mock(page: Page, over: Partial<Base> = {}): Promise<Base> {
  const base: Base = { habilitations: [habilitation()], rows: [], calls: [], down: new Set(), lost: new Set(), refuse: new Set(), capped: new Set(), moved: {}, catalogueDown: false, revoked: false, delay: 0, requests: [], errors: {}, ...over };
  const points = packPoints([hut(FIRST, "Refuge Fictif des Essais"), hut(SECOND, "Cabane Imaginaire"), hut(THIRD, "Gîte Inventé")]);
  await page.route("**/data/refuges/points.json", async (route) => {
    await base.catalogueHeld;
    return base.catalogueDown ? route.abort() : route.fulfill({ json: points });
  });
  await page.route("**/data/refuges/index.json", (route) => route.fulfill({ json: { cells: { N45E006: 2 }, dataDate: "2026-12-23", moved: base.moved } }));
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) => json(route, 200, {
    access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: 4_102_444_800,
    refresh_token: "rafraichissement-factice", user: USER,
  }));
  await page.route(`${SUPABASE}/rest/v1/rpc/*`, async (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop()!;
    const args = (route.request().postDataJSON() ?? {}) as Record<string, string>;
    base.calls.push({ name, args });
    if (base.down.has(name)) return json(route, 500, { message: "panne fictive" }, base.delay);
    if (base.capped.has(name)) return json(route, 400, { code: "P0001", message: "refuge_trop" });
    if (base.errors[name]) return json(route, 400, { code: "P0001", message: base.errors[name] });
    if (name === "refuge_mes_demandes") await base.heldRequests;
    if (name === "refuge_mes_demandes") return json(route, 200, base.requests);
    if (name === "refuge_demander") {
      base.requests.unshift(request({ id: `q-${base.calls.length}`, structure: args.p_structure, role: args.p_role }));
      if (base.lost.has(name)) return json(route, 500, { message: "réponse perdue" });
      return json(route, 200, { id: base.requests[0].id }, base.delay);
    }
    if (name === "refuge_annuler_demande") {
      Object.assign(base.requests.find((r) => r.id === args.p_demande)!, { etat: "annulee", traitee_le: day() });
      return json(route, 200, null, base.delay);
    }
    const refused = () => json(route, 403, { code: "42501", message: "refuge_non_habilite" });
    if (name === "refuge_declarer" && base.heldWrite && args.p_structure === FIRST) {
      await base.heldWrite;
      return refused();
    }
    if (name === "refuge_declarations_publiques") {
      return json(route, 200, base.rows.filter((r) => args.p_structures.includes(r.structure) && r.etat === "publiee")
        .map((r) => Object.fromEntries(Object.entries(r).filter(([key]) => !["id", "etat", "de_moi"].includes(key)))));
    }
    if (name === "refuge_mon_espace") await base.heldSpace;
    if (name === "refuge_mon_espace") return json(route, 200, { administrateur: false, habilitations: base.revoked ? [] : base.habilitations });
    const habilitated = (structure: string) => base.habilitations.some((h) => h.structure === structure);
    if (base.revoked || base.refuse.has(name)) return refused();
    if (args.p_structure && !habilitated(args.p_structure)) {
      if (name === "refuge_mes_declarations" && args.p_structure === base.slowRefusal) await new Promise((resolve) => setTimeout(resolve, 800));
      return refused();
    }
    if (name === "refuge_mes_declarations") {
      const rows = structuredClone(base.rows.filter((r) => r.structure === args.p_structure && (r.etat === "publiee" || r.etat === "en_attente")));
      const held = base.heldRead;
      base.heldRead = undefined;
      await held;
      return json(route, 200, rows);
    }
    if (name === "refuge_declarer") {
      const own = base.habilitations.find((h) => h.structure === args.p_structure)!;
      const etat = own.publication_directe ? "publiee" : "en_attente";
      if (etat === "publiee") {
        for (const r of base.rows) {
          if (r.structure === args.p_structure && r.champ === args.p_champ && r.debut === args.p_debut && r.fin === null) r.etat = "remplacee";
        }
      }
      base.rows.unshift(row(args.p_champ, args.p_valeur, {
        id: `d-${base.calls.length}`, etat, structure: args.p_structure, debut: args.p_debut, fin: args.p_fin, role: own.role,
      }));
      if (base.lost.has(name)) return json(route, 500, { message: "réponse perdue" });
      return json(route, 200, { id: base.rows[0].id, etat }, base.delay);
    }
    const target = base.rows.find((r) => r.id === args.p_declaration)!;
    if (name === "refuge_confirmer") target.confirme_le = day();
    if (name === "refuge_retirer_declaration") target.etat = "retiree";
    return json(route, 200, null, base.delay);
  });
  return base;
}

async function signIn(page: Page) {
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(USER.email);
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${USER.email}`)).toBeVisible();
}

async function open(page: Page, over: Partial<Base> = {}) {
  const base = await mock(page, over);
  await signIn(page);
  await page.goto("/fr/refuges/gardien");
  return base;
}

const field = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const writes = (base: Base) => base.calls.filter((c) => !["refuge_mon_espace", "refuge_mes_declarations", "refuge_declarations_publiques", "refuge_mes_demandes"].includes(c.name));
const press = (page: Page, group: string, name: string) => field(page, group).getByRole("button", { name, exact: true }).click();

test("non connecté : un lien vers le compte, aucune demande à la base, page hors des moteurs", async ({ page }) => {
  const base = await mock(page);
  await page.goto("/fr/refuges/gardien");
  await expect(page.getByRole("heading", { level: 1, name: "Mes refuges" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Aller à la page Compte" })).toHaveAttribute("href", "/fr/compte");
  await expect(page.getByText("Connecte-toi pour déclarer l’état de ton refuge ou demander ton rattachement.")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(base.calls).toEqual([]);
});

test("page Compte : « Mes refuges » une fois connecté seulement", async ({ page }) => {
  await mock(page);
  await page.goto("/fr/compte");
  await expect(page.getByRole("link", { name: "Mes refuges" })).toHaveCount(0);
  await signIn(page);
  await page.getByRole("link", { name: "Mes refuges" }).click();
  await expect(page).toHaveURL(/\/fr\/refuges\/gardien$/);
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
});

test("connecté sans habilitation : ce qu'il faut, sans promesse", async ({ page }) => {
  await open(page, { habilitations: [] });
  await expect(page.getByText("Aucun refuge n’est rattaché à ce compte.")).toBeVisible();
  await expect(page.getByText(USER.email, { exact: false })).toBeVisible();
  await expect(page.getByRole("form", { name: "Demander mon rattachement" })).toBeVisible();
  await expect(page.getByText("le site ne permet pas")).toHaveCount(0);
});

const ask = (page: Page) => page.getByRole("form", { name: "Demander mon rattachement" });
const send = (page: Page) => ask(page).getByRole("button", { name: "Envoyer ma demande" });

async function fill(page: Page, name = "imaginaire", role = "Gardien") {
  const form = ask(page);
  await form.getByLabel("Chercher ton refuge").fill(name);
  await form.getByRole("button", { name: /^Choisir Cabane Imaginaire/ }).click();
  await form.getByRole("radio", { name: role }).check();
}

test("demande : rien de coché d'avance, ce qui est vu dit avant l'envoi, puis elle apparaît dans « Mes demandes »", async ({ page }) => {
  const base = await open(page, { habilitations: [] });
  const form = ask(page);
  await expect(form.getByRole("radio", { checked: true })).toHaveCount(0);
  for (const text of [USER.email, "Le message est effacé après la réponse.", "Aucun e-mail n’est envoyé"]) await expect(form).toContainText(text);
  await send(page).click();
  await expect(form).toContainText("Choisis un refuge dans la liste.");
  await form.getByLabel("Chercher ton refuge").fill("imaginaire");
  await form.getByRole("button", { name: /^Choisir Cabane Imaginaire/ }).click();
  await expect(form).toContainText("Refuge choisi : Cabane Imaginaire");
  await send(page).click();
  await expect(form).toContainText("Coche ton rôle.");
  await form.getByRole("radio", { name: "Gestionnaire" }).check();
  await form.getByLabel("Ton lien avec le refuge (facultatif)").fill("Appelle-moi au 06 12 34 56 78.");
  await send(page).click();
  await expect(form).toContainText("Message refusé");
  expect(writes(base)).toEqual([]);
  await form.getByLabel("Ton lien avec le refuge (facultatif)").fill("  Je garde ce refuge fictif l’été.  ");
  await send(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Demande envoyée" })).toBeFocused();
  expect(writes(base).map((c) => [c.name, c.args])).toEqual([
    ["refuge_demander", { p_structure: SECOND, p_role: "gestionnaire", p_message: "Je garde ce refuge fictif l’été." }],
  ]);
  const mine = page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem");
  for (const text of ["Cabane Imaginaire", "Gestionnaire", "En attente", declaredDay(day())]) await expect(mine).toContainText(text);
  await expect(form.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(form.getByLabel("Ton lien avec le refuge (facultatif)")).toHaveValue("");
});

test("demande sans message : envoyée avec null", async ({ page }) => {
  const base = await open(page, { habilitations: [] });
  await fill(page);
  await send(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Demande envoyée" })).toBeVisible();
  expect(writes(base)[0].args).toEqual({ p_structure: SECOND, p_role: "gardien", p_message: null });
});

for (const [code, text] of [
  ["demande_en_cours", "Une demande est déjà en attente pour ce refuge."],
  ["deja_habilite", "Ce compte a déjà ce rôle sur ce refuge."],
  ["trop_de_demandes", "Trop de demandes : 5 en attente au plus, 10 sur 24 heures."],
]) {
  test(`demande refusée par la base (${code}) : dit, la saisie reste`, async ({ page }) => {
    await open(page, { habilitations: [], errors: { refuge_demander: code } });
    await fill(page);
    await send(page).click();
    await expect(page.getByRole("status").filter({ hasText: text })).toBeFocused();
    await expect(page.getByText("Demande envoyée")).toHaveCount(0);
    await expect(ask(page).getByRole("radio", { name: "Gardien" })).toBeChecked();
    await expect(ask(page)).toContainText("Refuge choisi : Cabane Imaginaire");
  });
}

test("demande : réponse perdue, « Mes demandes » est relue et montre ce qui est parti", async ({ page }) => {
  await open(page, { habilitations: [], lost: new Set(["refuge_demander"]) });
  await fill(page);
  await send(page).click();
  await expect(page.getByRole("status").filter({ hasText: "La base n’a pas répondu" })).toBeFocused();
  await expect(page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem")).toContainText("En attente");
});

test("annuler une demande en deux temps, au clavier", async ({ page }) => {
  const base = await open(page, { habilitations: [], requests: [request()] });
  const item = page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem");
  const cancel = item.getByRole("button", { name: "Annuler la demande" });
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(item.getByRole("button", { name: "Garder la demande" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cancel).toBeFocused();
  expect(writes(base)).toEqual([]);
  await cancel.click();
  await item.getByRole("button", { name: "Confirmer l’annulation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Demande annulée." })).toBeFocused();
  await expect(item).toContainText("Annulée");
  await expect(item.getByRole("button")).toHaveCount(0);
  expect(writes(base).map((c) => [c.name, c.args])).toEqual([["refuge_annuler_demande", { p_demande: "q1" }]]);
});

test("demandes traitées : état, date et motif", async ({ page }) => {
  await open(page, {
    habilitations: [],
    requests: [request({ etat: "refusee", traitee_le: day(), motif: "Lien fictif non vérifié." }), request({ id: "q2", structure: THIRD, etat: "acceptee", traitee_le: day() })],
  });
  const items = page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem");
  for (const text of ["Cabane Imaginaire", "Refusée", "Motif : Lien fictif non vérifié."]) await expect(items.first()).toContainText(text);
  await expect(items.nth(1)).toContainText("Acceptée");
  await expect(items.getByRole("button")).toHaveCount(0);
});

test("demandes illisibles : dit, puis « Réessayer »", async ({ page }) => {
  const base = await open(page, { habilitations: [], requests: [request()], down: new Set(["refuge_mes_demandes"]) });
  await expect(page.getByText("Tes demandes n’ont pas pu être lues.")).toBeVisible();
  base.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).press("Enter");
  await expect(page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Mes demandes" })).toBeFocused();
});

test("demandes illisibles puis liste vide : le clavier va au titre de la page", async ({ page }) => {
  const base = await open(page, { habilitations: [], down: new Set(["refuge_mes_demandes"]) });
  await expect(page.getByText("Tes demandes n’ont pas pu être lues.")).toBeVisible();
  base.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("demandes en cours de lecture : dit", async ({ page }) => {
  let release!: () => void;
  await open(page, { habilitations: [], requests: [request()], heldRequests: new Promise<void>((resolve) => (release = resolve)) });
  await expect(page.getByText("Chargement de tes demandes…")).toBeVisible();
  release();
  await expect(page.getByRole("region", { name: "Mes demandes" })).toBeVisible();
  await expect(page.getByText("Chargement de tes demandes…")).toHaveCount(0);
});

test("demande acceptée pendant que la page est ouverte : le refuge arrive sans recharger", async ({ page }) => {
  const base = await open(page, { habilitations: [], requests: [request({ structure: FIRST }), request({ id: "q2", structure: THIRD })] });
  const items = page.getByRole("region", { name: "Mes demandes" }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  Object.assign(base.requests[0], { etat: "acceptee", traitee_le: day() });
  base.habilitations = [habilitation()];
  await items.nth(1).getByRole("button", { name: "Annuler la demande" }).click();
  await items.nth(1).getByRole("button", { name: "Confirmer l’annulation" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await expect(page.getByText("Aucun refuge n’est rattaché à ce compte.")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Demande annulée." })).toBeFocused();
  await expect(ask(page)).toBeVisible();
});

test("demande : un refus du formulaire efface le dernier envoi et donne le clavier au champ", async ({ page }) => {
  await open(page, { habilitations: [] });
  await fill(page);
  await send(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Demande envoyée" })).toBeFocused();
  await expect(ask(page)).not.toContainText("Refuge choisi");
  await send(page).click();
  await expect(ask(page)).toContainText("Choisis un refuge dans la liste.");
  await expect(page.getByText("Demande envoyée")).toHaveCount(0);
  await expect(ask(page).getByLabel("Chercher ton refuge")).toBeFocused();
  await ask(page).getByLabel("Chercher ton refuge").fill("imaginaire");
  await ask(page).getByRole("button", { name: /^Choisir Cabane Imaginaire/ }).click();
  await send(page).click();
  await expect(ask(page).getByRole("radio", { name: "Gardien" })).toBeFocused();
  await ask(page).getByRole("radio", { name: "Gardien" }).check();
  await ask(page).getByLabel("Ton lien avec le refuge (facultatif)").fill("ok");
  await send(page).click();
  await expect(ask(page).getByLabel("Ton lien avec le refuge (facultatif)")).toBeFocused();
});

test("demande : le rôle tenu sous l'ancienne fiche d'un refuge réuni ne se redemande pas", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(OLD)], moved: { [OLD]: SECOND } });
  await page.getByRole("button", { name: "Demander un autre refuge" }).click();
  await fill(page);
  await send(page).click();
  await expect(ask(page)).toContainText("Ce compte a déjà ce rôle sur ce refuge.");
  expect(writes(base)).toEqual([]);
  await ask(page).getByRole("radio", { name: "Gestionnaire" }).check();
  await send(page).click();
  await expect(page.getByRole("status").filter({ hasText: "Demande envoyée" })).toBeVisible();
});

test("demande sans catalogue : dit, jamais de formulaire muet, puis « Réessayer »", async ({ page }) => {
  const base = await open(page, { habilitations: [], catalogueDown: true });
  await expect(page.getByText("Le catalogue des refuges n’a pas pu être chargé : aucun refuge ne peut être choisi.")).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  base.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(ask(page)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("avec un refuge : la demande est repliée sous le contenu", async ({ page }) => {
  await open(page);
  await expect(field(page, "Ouverture du refuge")).toBeVisible();
  await expect(ask(page)).toHaveCount(0);
  const unfold = page.getByRole("button", { name: "Demander un autre refuge" });
  await expect(unfold).toHaveAttribute("aria-expanded", "false");
  await unfold.click();
  await expect(unfold).toHaveAttribute("aria-expanded", "true");
  await expect(ask(page)).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`demande, écran ${colorScheme}`, () => {
    test.use({ colorScheme });
    test("axe sans violation, cibles de 44 px, aucun défilement horizontal à 360 px", async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      await open(page, { habilitations: [], requests: [request(), request({ id: "q2", structure: THIRD, etat: "refusee", traitee_le: day(), motif: LONG.slice(0, 300) })] });
      await ask(page).getByLabel("Chercher ton refuge").fill("i");
      await expect(ask(page).getByRole("button", { name: /^Choisir / }).first()).toBeVisible();
      for (const target of await page.locator(".gardien").locator("button, input[type=search], .gardien-choix label, textarea").all()) {
        expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await settled(page);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
    });
  });
}

test("base en panne : dit, puis « Réessayer »", async ({ page }) => {
  const base = await open(page, { down: new Set(["refuge_mon_espace"]) });
  await expect(page.getByText("Tes refuges n’ont pas pu être chargés.")).toBeVisible();
  base.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeFocused();
});

test("déclarations illisibles : aucun champ dit vide, puis « Réessayer »", async ({ page }) => {
  const base = await open(page, { down: new Set(["refuge_mes_declarations"]) });
  await expect(page.getByText("Les déclarations n’ont pas pu être lues.")).toBeVisible();
  await expect(page.getByText("Rien de déclaré")).toHaveCount(0);
  base.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(field(page, "Ouverture du refuge")).toContainText("Rien de déclaré");
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeFocused();
});

test("un refuge : ouvert d'office, rôle, les six états d'abord ; une touche déclare à partir d'aujourd'hui", async ({ page }) => {
  const base = await open(page);
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await expect(page.getByText("Rôle : Gardien")).toBeVisible();
  await expect(page.getByText("avec ton rôle mais pas ton nom")).toBeVisible();
  expect(await page.locator(".gardien h2").allInnerTexts()).toEqual(
    ["Refuge Fictif des Essais", "Aujourd’hui", "Restrictions et informations", expect.stringContaining("Eau et services"), expect.stringContaining("Places"), "À venir"]);
  expect(await page.locator(".gardien-champ:visible h3").allInnerTexts()).toEqual(
    ["Ouverture du refuge", "Gardiennage", "Gardien sur place", "Local hors gardiennage (local d’hiver)", "Réservation", "Accès", "Restriction", "Information exceptionnelle"]);
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré : Refuge fermé.");
  await expect(field(page, "Ouverture du refuge").locator(".gardien-dit")).toHaveText("Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Actuel");
  await expect(field(page, "Ouverture du refuge")).toBeFocused();
  expect(writes(base)).toEqual([{ name: "refuge_declarer", args: { p_structure: FIRST, p_champ: "ouverture", p_valeur: "ferme", p_debut: day(), p_fin: null, p_validite: null } }]);
  expect(base.calls.at(-1)!.name).toBe("refuge_mes_declarations");
  await press(page, "Gardien sur place", "Sur place");
  await expect(field(page, "Gardien sur place")).toContainText("Déclaré : Sur place.");
  expect(writes(base)[1].args).toMatchObject({ p_champ: "presence", p_debut: day(), p_fin: day() });
});

test("plusieurs refuges : choisir, puis revenir à la liste", async ({ page }) => {
  await open(page, { habilitations: [habilitation(), habilitation(SECOND, "gestionnaire")] });
  await expect(page.getByRole("button", { name: /Refuge Fictif des Essais/ })).toBeVisible();
  await page.getByRole("button", { name: /Cabane Imaginaire/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Cabane Imaginaire" })).toBeFocused();
  await expect(page.getByText("Rôle : Gestionnaire")).toBeVisible();
  await page.getByRole("button", { name: "Tous mes refuges" }).click();
  await expect(page.getByRole("button", { name: /Refuge Fictif des Essais/ })).toBeVisible();
});

test("avec des dates : annoncée dans « À venir », puis retirée", async ({ page }) => {
  const base = await open(page);
  await press(page, "Gardiennage", "Avec des dates");
  const form = page.getByRole("form", { name: "Gardiennage" });
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form).toContainText("Coche une valeur.");
  await form.getByLabel("Hors gardiennage, aucun gardien en poste").check();
  await form.getByLabel("À partir du").fill(day(10));
  await form.getByLabel("Jusqu’au (facultatif)").fill(day(5));
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form).toContainText("Dates refusées");
  expect(writes(base)).toEqual([]);
  await form.getByLabel("Jusqu’au (facultatif)").fill(day(20));
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(field(page, "Gardiennage")).toContainText("Déclaré : Hors gardiennage, aucun gardien en poste.");
  await expect(form).toHaveCount(0);
  await expect(field(page, "Gardiennage")).toContainText("Rien de déclaré");
  const coming = page.getByRole("group", { name: "À venir" });
  await expect(coming).toContainText("Hors gardiennage, aucun gardien en poste");
  await coming.getByRole("button", { name: "Retirer", exact: true }).click();
  await coming.getByRole("button", { name: "Retirer cette annonce" }).click();
  await expect(coming).toContainText("Aucune période annoncée.");
  await expect(coming).toContainText("Retiré : Gardiennage.");
  await expect(coming).toBeFocused();
});

test("fermeture datée : dite avant d'enregistrer, à retirer ou à garder", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "close", fin: day(30) })] });
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  const group = field(page, "Ouverture du refuge");
  await expect(group).toContainText("Une fermeture court jusqu’au");
  await expect(group).toContainText("Si tu gardes les deux");
  expect(writes(base)).toEqual([]);
  await group.getByRole("button", { name: "Annuler" }).click();
  await expect(group).not.toContainText("Une fermeture court jusqu’au");
  expect(writes(base)).toEqual([]);
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  await group.getByRole("button", { name: "Garder les deux et enregistrer" }).click();
  await expect(group).toContainText("Déclaré : Bâtiment ouvert au public.");
  await expect(group.locator(".gardien-dit")).toHaveText("Refuge fermé");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer"]);
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  await group.getByRole("button", { name: "La retirer et enregistrer" }).click();
  await expect(group.locator(".gardien-dit")).toHaveText("Bâtiment ouvert au public");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer", "refuge_declarer", "refuge_retirer_declaration"]);
});

test("périmée : jamais dite actuelle ; « Toujours vrai » la reconfirme, « Retirer » la retire", async ({ page }) => {
  const old = day(-40);
  const base = await open(page, { rows: [row("reservation", "obligatoire", { id: "old", validite_jours: 30, debut: old, declare_le: old, confirme_le: old })] });
  const group = field(page, "Réservation");
  await expect(group).toContainText("À actualiser");
  await expect(group).not.toContainText("Actuel");
  await group.getByRole("button", { name: "Toujours vrai" }).click();
  await expect(group).toContainText("Reconfirmé : Réservation.");
  await expect(group).toContainText("Actuel");
  await group.getByRole("button", { name: "Retirer" }).click();
  await expect(group).toContainText("Rien de déclaré");
  await expect(group).toBeFocused();
  expect(writes(base)).toEqual([
    { name: "refuge_confirmer", args: { p_declaration: "old" } },
    { name: "refuge_retirer_declaration", args: { p_declaration: "old" } },
  ]);
});

const fold = (page: Page, name: string) => page.locator(".gardien .fold-toggle", { hasText: name });

test("eau, services et places repliés : ce qui est déclaré et à actualiser se lit sans ouvrir", async ({ page }) => {
  const old = day(-40);
  await open(page, { rows: [row("douche", "oui", { validite_jours: 30, debut: old, declare_le: old, confirme_le: old }), row("eau", "oui")] });
  await expect(fold(page, "Eau et services")).toHaveAttribute("aria-expanded", "false");
  await expect(fold(page, "Eau et services")).toContainText("2 champs déclarés, 1 à actualiser");
  await expect(fold(page, "Places")).toContainText("Rien de déclaré");
  await expect(fold(page, "Places")).toHaveAttribute("aria-expanded", "false");
  await expect(field(page, "Eau au refuge")).toBeHidden();
  await fold(page, "Eau et services").click();
  await expect(field(page, "Eau au refuge")).toBeVisible();
});

test("replié pendant l'envoi ou avec une question : le bloc se rouvre, rien ne se perd de vue", async ({ page }) => {
  // Réponse lente : le bloc doit être replié avant qu'elle arrive, même sur une machine chargée.
  await open(page, { delay: 3000, rows: [row("eau", "non", { fin: day(10) })] });
  await fold(page, "Eau et services").click();
  await press(page, "Repas", "Oui");
  await fold(page, "Eau et services").click();
  await expect(field(page, "Repas")).toContainText("Déclaré : Oui.");
  await press(page, "Eau au refuge", "Eau disponible");
  await expect(field(page, "Eau au refuge")).toContainText("Une déclaration court jusqu’au");
  await fold(page, "Eau et services").click();
  await expect(fold(page, "Eau et services")).toHaveAttribute("aria-expanded", "false");
  await fold(page, "Eau et services").click();
  await expect(field(page, "Eau au refuge")).not.toContainText("court jusqu’au");
});

test("retirer une fermeture, datée ou non, ou une restriction : confirmation en place, les autres valeurs d'un geste", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "close", fin: day(30) }), row("gardiennage", "non-garde", { id: "open-ended" }), row("restrictions", "Passerelle fictive retirée", { id: "texte" }), row("acces", "normal", { id: "acces" })] });
  for (const [name, id] of [["Ouverture du refuge", "close"], ["Gardiennage", "open-ended"], ["Restriction", "texte"]]) {
    const group = field(page, name);
    await group.getByRole("button", { name: "Retirer", exact: true }).click();
    await expect(group.getByRole("button", { name: "Annuler" })).toBeFocused();
    await group.getByRole("button", { name: "Annuler" }).click();
    await expect(group.getByRole("button", { name: "Retirer", exact: true })).toBeFocused();
    expect(writes(base).filter((c) => c.args.p_declaration === id)).toEqual([]);
    await group.getByRole("button", { name: "Retirer", exact: true }).click();
    await group.getByRole("button", { name: "Retirer cette annonce" }).click();
    await expect(group).toContainText("Rien de déclaré");
  }
  await press(page, "Accès", "Retirer");
  await expect(field(page, "Accès")).toContainText("Rien de déclaré");
  expect(writes(base).map((c) => c.args.p_declaration)).toEqual(["close", "open-ended", "texte", "acces"]);
});

test("présence : d'« Absent » à « Sur place » le même jour, sans question", async ({ page }) => {
  const base = await open(page, { rows: [row("presence", "absent", { id: "absent", fin: day(), validite_jours: 1 })] });
  await press(page, "Gardien sur place", "Sur place");
  const group = field(page, "Gardien sur place");
  await expect(group).toContainText("Déclaré : Sur place.");
  await expect(group.locator(".gardien-dit")).toHaveText("Sur place");
  await expect(group).not.toContainText("court jusqu’au");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer", "refuge_retirer_declaration"]);
});

test("présence : une absence annoncée sur plusieurs jours pose toujours la question", async ({ page }) => {
  const base = await open(page, { rows: [row("presence", "absent", { fin: day(5), validite_jours: 1 })] });
  await press(page, "Gardien sur place", "Sur place");
  await expect(field(page, "Gardien sur place")).toContainText("Une déclaration court jusqu’au");
  expect(writes(base)).toEqual([]);
});

test("contributeur : validation annoncée avant l'envoi, ni « Toujours vrai » ni retrait du publié", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(FIRST, "contributeur", false)], rows: [
    row("acces", "restreint", { id: "pub", de_moi: false, fin: day(10) }),
    row("eau", "non", { id: "bientot", de_moi: false, debut: day(20), fin: day(25) }),
  ] });
  const coming = page.getByRole("group", { name: "À venir" });
  await expect(coming).toContainText("Eau au refuge");
  await expect(coming.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("Rien de ce que tu envoies n’est publié avant la validation d’AlpiSafe.")).toBeVisible();
  const group = field(page, "Accès");
  await expect(group).toContainText("Validé par AlpiSafe avant publication.");
  await expect(group.getByRole("button", { name: /Toujours vrai|Retirer/ })).toHaveCount(0);
  await press(page, "Accès", "Aucune restriction déclarée");
  await expect(group).toContainText("Une déclaration court jusqu’au");
  await expect(group.getByRole("button", { name: /La retirer/ })).toHaveCount(0);
  await group.getByRole("button", { name: "Proposer quand même" }).click();
  await expect(group).toContainText("Envoyé à AlpiSafe pour validation : Aucune restriction déclarée.");
  const waiting = page.getByRole("group", { name: "En attente de validation" });
  await expect(waiting).toContainText("Aucune restriction déclarée");
  await expect(waiting.getByRole("button", { name: "Toujours vrai" })).toHaveCount(0);
  await waiting.getByRole("button", { name: "Retirer" }).click();
  await expect(waiting).toContainText("Aucune proposition en attente.");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer", "refuge_retirer_declaration"]);
});

test("panne à l'envoi : la saisie reste, aucun succès annoncé, un seul envoi à la fois", async ({ page }) => {
  const base = await open(page, { down: new Set(["refuge_declarer"]), delay: 400 });
  await press(page, "Information exceptionnelle", "Ajouter");
  const form = page.getByRole("form", { name: "Information exceptionnelle" });
  await form.locator("textarea").fill(LONG.slice(0, 200));
  const send = form.getByRole("button", { name: /Enregistr/ });
  await send.click();
  await expect(send).toBeDisabled();
  await expect(field(page, "Gardiennage").getByRole("button", { name: "Période gardée" })).toBeDisabled();
  await expect(field(page, "Information exceptionnelle")).toContainText("La base n’a pas répondu. Vérifie ce qui est affiché avant de recommencer.");
  expect(base.calls.at(-1)!.name).toBe("refuge_mes_declarations");
  await expect(field(page, "Information exceptionnelle")).not.toContainText("Déclaré :");
  await expect(form.locator("textarea")).toHaveValue(LONG.slice(0, 200));
  await expect(send).toBeFocused();
  base.down.clear();
  await send.click();
  await expect(field(page, "Information exceptionnelle")).toContainText("Déclaré :");
  await expect(form).toHaveCount(0);
  expect(writes(base)).toHaveLength(2);
});

test("réponse perdue après l'écriture : la base est relue, ce qui est enregistré s'affiche", async ({ page }) => {
  await open(page, { lost: new Set(["refuge_declarer"]) });
  await press(page, "Ouverture du refuge", "Refuge fermé");
  const group = field(page, "Ouverture du refuge");
  await expect(group).toContainText("La base n’a pas répondu.");
  await expect(group).not.toContainText("Rien n’a été enregistré");
  await expect(group.locator(".gardien-dit")).toHaveText("Refuge fermé");
});

test("envoi et relecture en panne : l'écran dit qu'il n'est peut-être plus à jour", async ({ page }) => {
  const base = await open(page);
  await expect(field(page, "Ouverture du refuge")).toContainText("Rien de déclaré");
  base.down.add("refuge_declarer").add("refuge_mes_declarations");
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(page.getByText("ce qui est affiché n’est peut-être plus à jour")).toBeVisible();
  base.down.clear();
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("ce qui est affiché n’est peut-être plus à jour")).toHaveCount(0);
});

test("droit retiré pendant l'usage : retour à la liste, dit", async ({ page }) => {
  const base = await open(page);
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  // Les déclarations sont lues : une lecture encore en route serait refusée, et la page fermerait le refuge avant le clic.
  await expect(field(page, "Ouverture du refuge")).toContainText("Rien de déclaré");
  base.revoked = true;
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(page.getByText("Tu n’as plus le droit de modifier « Refuge Fictif des Essais » (2 500 m · FR).")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByText("Aucun refuge n’est rattaché à ce compte.")).toBeVisible();
  await expect(page.locator(".gardien-champ")).toHaveCount(0);
});

/** Ouvre le formulaire daté d'un champ, coche une valeur, met la fin et envoie. */
async function dated(page: Page, name: string, value: string, end: string) {
  await press(page, name, "Avec des dates");
  const form = page.getByRole("form", { name });
  await form.getByLabel(value, { exact: true }).check();
  await form.getByLabel("Jusqu’au (facultatif)").fill(end);
  await form.getByRole("button", { name: /Enregistrer|Envoyer/ }).click();
}

test("même début et fin : la nouvelle période remplace l'ancienne, « Garder les deux » n'est pas proposé", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "close", fin: day(30) })] });
  await dated(page, "Ouverture du refuge", "Refuge fermé", day(10));
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText("La nouvelle période remplace l’ancienne");
  await expect(question.getByRole("button", { name: /Garder les deux|La retirer/ })).toHaveCount(0);
  expect(writes(base)).toEqual([]);
  await question.getByRole("button", { name: "Remplacer et enregistrer" }).click();
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré : Refuge fermé.");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer"]);
});

test("contributeur, même début : dit que la validation remplacerait l'ancienne", async ({ page }) => {
  await open(page, { habilitations: [habilitation(FIRST, "contributeur", false)], rows: [row("ouverture", "ferme", { de_moi: false, fin: day(30) })] });
  await dated(page, "Ouverture du refuge", "Refuge fermé", day(10));
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText("Si AlpiSafe valide, la nouvelle période remplace l’ancienne");
  await expect(question).not.toContainText("reste publiée");
  await expect(question.getByRole("button", { name: "Proposer quand même" })).toBeVisible();
});

test("proposition déjà traitée : aucune perte de droit annoncée, la saisie reste", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(FIRST, "contributeur", false)], rows: [row("repas", "oui", { etat: "en_attente" })] });
  await press(page, "Information exceptionnelle", "Ajouter");
  await page.getByRole("form", { name: "Information exceptionnelle" }).locator("textarea").fill("Texte fictif gardé");
  base.refuse.add("refuge_retirer_declaration");
  const waiting = page.getByRole("group", { name: "En attente de validation" });
  await waiting.getByRole("button", { name: "Retirer" }).click();
  await expect(waiting).toContainText("Tu ne peux plus modifier cette déclaration : elle a pu être publiée, refusée ou remplacée.");
  await expect(page.getByText("plus le droit de modifier")).toHaveCount(0);
  await expect(page.locator("textarea")).toHaveValue("Texte fictif gardé");
});

test("publication directe retirée pendant l'usage : rien n'est retiré ni dit enregistré", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "close", fin: day(30) })] });
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  base.habilitations = [habilitation(FIRST, "gardien", false)];
  await page.getByRole("button", { name: "La retirer et enregistrer" }).click();
  const group = field(page, "Ouverture du refuge");
  await expect(group).toContainText("Ta publication directe a été retirée");
  await expect(group).not.toContainText("enregistrée");
  await expect(page.getByText("Rien de ce que tu envoies n’est publié avant la validation d’AlpiSafe.")).toBeVisible();
  await expect(group.getByRole("button", { name: "Toujours vrai" })).toHaveCount(0);
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer"]);
});

test("droit perdu sur un refuge de deux : il est nommé, l'annonce s'efface à la première réussite", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(), habilitation(SECOND)] });
  await page.getByRole("button", { name: /Refuge Fictif des Essais/ }).click();
  await expect(field(page, "Ouverture du refuge")).toBeVisible();
  base.habilitations = [habilitation(SECOND)];
  await press(page, "Ouverture du refuge", "Refuge fermé");
  const banner = page.getByText("Tu n’as plus le droit de modifier « Refuge Fictif des Essais » (2 500 m · FR).");
  await expect(banner).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Cabane Imaginaire" })).toBeFocused();
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré");
  await expect(banner).toHaveCount(0);
});

test("« Garder les deux » : les deux fermetures en cours s'affichent, chacune avec ses dates et ses gestes", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "longue", fin: day(30), debut: day(-5), declare_le: day(-5), confirme_le: day(-5) })] });
  await dated(page, "Ouverture du refuge", "Refuge fermé", day(3));
  await page.getByRole("button", { name: "Garder les deux et enregistrer" }).click();
  const group = field(page, "Ouverture du refuge");
  await expect(group.locator(".gardien-dit")).toHaveText(["Refuge fermé", "Refuge fermé"]);
  const values = group.locator(".gardien-valeur");
  const frenchDay = (offset: number) => declaredDay(day(offset));
  await expect(values.filter({ hasText: `au ${frenchDay(30)}` })).toHaveCount(1);
  await expect(values.filter({ hasText: `au ${frenchDay(3)}` })).toHaveCount(1);
  for (const value of await values.all()) {
    await expect(value.getByRole("button", { name: "Toujours vrai" })).toBeVisible();
    await expect(value.getByRole("button", { name: "Retirer", exact: true })).toBeVisible();
  }
  // Deux boutons de même nom : leur description dit la période, pas la seule valeur.
  await expect(values.filter({ hasText: `au ${frenchDay(3)}` }).getByRole("button", { name: "Retirer" })).toHaveAccessibleDescription(new RegExp(`au ${frenchDay(3)}`));
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  await expect(group.getByRole("button", { name: "Les retirer et enregistrer" })).toBeVisible();
  await group.getByRole("button", { name: "Annuler" }).click();
  const long = values.filter({ hasText: `au ${frenchDay(30)}` });
  await long.getByRole("button", { name: "Toujours vrai" }).click();
  await long.getByRole("button", { name: "Retirer", exact: true }).click();
  await long.getByRole("button", { name: "Retirer cette annonce" }).click();
  await expect(group.locator(".gardien-dit")).toHaveText(["Refuge fermé"]);
  expect(writes(base).slice(1).map((c) => c.args.p_declaration)).toEqual(["longue", "longue"]);
});

test("deux « pas d'eau » en cours : un seul champ compté dans le bloc replié", async ({ page }) => {
  await open(page, { rows: [row("eau", "non", { id: "a", fin: day(30), debut: day(-5) }), row("eau", "non", { id: "b", fin: day(2) })] });
  await expect(fold(page, "Eau et services")).toContainText("1 champ déclaré");
  await fold(page, "Eau et services").click();
  await expect(field(page, "Eau au refuge").locator(".gardien-dit")).toHaveCount(2);
});

test("remplacement et autre fermeture en cours : « l'autre » seule se retire, sans parler de « garder les deux »", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "autre", debut: day(-5), fin: day(30) }), row("ouverture", "ferme", { id: "meme", fin: day(3) })] });
  await dated(page, "Ouverture du refuge", "Refuge fermé", day(10));
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText("Si tu ne retires pas l’autre");
  await expect(question).not.toContainText("gardes les deux");
  await question.getByRole("button", { name: "Retirer l’autre et enregistrer" }).click();
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré : Refuge fermé.");
  expect(writes(base).map((c) => c.args.p_declaration ?? c.name)).toEqual(["refuge_declarer", "autre"]);
});

test("un envoi réussi ne ferme pas le formulaire d'un autre champ", async ({ page }) => {
  await open(page);
  await press(page, "Gardiennage", "Avec des dates");
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré : Refuge fermé.");
  await expect(page.getByRole("form", { name: "Gardiennage" })).toBeVisible();
});

test("minuit à Paris : l'écran change de jour, relit la base et déclare pour le nouveau jour", async ({ page }) => {
  // 23 h 59 à Paris, le 14 janvier 2027.
  await page.clock.install({ time: new Date("2027-01-14T22:59:00Z") });
  const eve = { debut: "2027-01-14", declare_le: "2027-01-14", confirme_le: "2027-01-14" };
  const base = await open(page, { rows: [row("presence", "present", { ...eve, fin: "2027-01-14", validite_jours: 1 })] });
  const group = field(page, "Gardien sur place");
  await expect(group.locator(".gardien-dit")).toHaveText("Sur place");
  const reads = () => base.calls.filter((c) => c.name === "refuge_mes_declarations").length;
  const before = reads();
  await page.clock.fastForward("02:00");
  await expect(group).toContainText("Rien de déclaré");
  expect(reads()).toBeGreaterThan(before);
  await press(page, "Gardien sur place", "Sur place");
  await expect(group).toContainText("Déclaré : Sur place.");
  expect(writes(base)[0].args).toMatchObject({ p_debut: "2027-01-15", p_fin: "2027-01-15" });
});

test("retour sur l'onglet : la base est relue", async ({ page }) => {
  const base = await open(page);
  await expect(field(page, "Gardiennage")).toContainText("Rien de déclaré");
  base.rows.push(row("gardiennage", "garde"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(field(page, "Gardiennage").locator(".gardien-dit")).toHaveText("Période gardée");
});

/** Une relecture partie au retour sur l'onglet, dont la réponse attend `release()`. */
async function lateRead(page: Page, base: Base) {
  const reads = () => base.calls.filter((c) => c.name === "refuge_mes_declarations").length;
  const before = reads();
  let free!: () => void;
  base.heldRead = new Promise<void>((resolve) => (free = resolve));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect.poll(reads).toBe(before + 1);
  return async () => {
    const answer = page.waitForResponse((response) => response.url().endsWith("/refuge_mes_declarations"));
    free();
    await (await answer).finished();
    await page.waitForTimeout(300);
  };
}

test("relecture partie avant un envoi, arrivée après : elle n'efface pas ce qui vient d'être enregistré", async ({ page }) => {
  const base = await open(page);
  const group = field(page, "Gardiennage");
  await expect(group).toContainText("Rien de déclaré");
  const release = await lateRead(page, base);
  await press(page, "Gardiennage", "Période gardée");
  await expect(group).toContainText("Déclaré : Période gardée.");
  await release();
  await expect(group.locator(".gardien-dit")).toHaveText("Période gardée");
});

test("relecture partie avant un envoi en panne : son arrivée n'enlève pas « peut-être plus à jour »", async ({ page }) => {
  const base = await open(page);
  await expect(field(page, "Gardiennage")).toContainText("Rien de déclaré");
  const release = await lateRead(page, base);
  base.down.add("refuge_declarer").add("refuge_mes_declarations");
  await press(page, "Gardiennage", "Période gardée");
  const warning = page.getByText("ce qui est affiché n’est peut-être plus à jour");
  await expect(warning).toBeVisible();
  await release();
  await expect(warning).toBeVisible();
});

test("« À venir » : « Toujours vrai » reconfirme la période sans attendre son début", async ({ page }) => {
  const old = day(-40);
  const base = await open(page, { rows: [row("ouverture", "ferme", { id: "hiver", debut: day(20), fin: day(30), declare_le: old, confirme_le: old })] });
  const coming = page.getByRole("group", { name: "À venir" });
  await expect(coming).toContainText("pas reconfirmé depuis");
  await expect(coming).not.toContainText("reconfirmé le");
  // Deux périodes de même valeur ne se distinguent que par leurs dates.
  for (const name of ["Toujours vrai", "Retirer"]) await expect(coming.getByRole("button", { name })).toHaveAccessibleDescription(new RegExp(declaredDay(day(20))));
  await coming.getByRole("button", { name: "Toujours vrai" }).click();
  await expect(coming).toContainText("Reconfirmé : Ouverture du refuge.");
  await expect(coming).toContainText(`déclaré le ${declaredDay(old)} · reconfirmé le ${declaredDay(day())}`);
  await expect(coming).not.toContainText("pas reconfirmé depuis");
  await expect(coming).toBeFocused();
  expect(writes(base)).toEqual([{ name: "refuge_confirmer", args: { p_declaration: "hiver" } }]);
});

test("date impossible : une erreur, jamais une déclaration sans fin", async ({ page }) => {
  const base = await open(page);
  await press(page, "Gardiennage", "Avec des dates");
  const form = page.getByRole("form", { name: "Gardiennage" });
  await form.getByLabel("Période gardée").check();
  // Le 31 février (cases en mois, jour, année) : la case garde les chiffres mais sa valeur est vide.
  const until = form.getByLabel("Jusqu’au (facultatif)");
  await until.pressSequentially("02312027");
  expect(await until.evaluate((input: HTMLInputElement) => [input.value, input.validity.badInput])).toEqual(["", true]);
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(form).toContainText("Date incomplète ou impossible");
  expect(writes(base)).toEqual([]);
});

test("double toucher sur « Retirer » : rien n'est retiré", async ({ page }) => {
  const base = await open(page, { rows: [row("ouverture", "ferme", { fin: day(30) }), row("eau", "non", { debut: day(5), fin: day(9) })] });
  for (const group of [field(page, "Ouverture du refuge"), page.getByRole("group", { name: "À venir" })]) {
    const button = group.getByRole("button", { name: "Retirer", exact: true });
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await expect(button).toBeVisible();
  }
  expect(writes(base)).toEqual([]);
});

test("plusieurs refuges : on ne choisit pas avant les noms ; altitude et pays les distinguent", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => void (release = resolve));
  await open(page, { habilitations: [habilitation(), habilitation(SECOND)], catalogueHeld: held });
  const choices = page.locator(".gardien-liste button");
  await expect(choices).toHaveCount(2);
  await expect(choices.first()).toContainText("Nom en cours de chargement");
  await expect(choices.first()).toBeDisabled();
  release();
  await expect(choices.first()).toContainText("2 500 m · FR");
  await choices.first().click();
  await expect(page.locator(".gardien")).toContainText("2 500 m · FR");
});

test("catalogue en échec : dit, puis « Réessayer »", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(), habilitation(SECOND)], catalogueDown: true });
  await expect(page.getByText("Les noms des refuges n’ont pas pu être chargés.")).toBeVisible();
  await expect(page.locator(".gardien-liste button").first()).toContainText(FIRST);
  base.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("button", { name: /Refuge Fictif des Essais/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Choisis un refuge" })).toBeFocused();
});

test("fiche absente du catalogue : dit comme tel", async ({ page }) => {
  await open(page, { habilitations: [habilitation(OLD)] });
  await expect(page.getByRole("heading", { level: 2, name: `Fiche absente du catalogue (${OLD})` })).toBeVisible();
});

test("fiches réunies : un seul refuge, chaque geste sous son identifiant, le neuf sous l'identifiant courant", async ({ page }) => {
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD), habilitation()],
    rows: [row("gardiennage", "garde", { id: "vieux", structure: OLD }), row("repas", "oui", { id: "neuf" })],
  });
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await expect(field(page, "Gardiennage").locator(".gardien-dit")).toHaveText("Période gardée");
  await field(page, "Gardiennage").getByRole("button", { name: "Toujours vrai" }).click();
  await expect(field(page, "Gardiennage")).toContainText("Reconfirmé");
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré");
  expect(writes(base).map((c) => c.args.p_declaration ?? c.args.p_structure)).toEqual(["vieux", FIRST]);
});

test("fiches réunies, un seul identifiant habilité : ce que l'autre publie se voit, sans geste, et pose la question", async ({ page }) => {
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation()],
    rows: [row("ouverture", "ferme", { id: "ailleurs", structure: OLD, de_moi: false, fin: day(30) }), row("eau", "non", { id: "plus-tard", structure: OLD, de_moi: false, debut: day(5), fin: day(9) })],
  });
  const group = field(page, "Ouverture du refuge");
  await expect(group.locator(".gardien-dit")).toHaveText("Refuge fermé");
  await expect(group).toContainText("Déclaré sous l’autre fiche de ce refuge : tu ne peux pas la modifier d’ici.");
  await expect(group.getByRole("button", { name: /Toujours vrai|^Retirer/ })).toHaveCount(0);
  const coming = page.getByRole("group", { name: "À venir" });
  await expect(coming).toContainText("Déclaré sous l’autre fiche de ce refuge");
  await expect(coming.getByRole("button")).toHaveCount(0);
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText("Une fermeture court jusqu’au");
  await expect(question).toContainText("sous l’autre fiche de ce refuge");
  await expect(question).not.toContainText("Si tu");
  await expect(question.getByRole("button", { name: /retirer/i })).toHaveCount(0);
  await question.getByRole("button", { name: "Garder les deux et enregistrer" }).click();
  await expect(group).toContainText("Déclaré : Bâtiment ouvert au public.");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer"]);
});

test("fiches réunies : une fermeture sous un identifiant sans publication directe dit pourquoi elle ne se retire pas", async ({ page }) => {
  await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation(), habilitation(OLD, "gardien", false)],
    rows: [row("ouverture", "ferme", { id: "ailleurs", structure: OLD, fin: day(30) })],
  });
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText("Déclarée sous l’autre fiche de ce refuge, elle ne se retire pas d’ici");
  await expect(question).not.toContainText("Si tu");
});

test("fiches réunies : deux fermetures, une seule se retire d'ici : chaque ligne dit laquelle", async ({ page }) => {
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation()],
    rows: [row("ouverture", "ferme", { id: "ailleurs", structure: OLD, de_moi: false, fin: day(30) }), row("ouverture", "ferme", { id: "ici", debut: day(-1), fin: day(20) })],
  });
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  const lines = page.getByRole("group", { name: "Avant d’enregistrer" }).locator("p");
  await expect(lines.filter({ hasText: declaredDay(day(30)) })).toContainText("elle ne se retire pas d’ici");
  await expect(lines.filter({ hasText: declaredDay(day(20)) })).not.toContainText("ne se retire pas");
  await page.getByRole("button", { name: "La retirer et enregistrer" }).click();
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré : Bâtiment ouvert au public.");
  expect(writes(base).map((c) => c.args.p_declaration ?? c.name)).toEqual(["refuge_declarer", "ici"]);
});

test("catalogue arrivé pendant un envoi : la relecture garde ce que publie l'autre fiche", async ({ page }) => {
  let release = () => {};
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD)], delay: 1500, catalogueHeld: new Promise<void>((resolve) => (release = resolve)),
    rows: [row("ouverture", "ferme", { id: "ailleurs", structure: FIRST, de_moi: false, fin: day(30) })],
  });
  await press(page, "Gardiennage", "Période gardée");
  await expect.poll(() => writes(base).length).toBe(1);
  release();
  await expect(field(page, "Ouverture du refuge").locator(".gardien-dit")).toHaveText("Refuge fermé");
  await expect(field(page, "Gardiennage")).toContainText("Déclaré : Période gardée.");
  await expect(field(page, "Ouverture du refuge").locator(".gardien-dit")).toHaveText("Refuge fermé");
});

test("fiches réunies : une absence du jour sous l'autre identifiant pose la question, sans retrait impossible", async ({ page }) => {
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation()],
    rows: [row("presence", "absent", { id: "ailleurs", structure: OLD, de_moi: false, fin: day(), validite_jours: 1 })],
  });
  await expect(field(page, "Gardien sur place").locator(".gardien-dit")).toHaveText("Absent");
  await press(page, "Gardien sur place", "Sur place");
  await expect(page.getByRole("group", { name: "Avant d’enregistrer" })).toBeVisible();
  expect(writes(base)).toEqual([]);
});

test("fiches réunies : à jour égal, la dernière déclarée l'emporte, quel que soit l'identifiant", async ({ page }) => {
  await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD), habilitation()],
    rows: [row("repas", "non", { id: "r2", structure: OLD }), row("repas", "oui", { id: "r1" })],
  });
  await fold(page, "Eau et services").click();
  await expect(field(page, "Repas").locator(".gardien-dit")).toHaveText("Non");
});

test("bibliothèque des comptes non chargée : dit comme tel, jamais « connecte-toi », puis « Réessayer »", async ({ page }) => {
  await mock(page);
  await signIn(page);
  let down = true;
  let refusals = 0;
  await page.route("**/_next/static/chunks/**", async (route) => {
    const response = await route.fetch();
    if (down && (await response.text()).includes("GoTrueClient")) {
      refusals++;
      return route.abort();
    }
    return route.fulfill({ response });
  });
  await page.goto("/fr/refuges/gardien");
  const space = page.locator(".gardien");
  await expect(space.getByRole("alert")).toContainText("Ta session n’a pas pu être vérifiée.");
  await expect(space).not.toContainText("Connecte-toi");
  const before = refusals;
  await space.getByRole("button", { name: "Réessayer" }).click();
  // Le chargeur redemande le fichier une fois de lui-même : l'essai n'a échoué qu'après deux refus.
  await expect.poll(() => refusals).toBeGreaterThanOrEqual(before + 2);
  await expect(space.getByRole("button", { name: "Réessayer" })).toBeFocused();
  down = false;
  await space.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
});

test("« Gardien sur place » à une date future : la fin proposée suit le début, sauf si elle a été touchée", async ({ page }) => {
  const base = await open(page);
  await press(page, "Gardien sur place", "Avec des dates");
  const form = page.getByRole("form", { name: "Gardien sur place" });
  const until = form.getByLabel("Jusqu’au (facultatif)");
  await expect(until).toHaveValue(day());
  await form.getByLabel("À partir du").fill(day(-1));
  await expect(until).toHaveValue(day());
  await form.getByLabel("À partir du").fill(day(3));
  await expect(until).toHaveValue(day(3));
  await form.getByLabel("Sur place", { exact: true }).check();
  await form.getByRole("button", { name: "Enregistrer" }).click();
  await expect(field(page, "Gardien sur place")).toContainText("Déclaré : Sur place.");
  expect(writes(base)[0].args).toMatchObject({ p_debut: day(3), p_fin: day(3) });
  await press(page, "Gardien sur place", "Avec des dates");
  await until.fill(day(6));
  await form.getByLabel("À partir du").fill(day(4));
  await expect(until).toHaveValue(day(6));
});

test("habilitation restée sur l'ancien identifiant : le nom de la fiche qui reste, déclaré sous l'ancien", async ({ page }) => {
  const base = await open(page, { moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD)] });
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Déclaré");
  expect(writes(base)[0].args.p_structure).toBe(OLD);
});

test("envoi refusé sur une fiche réunie : rien d'enregistré, le droit a changé, la saisie reste", async ({ page }) => {
  const base = await open(page, { moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD), habilitation()], slowRefusal: FIRST });
  await press(page, "Information exceptionnelle", "Ajouter");
  await page.getByRole("form", { name: "Information exceptionnelle" }).locator("textarea").fill("Texte fictif gardé");
  base.habilitations = [habilitation(OLD)];
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(field(page, "Ouverture du refuge")).toContainText("Rien n’a été enregistré : ton droit sur cette fiche a changé.");
  await expect(page.locator("textarea")).toHaveValue("Texte fictif gardé");
  // La lecture lancée avec les anciens identifiants revient après la bonne : elle ne compte pas.
  await page.waitForTimeout(2500);
  await expect(page.getByText("n’est peut-être plus à jour")).toHaveCount(0);
});

test("même début qu'une valeur restrictive sans fin : le remplacement est annoncé et confirmé", async ({ page }) => {
  const base = await open(page, { rows: [row("acces", "perturbe", { id: "ouverte" })] });
  await dated(page, "Accès", "Restreint", day());
  const question = page.getByRole("group", { name: "Avant d’enregistrer" });
  await expect(question).toContainText(`La nouvelle période remplace l’ancienne : « Perturbé » depuis le ${declaredDay(day())}, sans date de fin`);
  await expect(question).toHaveAccessibleDescription(/La nouvelle période remplace l’ancienne/);
  expect(writes(base)).toEqual([]);
  await question.getByRole("button", { name: "Remplacer et enregistrer" }).click();
  await expect(field(page, "Accès")).toContainText("Déclaré : Restreint.");
  expect(writes(base).map((c) => c.name)).toEqual(["refuge_declarer"]);
});

for (const how of ["points en retard", "« Réessayer » du catalogue"]) {
  test(`fiche réunie, ${how} : la saisie reste quand le nom arrive`, async ({ page }) => {
    let release = () => {};
    const late = how === "points en retard";
    const base = await open(page, {
      moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD)],
      ...(late ? { catalogueHeld: new Promise<void>((resolve) => void (release = resolve)) } : { catalogueDown: true }),
    });
    await press(page, "Information exceptionnelle", "Ajouter");
    const text = page.getByRole("form", { name: "Information exceptionnelle" }).locator("textarea");
    await text.fill("Texte fictif gardé");
    if (late) release();
    else {
      base.catalogueDown = false;
      await page.getByRole("button", { name: "Réessayer" }).click();
    }
    await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
    await expect(text).toHaveValue("Texte fictif gardé");
  });
}

test("deux fiches réunies choisies sans catalogue : la saisie reste quand elles se regroupent", async ({ page }) => {
  const base = await open(page, { moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD), habilitation()], catalogueDown: true });
  await page.getByRole("button", { name: new RegExp(OLD) }).click();
  await press(page, "Information exceptionnelle", "Ajouter");
  await page.locator("textarea").fill("Texte fictif gardé");
  base.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  await expect(page.locator("textarea")).toHaveValue("Texte fictif gardé");
});

test("fiche réunie, catalogue relancé pendant l'écriture : le refuge encore habilité n'est pas dit perdu, la saisie reste", async ({ page }) => {
  let release = () => {};
  const base = await open(page, {
    moved: { [OLD]: FIRST }, habilitations: [habilitation(OLD), habilitation()], catalogueDown: true,
    heldWrite: new Promise<void>((resolve) => { release = resolve; }),
  });
  await page.getByRole("button", { name: new RegExp(FIRST) }).click();
  await press(page, "Information exceptionnelle", "Ajouter");
  const text = page.getByRole("form", { name: "Information exceptionnelle" }).locator("textarea");
  await text.fill("Texte fictif gardé");
  const asked = page.waitForRequest(/rpc\/refuge_declarer/);
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await asked;
  // Le catalogue arrive pendant l'écriture ; le droit sur la fiche courante est retiré, celui sur l'ancienne reste.
  base.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Refuge Fictif des Essais" })).toBeVisible();
  base.habilitations = [habilitation(OLD)];
  release();
  await expect(field(page, "Ouverture du refuge")).toContainText("Rien n’a été enregistré : ton droit sur cette fiche a changé.");
  await expect(page.getByText("Tu n’as plus le droit de modifier")).toHaveCount(0);
  await expect(text).toHaveValue("Texte fictif gardé");
});

test("droit perdu : l'annonce suit l'arrivée du catalogue, avec le lieu", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(), habilitation(SECOND)], catalogueDown: true });
  await page.getByRole("button", { name: new RegExp(FIRST) }).click();
  await expect(field(page, "Ouverture du refuge")).toBeVisible();
  base.habilitations = [habilitation(SECOND)];
  await press(page, "Ouverture du refuge", "Refuge fermé");
  await expect(page.getByText(`Tu n’as plus le droit de modifier « Refuge ${FIRST} ».`)).toBeVisible();
  base.catalogueDown = false;
  await page.getByRole("button", { name: "Réessayer" }).click();
  await expect(page.getByText("Tu n’as plus le droit de modifier « Refuge Fictif des Essais » (2 500 m · FR).")).toBeVisible();
});

test("« Réessayer » qui échoue encore : le clavier reste sur le bouton", async ({ page }) => {
  const base = await open(page, { habilitations: [habilitation(), habilitation(SECOND)], catalogueDown: true });
  const again = page.getByRole("button", { name: "Réessayer" });
  await expect(again).toBeVisible();
  const failed = page.waitForEvent("requestfailed", (request) => request.url().endsWith("points.json"));
  await again.click();
  await failed;
  await expect(again).toBeFocused();
  base.down.add("refuge_mon_espace");
  await page.reload();
  const space = page.getByRole("button", { name: "Réessayer" }).last();
  await expect(page.getByText("Tes refuges n’ont pas pu être chargés.")).toBeVisible();
  const answered = page.waitForResponse((response) => response.url().endsWith("refuge_mon_espace"));
  await space.click();
  await answered;
  await expect(space).toBeFocused();
});

test("« Tous mes refuges » : le clavier va au titre de la liste", async ({ page }) => {
  await open(page, { habilitations: [habilitation(), habilitation(SECOND)] });
  await page.getByRole("button", { name: /Cabane Imaginaire/ }).click();
  await page.getByRole("button", { name: "Tous mes refuges" }).click();
  await expect(page.getByRole("heading", { name: "Choisis un refuge" })).toBeFocused();
});

/** Les couleurs et les apparitions ont fini de bouger. */
for (const held of ["écriture", "relecture du droit"] as const) {
  for (const [how, left] of [["publication directe retirée", [habilitation(FIRST, "gardien", false), habilitation(SECOND)]], ["droit perdu", [habilitation(SECOND)]]] as const) {
    test(`refus sur un refuge quitté, ${held} en retard, ${how} : l'autre refuge garde sa saisie`, async ({ page }) => {
      const base = await open(page, { habilitations: [habilitation(), habilitation(SECOND)] });
      await page.getByRole("button", { name: /Refuge Fictif des Essais/ }).click();
      await expect(field(page, "Ouverture du refuge")).toBeVisible();
      let release = () => {};
      const wait = new Promise<void>((resolve) => { release = resolve; });
      if (held === "écriture") base.heldWrite = wait;
      else {
        base.heldSpace = wait;
        base.refuse.add("refuge_declarer");
      }
      base.habilitations = [...left];
      const asked = page.waitForRequest(held === "écriture" ? /rpc\/refuge_declarer/ : /rpc\/refuge_mon_espace/);
      await press(page, "Ouverture du refuge", "Refuge fermé");
      await asked;
      base.refuse.clear();

      await page.getByRole("button", { name: "Tous mes refuges" }).click();
      await page.getByRole("button", { name: /Cabane Imaginaire/ }).click();
      await press(page, "Restriction", "Ajouter");
      const text = page.getByRole("form", { name: "Restriction" }).locator("textarea");
      await text.fill("Passerelle fictive retirée");

      const answered = page.waitForResponse(held === "écriture" ? /rpc\/refuge_declarer/ : /rpc\/refuge_mon_espace/);
      release();
      await answered;
      await page.waitForTimeout(500);
      await expect(page.getByRole("heading", { level: 2, name: "Cabane Imaginaire" })).toBeVisible();
      await expect(text).toHaveValue("Passerelle fictive retirée");

      await page.getByRole("form", { name: "Restriction" }).getByRole("button", { name: "Enregistrer" }).click();
      await expect(field(page, "Restriction")).toContainText("Déclaré");
      expect(writes(base).at(-1)?.args).toMatchObject({ p_structure: SECOND, p_champ: "restrictions" });
    });
  }
}

for (const [how, after, remaining, name] of [
  ["les deux droits perdus, un troisième refuge reste", [habilitation(THIRD)], THIRD, "Gîte Inventé"],
  ["premier refuge rétrogradé par une réponse « en attente », second perdu", [habilitation(FIRST, "gardien", false)], FIRST, "Refuge Fictif des Essais"],
] as const) {
  test(`relecture tardive, ${how} : la saisie ne change pas de refuge`, async ({ page }) => {
    const demoted = remaining === FIRST;
    const before = [habilitation(), habilitation(SECOND), ...(demoted ? [] : [habilitation(THIRD)])];
    const base = await open(page, { habilitations: before });
    await page.getByRole("button", { name: /Refuge Fictif des Essais/ }).click();
    await expect(field(page, "Ouverture du refuge")).toBeVisible();
    let release = () => {};
    base.heldSpace = new Promise<void>((resolve) => { release = resolve; });
    // Rétrogradé : la base accepte mais met en attente. Sinon elle refuse.
    if (demoted) base.habilitations = [...after, habilitation(SECOND)];
    else base.refuse.add("refuge_declarer");
    const asked = page.waitForRequest(/rpc\/refuge_mon_espace/);
    await press(page, "Ouverture du refuge", "Refuge fermé");
    await asked;
    base.refuse.clear();

    await page.getByRole("button", { name: "Tous mes refuges" }).click();
    await page.getByRole("button", { name: /Cabane Imaginaire/ }).click();
    await press(page, "Restriction", "Ajouter");
    await page.getByRole("form", { name: "Restriction" }).locator("textarea").fill("Passerelle fictive retirée");
    base.habilitations = [...after];
    const sent = writes(base).length;

    release();
    await expect(page.getByText("Tu n’as plus le droit de modifier « Cabane Imaginaire » (2 500 m · FR).")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name })).toBeFocused();
    await expect(page.locator("textarea")).toHaveCount(0);
    await expect(field(page, "Restriction")).toBeVisible();
    expect(writes(base)).toHaveLength(sent);
  });
}

const settled = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));

const full = (): Row[] => [
  row("ouverture", "ferme", { fin: day(30) }),
  row("information", LONG, { validite_jours: 7 }),
  row("restrictions", LONG.slice(0, 300), { validite_jours: 7, debut: day(-30), declare_le: day(-30), confirme_le: day(-30) }),
  row("capacite", "42"),
  row("eau", "non", { debut: day(15), fin: day(25) }),
  row("repas", "oui", { etat: "en_attente", de_moi: false }),
];

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`écran ${colorScheme}`, () => {
    test.use({ colorScheme });
    test("axe sans violation, cibles de 44 px, aucun défilement horizontal", async ({ page }) => {
      await page.setViewportSize({ width: 412, height: 900 });
      await open(page, { rows: full() });
      await fold(page, "Eau et services").click();
      await fold(page, "Places").click();
      const tall = async (...selectors: string[]) => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
        for (const selector of selectors) {
          const targets = await page.locator(".gardien").locator(selector).all();
          expect(targets.length, selector).toBeGreaterThan(0);
          for (const target of targets) expect((await target.boundingBox())!.height, selector).toBeGreaterThanOrEqual(44);
        }
      };
      await press(page, "Places", "Saisir");
      await tall("button", "input[type=number]", "input[type=date]");
      await press(page, "Gardiennage", "Avec des dates");
      await tall(".gardien-choix label", "input[type=date]");
      await press(page, "Information exceptionnelle", "Ajouter");
      await tall("textarea", "input[type=date]");
      await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
      await expect(page.getByRole("group", { name: "Avant d’enregistrer" })).toBeVisible();
      await tall("button");
      await settled(page);
      // « Retirer » tient sur une ligne, même seul sous une période à venir.
      for (const button of await page.locator(".gardien").getByRole("button", { name: "Retirer", exact: true }).all()) {
        expect((await button.boundingBox())!.height).toBeLessThan(56);
      }
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
    });
  });
}

test("saisie refusée : le message dit ce qu'il faut pour ce champ", async ({ page }) => {
  const base = await open(page);
  await press(page, "Gardiennage", "Avec des dates");
  const choice = page.getByRole("form", { name: "Gardiennage" });
  await choice.getByRole("button", { name: "Enregistrer" }).click();
  await expect(choice.locator(".notice")).toHaveText("Coche une valeur.");
  await fold(page, "Places").click();
  await press(page, "Places", "Saisir");
  const places = page.getByRole("form", { name: "Places", exact: true });
  await places.locator("input[type=number]").fill("1000");
  await places.getByRole("button", { name: "Enregistrer" }).click();
  await expect(places.locator(".notice")).toHaveText("Nombre refusé. Écris un entier de 0 à 999.");
  await press(page, "Restriction", "Ajouter");
  const text = page.getByRole("form", { name: "Restriction" });
  await text.getByRole("button", { name: "Enregistrer" }).click();
  await expect(text.locator(".notice")).toContainText("Un texte fait 3 à 500 caractères");
  expect(writes(base)).toEqual([]);
});

for (const [who, direct, said] of [
  ["publication directe : le plafond est celui du champ", true, "Trop de déclarations en cours pour ce champ. Retires-en une avant d’en ajouter."],
  ["contributeur : le plafond est celui des propositions en attente du refuge", false, "Trop de propositions en attente pour ce refuge, tous champs confondus. Retires-en une sous « En attente de validation » avant d’en envoyer une autre."],
] as const) {
  test(`plafond atteint, ${who}`, async ({ page }) => {
    await open(page, { habilitations: [habilitation(FIRST, direct ? "gardien" : "contributeur", direct)], capped: new Set(["refuge_declarer"]) });
    await press(page, "Accès", "Restreint");
    await expect(field(page, "Accès").locator(".notice")).toHaveText(said);
  });
}

test("jusqu'à quand : la date à reconfirmer est dite, une période passée de sa durée se dit non reconfirmée", async ({ page }) => {
  const old = day(-40);
  await open(page, { rows: [
    row("reservation", "obligatoire", { validite_jours: 90 }),
    row("acces", "restreint", { validite_jours: 7, fin: day(3) }),
    row("gardiennage", "garde", { validite_jours: 30, debut: old, declare_le: old, confirme_le: old }),
    row("ouverture", "ferme", { validite_jours: 14, debut: day(20), fin: day(30), declare_le: old, confirme_le: old }),
  ] });
  await expect(field(page, "Réservation")).toContainText(`à reconfirmer après le ${declaredDay(day(90))}`);
  // La période finit avant : rien à reconfirmer. Périmée : « À actualiser » le dit déjà.
  await expect(field(page, "Accès")).toContainText("Actuel");
  await expect(field(page, "Accès")).not.toContainText("à reconfirmer");
  await expect(field(page, "Gardiennage")).toContainText("À actualiser");
  await expect(field(page, "Gardiennage")).not.toContainText("à reconfirmer");
  await expect(page.getByRole("group", { name: "À venir" })).toContainText("pas reconfirmé depuis");
});

test.describe("au téléphone, 375 px", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("relecture en panne après un geste : « peut-être plus à jour » reste à l'écran", async ({ page }) => {
    const base = await open(page, { rows: [row("presence", "absent", { fin: day(), validite_jours: 1 })] });
    await expect(field(page, "Gardien sur place")).toContainText("Actuel");
    base.down.add("refuge_declarer").add("refuge_mes_declarations");
    await press(page, "Gardien sur place", "Sur place");
    await expect(field(page, "Gardien sur place")).toContainText("La base n’a pas répondu.");
    await expect(page.getByText("ce qui est affiché n’est peut-être plus à jour")).toBeInViewport({ ratio: 1 });
  });

  test("relecture en panne : l'avertissement collé ne cache pas le bouton qui prend le clavier", async ({ page }) => {
    const base = await open(page, { rows: [row("presence", "absent", { fin: day(), validite_jours: 1 })] });
    await expect(field(page, "Gardien sur place")).toContainText("Actuel");
    base.down.add("refuge_declarer").add("refuge_mes_declarations");
    await press(page, "Gardien sur place", "Sur place");
    await expect(page.getByText("ce qui est affiché n’est peut-être plus à jour")).toBeInViewport({ ratio: 1 });
    // Un bouton amené sous l'avertissement, comme en remontant la page au clavier.
    const button = field(page, "Réservation").getByRole("button", { name: "Obligatoire", exact: true });
    await button.evaluate((node) => window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - 20));
    await button.focus();
    const warning = (await page.locator(".gardien-releve").boundingBox())!;
    expect((await button.boundingBox())!.y).toBeGreaterThanOrEqual(warning.y + warning.height);
  });

  test("texte long : la réponse tient dans l'écran, sans recopier le texte", async ({ page }) => {
    await open(page, { rows: [row("restrictions", LONG.slice(0, 450), { validite_jours: 14 })] });
    const group = field(page, "Restriction");
    await press(page, "Restriction", "Ajouter");
    const form = page.getByRole("form", { name: "Restriction" });
    await form.locator("textarea").fill(LONG.slice(0, 440));
    await form.getByRole("button", { name: "Enregistrer" }).click();
    const answer = group.locator("[data-retour]");
    await expect(answer).toHaveText("Déclaré : ton texte est enregistré.");
    await expect(answer).toBeInViewport({ ratio: 1 });
    // Depuis la première des deux valeurs, loin au-dessus du message.
    await group.getByRole("button", { name: "Toujours vrai" }).first().click();
    await expect(answer).toHaveText("Reconfirmé : Restriction.");
    await expect(answer).toBeInViewport({ ratio: 1 });
  });

  test("la limite d'un champ se lit avant ses boutons, les actions discrètes s'alignent sur le texte", async ({ page }) => {
    await open(page, { habilitations: [habilitation(), habilitation(SECOND)], rows: [row("gardiennage", "non-garde")] });
    await page.getByRole("button", { name: /Refuge Fictif des Essais/ }).click();
    const top = async (name: string, selector: string) => (await field(page, name).locator(selector).first().boundingBox())!;
    for (const [name, limit, button] of [
      ["Gardien sur place", "À redire chaque jour.", "Sur place"],
      ["Local hors gardiennage (local d’hiver)", "Accessible ne promet pas une place.", "Accessible"],
    ]) {
      const help = (await field(page, name).getByText(limit).boundingBox())!;
      expect(help.y, name).toBeLessThan((await field(page, name).getByRole("button", { name: button, exact: true }).boundingBox())!.y);
    }
    const left = (await top("Gardiennage", "h3")).x;
    for (const name of ["Toujours vrai", "Avec des dates"]) {
      const link = field(page, "Gardiennage").getByRole("button", { name, exact: true });
      expect((await link.boundingBox())!.x, name).toBeCloseTo(left, 0);
      await expect(link).toHaveCSS("text-decoration-line", "none");
    }
    expect((await page.getByRole("button", { name: "Tous mes refuges" }).boundingBox())!.x).toBeCloseTo(left, 0);
    await field(page, "Gardiennage").getByRole("button", { name: "Retirer", exact: true }).click();
    const ask = (await field(page, "Gardiennage").getByRole("button", { name: "Retirer cette annonce" }).boundingBox())!;
    const cancel = (await field(page, "Gardiennage").getByRole("button", { name: "Annuler" }).boundingBox())!;
    // Passé à la ligne, le bouton de retrait repart du bord du texte.
    if (ask.y > cancel.y) expect(ask.x).toBeCloseTo(left, 0);
    const gap = (await field(page, "Gardiennage").getByRole("button", { name: "Toujours vrai" }).boundingBox())!;
    expect(cancel.x - (gap.x + gap.width)).toBeGreaterThanOrEqual(16);
  });
});

test("captures de l'espace gardien", async ({ page }) => {
  const folder = process.env.GARDIEN_CAPTURES;
  test.skip(!folder, "captures à la demande");
  test.setTimeout(300_000);
  const base = await open(page, { rows: full() });
  const shot = async (name: string) => {
    for (const width of [412, 768, 1280]) {
      for (const scheme of ["light", "dark"] as const) {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: scheme });
        await settled(page);
        await page.screenshot({ path: `${folder}/${name}-${width}-${scheme}.png`, fullPage: true });
      }
    }
  };
  await expect(field(page, "Ouverture du refuge")).toBeVisible();
  await press(page, "Restriction", "Ajouter");
  await press(page, "Ouverture du refuge", "Bâtiment ouvert au public");
  await shot("refuge");
  await fold(page, "Eau et services").click();
  await fold(page, "Places").click();
  await shot("refuge-deplie");
  await page.reload();
  await expect(field(page, "Ouverture du refuge")).toBeVisible();
  await shot("refuge-ferme");
  await field(page, "Ouverture du refuge").screenshot({ path: `${folder}/chevauchement.png` });
  base.habilitations = [habilitation(), habilitation(SECOND, "contributeur", false)];
  await page.reload();
  await expect(page.getByRole("button", { name: /Cabane Imaginaire/ })).toBeVisible();
  await shot("liste");
  base.habilitations = [];
  await page.reload();
  await expect(page.getByText("Aucun refuge n’est rattaché à ce compte.")).toBeVisible();
  await shot("sans-droit");
  base.requests = [request(), request({ id: "q2", structure: THIRD, etat: "refusee", traitee_le: day(), motif: "Lien fictif non vérifié." })];
  await page.reload();
  await ask(page).getByLabel("Chercher ton refuge").fill("i");
  await expect(ask(page).getByRole("button", { name: /^Choisir / }).first()).toBeVisible();
  await shot("demande");
  base.requests = [];
  // Deux fermetures en cours, puis une saisie de même début que l'une : la base la remplacerait.
  base.habilitations = [habilitation()];
  base.rows = [row("ouverture", "ferme", { id: "longue", debut: day(-5), fin: day(30) }), row("ouverture", "ferme", { id: "jour", fin: day(3) })];
  await page.reload();
  await dated(page, "Ouverture du refuge", "Refuge fermé", day(10));
  await shot("remplacement");
  base.habilitations = [habilitation(), habilitation(SECOND)];
  await page.reload();
  await page.getByRole("button", { name: /Refuge Fictif des Essais/ }).click();
  base.habilitations = [habilitation(SECOND)];
  await press(page, "Gardiennage", "Période gardée");
  await expect(page.getByText("Tu n’as plus le droit")).toBeVisible();
  await shot("droit-perdu");
  base.habilitations = [habilitation(), habilitation(SECOND)];
  base.catalogueDown = true;
  await page.reload();
  await expect(page.getByText("Les noms des refuges n’ont pas pu être chargés.")).toBeVisible();
  await shot("sans-noms");
  base.catalogueDown = false;
  base.habilitations = [habilitation()];
  base.rows = [row("acces", "perturbe", { id: "ouverte" })];
  await page.reload();
  await dated(page, "Accès", "Restreint", day());
  await shot("remplacement-sans-fin");
});
