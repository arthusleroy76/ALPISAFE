import { createHash } from "node:crypto";
import type { Page, Route } from "@playwright/test";
import { expect, openFold, openMap, test } from "./support";

/**
 * Serveur de parcours « sans-camptocamp » (voir playwright.config.ts) : comptes allumés, URL Supabase factice.
 * Tout appel est intercepté ici avec `page.route`. Aucune vraie base : la sécurité de la base est relue dans
 * `tests/unit/partage-migration-sql.test.ts`. Positions, jetons et comptes ci-dessous sont fictifs.
 */
const SUPABASE = "http://127.0.0.1:54321";
const USER = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "fixe@exemple.test" };
const SHARE_ID = "33333333-3333-3333-3333-333333333333";
const PASSWORD = "un-mot-de-passe-solide";
const TOKEN = "fictifFictifFictifFictifFictifFictifFictif0".slice(0, 43).padEnd(43, "0");
const START = { latitude: 45.0, longitude: 6.0, accuracy: 5 };
const MOVED = { latitude: 45.001, longitude: 6.0, accuracy: 5 };

async function json(route: Route, status: number, body: unknown) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

async function mockAuth(page: Page) {
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) =>
    json(route, 200, { access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: "rafraichissement-factice", user: USER }),
  );
  await page.route(`${SUPABASE}/auth/v1/logout*`, (route) => route.fulfill({ status: 204, body: "" }));
}

async function signIn(page: Page) {
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(USER.email);
  await panel.getByLabel("Mot de passe").fill(PASSWORD);
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${USER.email}`)).toBeVisible();
}

type Call = { fn: string; body: Record<string, unknown> };

/** Les quatre fonctions SQL du partage, simulées : chaque appel est gardé pour être relu par le test. */
async function mockShareRpc(page: Page, { createFails = null as null | { code: string; message: string } } = {}) {
  const calls: Call[] = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/*`, async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const fn = new URL(request.url()).pathname.split("/").pop()!;
    const body = request.postDataJSON() as Record<string, unknown>;
    calls.push({ fn, body });
    if (fn === "creer_partage") return createFails ? json(route, 400, { ...createFails, details: "", hint: "" }) : json(route, 200, SHARE_ID);
    if (fn === "envoyer_positions") return json(route, 200, (body.p_points as unknown[]).length);
    return route.fulfill({ status: 204, body: "" });
  });
  return calls;
}

async function startTrack(page: Page, context: import("@playwright/test").BrowserContext, baseURL: string | undefined) {
  await context.grantPermissions(["geolocation"], { origin: baseURL });
  await context.setGeolocation(START);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Enregistrer ma trace" }).click();
  await expect(page.getByRole("status").filter({ hasText: "précision ± 5 m" })).toBeVisible();
}

test("comptes allumés mais déconnecté : aucun bouton de partage", async ({ page }) => {
  await mockAuth(page);
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await expect(page.getByRole("button", { name: "Enregistrer ma trace" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Partager ma trace en direct" })).toHaveCount(0);
});

test("propriétaire : crée un lien avec le jeton dans le fragment, envoie ses points, met en pause, puis révoque", async ({ page, context, baseURL }) => {
  await mockAuth(page);
  const calls = await mockShareRpc(page);
  await signIn(page);
  await openMap(page);
  await startTrack(page, context, baseURL);

  await page.getByRole("button", { name: "Partager ma trace en direct" }).click();
  await expect(page.getByRole("radio", { name: "3 jours" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "4 heures", exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "24 heures" }).check();

  // Un lien qui n'est pas chez Garmin est refusé avant tout envoi.
  await page.getByLabel("Lien Garmin LiveTrack (facultatif)").fill("https://exemple.test/livetrack");
  await page.getByRole("button", { name: "Créer le lien" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Ce n’est pas un lien LiveTrack" })).toBeVisible();
  expect(calls.filter((c) => c.fn === "creer_partage")).toHaveLength(0);

  await page.getByLabel("Lien Garmin LiveTrack (facultatif)").fill("https://livetrack.garmin.com/session/exemple-fictif");
  await page.getByRole("button", { name: "Créer le lien" }).click();
  await expect(page.getByText("Ton lien est prêt. Si les mises à jour s’arrêtent, tes proches verront l’heure de la dernière position reçue.")).toBeVisible();
  await expect(page.getByText("Un lien transféré reste utilisable tant qu’il est valide.")).toBeVisible();

  const link = await page.getByLabel("Lien à donner à tes proches").inputValue();
  expect(link).toMatch(/\/fr\/suivi#[A-Za-z0-9_-]{43}$/);
  const token = link.split("#")[1];
  const created = calls.find((c) => c.fn === "creer_partage")!.body;
  // Seule l'empreinte part vers le serveur, jamais le jeton lui-même.
  expect(created.p_empreinte).toBe(createHash("sha256").update(token).digest("hex"));
  expect(JSON.stringify(created)).not.toContain(token);
  expect(created.p_duree_heures).toBe(24);
  expect(created.p_livetrack).toBe("https://livetrack.garmin.com/session/exemple-fictif");
  expect(created.p_mapshare).toBeNull();

  // Un point mesuré après la création part par lot, avec l'identifiant du partage.
  await context.setGeolocation(MOVED);
  await expect.poll(() => calls.some((c) => c.fn === "envoyer_positions")).toBe(true);
  const sent = calls.find((c) => c.fn === "envoyer_positions")!.body;
  expect(sent.p_partage).toBe(SHARE_ID);
  expect((sent.p_points as Array<{ lat: number }>)[0].lat).toBeCloseTo(45.001, 3);

  await page.getByRole("button", { name: "Mettre le partage en pause" }).click();
  await expect(page.getByText("Partage en pause", { exact: false })).toBeVisible();
  expect(calls.filter((c) => c.fn === "changer_etat_partage").at(-1)!.body).toEqual({ p_partage: SHARE_ID, p_etat: "pause" });

  // En pause, plus aucun point ne part.
  const before = calls.filter((c) => c.fn === "envoyer_positions").length;
  await context.setGeolocation({ latitude: 45.01, longitude: 6.0, accuracy: 5 });
  await page.waitForTimeout(600);
  expect(calls.filter((c) => c.fn === "envoyer_positions")).toHaveLength(before);

  await page.getByRole("button", { name: "Révoquer le lien" }).click();
  await expect(page.getByRole("button", { name: "Partager ma trace en direct" })).toBeVisible();
  expect(calls.filter((c) => c.fn === "changer_etat_partage").at(-1)!.body).toEqual({ p_partage: SHARE_ID, p_etat: "revoque" });
});

test("propriétaire : le lien reste ouvert après un rechargement, avec le même jeton", async ({ page, context, baseURL }) => {
  await mockAuth(page);
  await mockShareRpc(page);
  await signIn(page);
  await openMap(page);
  await startTrack(page, context, baseURL);
  await page.getByRole("button", { name: "Partager ma trace en direct" }).click();
  await page.getByRole("button", { name: "Créer le lien" }).click();
  const link = await page.getByLabel("Lien à donner à tes proches").inputValue();
  await page.reload();
  await expect(page.getByLabel("Lien à donner à tes proches")).toHaveValue(link);
});

test("propriétaire : 5 partages ouverts, le refus est dit clairement", async ({ page }) => {
  await mockAuth(page);
  await mockShareRpc(page, { createFails: { code: "P0001", message: "partages_limite" } });
  await signIn(page);
  await openMap(page);
  await openFold(page, "Enregistrer avec le GPS");
  await page.getByRole("button", { name: "Partager ma trace en direct" }).click();
  await page.getByRole("button", { name: "Créer le lien" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "5 partages ouverts" })).toBeVisible();
});

type ViewOptions = { etat: string; points?: Array<{ ageMin: number; lat: number; lon: number }>; livetrack?: string | null };

/** Réponse de `voir_partage` : les âges sont comptés depuis le moment de la requête, pour des états stables. */
async function mockView(page: Page, options: ViewOptions) {
  const bodies: Array<Record<string, unknown>> = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/voir_partage`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    bodies.push(route.request().postDataJSON() as Record<string, unknown>);
    const now = Date.now();
    const iso = (ms: number) => new Date(ms).toISOString();
    const points = (options.points ?? []).map((p) => [p.lat, p.lon, 8, iso(now - p.ageMin * 60_000), iso(now - p.ageMin * 60_000 + 4_000)]);
    await json(route, 200, { etat: options.etat, maintenant: iso(now), expire_le: iso(now + 3_600_000), livetrack: options.livetrack ?? null, mapshare: null, points });
  });
  return bodies;
}

const RECENT = [{ ageMin: 6, lat: 45.0, lon: 6.0 }, { ageMin: 3, lat: 45.001, lon: 6.0 }, { ageMin: 1, lat: 45.002, lon: 6.0 }];

test("proches : partage actif, dernier point avec heures et précision, liens Garmin externes, rappel visible", async ({ page }) => {
  const bodies = await mockView(page, { etat: "actif", points: RECENT, livetrack: "https://livetrack.garmin.com/session/exemple-fictif" });
  await page.goto(`/fr/suivi#${TOKEN}`);
  await expect(page.getByRole("status").filter({ hasText: "Partage actif" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Carte de la trace partagée" })).toBeVisible();
  await expect(page.getByText("Dernière position il y a", { exact: false })).toBeVisible();
  await expect(page.getByText("Mesurée à", { exact: false })).toContainText("reçue à");
  await expect(page.getByText("± 8 m").first()).toBeVisible();
  const garmin = page.getByRole("link", { name: "Ouvrir LiveTrack (Garmin)" });
  await expect(garmin).toHaveAttribute("href", "https://livetrack.garmin.com/session/exemple-fictif");
  await expect(garmin).toHaveAttribute("rel", "noopener noreferrer");
  await expect(page.getByText("Ce n’est ni un SOS, ni une détection d’accident", { exact: false })).toBeVisible();
  // Le jeton lu dans le fragment est le seul secret envoyé, au seul `voir_partage`.
  expect(bodies[0]).toEqual({ p_jeton: TOKEN });
});

test("proches : point ancien, sans jamais parler d'arrêt ni d'accident", async ({ page }) => {
  await mockView(page, { etat: "actif", points: [{ ageMin: 40, lat: 45.0, lon: 6.0 }, { ageMin: 39, lat: 45.001, lon: 6.0 }] });
  await page.goto(`/fr/suivi#${TOKEN}`);
  const status = page.getByRole("status").filter({ hasText: "Point ancien" });
  await expect(status).toBeVisible();
  await expect(status).toContainText("Ce n’est pas forcément un arrêt");
});

for (const [etat, titre] of [["pause", "Partage en pause"], ["termine", "Partage terminé"], ["expire", "Lien expiré"], ["revoque", "Lien révoqué"], ["inconnu", "Lien inconnu"]] as const) {
  test(`proches : état « ${etat} »`, async ({ page }) => {
    await mockView(page, { etat, points: etat === "pause" ? RECENT : [] });
    await page.goto(`/fr/suivi#${TOKEN}`);
    await expect(page.getByRole("status").filter({ hasText: titre })).toBeVisible();
    if (etat !== "pause") await expect(page.getByRole("region", { name: "Carte de la trace partagée" })).toHaveCount(0);
  });
}

test("proches : lien sans jeton, aucun appel", async ({ page, network }) => {
  await page.goto("/fr/suivi");
  await expect(page.getByText("Ce lien est incomplet.", { exact: false })).toBeVisible();
  expect(network.requests.some((r) => r.url.includes("rpc/voir_partage"))).toBe(false);
});

/** Réponse simulée qui tombe en panne après la première : le relais de lecture échoue. */
async function mockViewThenFail(page: Page, points: Array<{ ageMin: number; lat: number; lon: number }>) {
  let calls = 0;
  await page.route(`${SUPABASE}/rest/v1/rpc/voir_partage`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    calls += 1;
    if (calls > 1) return json(route, 500, { message: "panne simulée" });
    const now = Date.now();
    const iso = (ms: number) => new Date(ms).toISOString();
    const rows = points.map((p) => [p.lat, p.lon, 8, iso(now - p.ageMin * 60_000), iso(now - p.ageMin * 60_000 + 4_000)]);
    await json(route, 200, { etat: "actif", maintenant: iso(now), expire_le: iso(now + 3_600_000), livetrack: null, mapshare: null, points: rows });
  });
}

for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`proches : état, âge, coordonnées, bouton et rappel dans le premier écran à ${size.width}×${size.height}`, async ({ page }) => {
    await page.setViewportSize(size);
    await mockView(page, { etat: "actif", points: RECENT });
    await page.goto(`/fr/suivi#${TOKEN}`);
    const parts = [
      page.getByRole("status").filter({ hasText: "Partage actif" }),
      page.getByText("Dernière position il y a", { exact: false }),
      page.getByText("45.00200"),
      page.getByRole("button", { name: "Copier les coordonnées" }),
      page.getByText("appelle les secours (112)", { exact: false }),
    ];
    for (const part of parts) {
      await expect(part).toBeVisible();
      await expect(part).toBeInViewport({ ratio: 1 });
    }
    const tops = await Promise.all(parts.map(async (part) => (await part.boundingBox())!.y));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    const map = page.getByRole("region", { name: "Carte de la trace partagée" });
    expect((await map.boundingBox())!.y).toBeGreaterThan(tops[4]);
    await page.screenshot({ path: `test-results/suivi-actif-${size.width}.png` });
  });
}

test("proches : coordonnées détaillées et copie, avec message de réussite", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockView(page, { etat: "actif", points: RECENT });
  await page.goto(`/fr/suivi#${TOKEN}`);
  await expect(page.getByText("Latitude")).toBeVisible();
  await expect(page.getByText("45.00200")).toBeVisible();
  await expect(page.getByText("6.00000")).toBeVisible();
  await expect(page.getByText("± 8 m").first()).toBeVisible();
  await page.getByRole("button", { name: "Copier les coordonnées" }).click();
  await expect(page.getByText("Coordonnées copiées.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^45\.00200, 6\.00000 \(mesurée le \d\d\/\d\d à \d\d:\d\d, précision ± 8 m\)$/);
});

test("proches : copie refusée, message d'échec avec les coordonnées toujours lisibles", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("refusé")) }, configurable: true });
  });
  await mockView(page, { etat: "actif", points: RECENT });
  await page.goto(`/fr/suivi#${TOKEN}`);
  await page.getByRole("button", { name: "Copier les coordonnées" }).click();
  await expect(page.getByText("La copie n’a pas marché", { exact: false })).toBeVisible();
  await expect(page.getByText("45.00200")).toBeVisible();
});

test("proches : la page ne dit « en direct » qu'avec une position récente", async ({ page }) => {
  await mockView(page, { etat: "actif", points: RECENT });
  await page.goto(`/fr/suivi#${TOKEN}`);
  await expect(page.getByText("La position partagée par quelqu’un")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Partage actif" })).toContainText("récente");
});

test("proches : point ancien, âge en clair, jamais « en direct »", async ({ page }) => {
  await mockView(page, { etat: "actif", points: [{ ageMin: 40, lat: 45.0, lon: 6.0 }, { ageMin: 39, lat: 45.001, lon: 6.0 }] });
  await page.goto(`/fr/suivi#${TOKEN}`);
  await expect(page.getByText("Dernière position il y a 39 min")).toBeVisible();
  await expect(page.getByText("45.00100")).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/en direct/i);
  await page.screenshot({ path: "test-results/suivi-ancien-1440.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "test-results/suivi-ancien-375.png" });
});

test("proches : connexion perdue, la vue datée garde le dernier point et l'âge continue de croître", async ({ page }) => {
  await page.clock.install();
  await mockViewThenFail(page, RECENT);
  await page.goto(`/fr/suivi#${TOKEN}`);
  await expect(page.getByText("Dernière position il y a 1 min")).toBeVisible();
  await page.clock.fastForward(35_000);
  const lost = page.getByRole("status").filter({ hasText: "Connexion perdue" });
  await expect(lost).toBeVisible();
  await expect(lost).toContainText("Cette vue date de");
  await expect(lost).not.toContainText("Point ancien");
  await expect(page.getByText("45.00200")).toBeVisible();
  await expect(page.getByText("Dernière position connue", { exact: false })).toBeVisible();
  await expect(page.getByText("Position partagée")).toBeVisible();
  await page.screenshot({ path: "test-results/suivi-perdue-1440.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "test-results/suivi-perdue-375.png" });
  // L'horloge locale avance : l'âge affiché ne reste pas figé à celui de la dernière réponse.
  await page.clock.fastForward(20 * 60_000);
  await expect(page.getByText("Dernière position connue il y a 2", { exact: false })).toBeVisible();
});

for (const etat of ["termine", "expire", "revoque", "inconnu"]) {
  test(`proches : état terminal « ${etat} », ni coordonnées ni carte ni bouton de copie`, async ({ page }) => {
    await mockView(page, { etat, points: [] });
    await page.goto(`/fr/suivi#${TOKEN}`);
    await expect(page.getByRole("status")).toBeVisible();
    await expect(page.getByText("Latitude")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copier les coordonnées" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Carte de la trace partagée" })).toHaveCount(0);
    await expect(page.getByText("appelle les secours (112)", { exact: false })).toBeVisible();
  });
}

test("proches : un dernier point d'hier est écrit avec son jour, à l'écran et dans le texte copié", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockView(page, { etat: "actif", points: [{ ageMin: 26 * 60, lat: 45.0, lon: 6.0 }, { ageMin: 25 * 60, lat: 45.001, lon: 6.0 }] });
  await page.goto(`/fr/suivi#${TOKEN}`);
  const day = await page.evaluate(() => new Date(Date.now() - 25 * 3_600_000).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" }));
  await expect(page.getByText("Mesurée à", { exact: false })).toContainText(day);
  await expect(page.getByText("Heure de mesure").locator("xpath=following-sibling::dd")).toContainText(day);
  await page.getByRole("button", { name: "Copier les coordonnées" }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^45\.00100, 6\.00000 \(mesurée le \d\d\/\d\d à \d\d:\d\d, précision ± 8 m\)$/);
});
