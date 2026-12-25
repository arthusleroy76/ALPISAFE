import type { Page, Route } from "@playwright/test";
import { expect, explorer, goToStep, importTrack, openMap, test } from "./support";

/**
 * Serveur de parcours « sans-camptocamp » (voir playwright.config.ts), construit avec les comptes allumés
 * et une URL Supabase factice : aucun appel ne part vers un vrai projet Supabase, tout est intercepté ici
 * avec `page.route`, comme dans `comptes-sans-camptocamp.spec.ts`.
 */
const SUPABASE = "http://127.0.0.1:54321";
type User = { id: string; aud: string; role: string; email: string };
const SESSION_USER: User = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "fixe@exemple.test" };
const OTHER_USER: User = { id: "22222222-2222-2222-2222-222222222222", aud: "authenticated", role: "authenticated", email: "autre@exemple.test" };
const PASSWORD = "un-mot-de-passe-solide";

async function fulfillJson(route: Route, status: number, body: unknown) {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** Un jeton factice par utilisateur, pour que le mock de `sorties` sache qui appelle (comme le ferait la RLS). */
async function mockSupabaseAuth(page: Page, { users = [SESSION_USER] }: { users?: User[] } = {}) {
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) => {
    const submitted = route.request().postDataJSON() as { email?: string };
    const user = users.find((candidate) => candidate.email === submitted.email) ?? SESSION_USER;
    return fulfillJson(route, 200, {
      access_token: `jeton-${user.id}`, token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: `rafraichissement-${user.id}`, user,
    });
  });
  await page.route(`${SUPABASE}/auth/v1/logout*`, (route) => route.fulfill({ status: 204, body: "" }));
}

type Row = { id: string; title: string; saved_at: string; updated_at: string; data: unknown };
type Upsert = { headers: Record<string, string>; body: Row & { user_id?: string } };

function userIdFromAuth(headers: Record<string, string>): string | null {
  return headers["authorization"]?.match(/^Bearer jeton-(.+)$/)?.[1] ?? null;
}

/** Simule la table `public.sorties`, une ligne par (utilisateur, id) : la RLS n'est pas rejouée ici, seulement sa relecture dans le SQL (voir le test unitaire dédié). */
async function mockSorties(page: Page, { limitReached = false, listFails = false }: { limitReached?: boolean; listFails?: boolean } = {}) {
  const rows = new Map<string, Row>();
  const upserts: Upsert[] = [];
  const calls: Array<{ method: string; url: string }> = [];
  await page.route(`${SUPABASE}/rest/v1/sorties*`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    calls.push({ method, url: request.url() });
    const headers = await request.allHeaders();
    const userId = userIdFromAuth(headers);
    const idFilter = url.searchParams.get("id");
    const id = idFilter?.startsWith("eq.") ? idFilter.slice(3) : null;
    const rowKey = (rowId: string) => key(userId ?? "", rowId);

    if (method === "GET" && url.searchParams.get("select") === "data") {
      const row = id ? rows.get(rowKey(id)) : undefined;
      return fulfillJson(route, 200, row ? { data: row.data } : null);
    }
    if (method === "GET") {
      if (listFails) return fulfillJson(route, 500, { message: "Internal Server Error" });
      const list = [...rows.entries()]
        .filter(([storageKey]) => storageKey.startsWith(`${userId}:`))
        .map(([, { id, title, saved_at, updated_at }]) => ({ id, title, saved_at, updated_at }))
        .sort((a, b) => b.saved_at.localeCompare(a.saved_at));
      return fulfillJson(route, 200, list);
    }
    if (method === "POST") {
      const body = request.postDataJSON() as Row & { user_id?: string };
      upserts.push({ headers, body });
      if (limitReached) return fulfillJson(route, 400, { code: "P0001", message: "sorties_limite", details: "", hint: "" });
      rows.set(rowKey(body.id), { id: body.id, title: body.title, saved_at: body.saved_at, updated_at: new Date().toISOString(), data: body.data });
      return route.fulfill({ status: 201, body: "" });
    }
    if (method === "DELETE") {
      if (id) rows.delete(rowKey(id));
      return route.fulfill({ status: 204, body: "" });
    }
    return route.continue();
  });
  return { upserts, calls, seed: (userId: string, row: Row) => rows.set(key(userId, row.id), row) };
}

function key(userId: string, id: string) {
  return `${userId}:${id}`;
}

async function signIn(page: Page, email = SESSION_USER.email) {
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(email);
  await panel.getByLabel("Mot de passe").fill(PASSWORD);
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${email}`)).toBeVisible();
}

async function openOuting(page: Page, file = "montee-fictive.gpx") {
  await openMap(page);
  await importTrack(page, file);
  await page.getByRole("tab", { name: "Organisation" }).click();
  await goToStep(page, "Fiche");
}

/** L'identifiant choisi par l'appareil (`crypto.randomUUID`) n'est connu qu'après l'enregistrement local. */
async function idOf(page: Page, title: string): Promise<string> {
  const id = await page.evaluate(
    (wanted) =>
      new Promise<string | null>((resolve) => {
        const request = indexedDB.open("alpisafe", 1);
        request.onsuccess = () => {
          const getAll = request.result.transaction("sorties", "readonly").objectStore("sorties").getAll();
          getAll.onsuccess = () => resolve((getAll.result as Array<{ id: string; title: string }>).find((o) => o.title === wanted)?.id ?? null);
        };
      }),
    title,
  );
  expect(id, "la sortie doit être enregistrée sur l'appareil").not.toBeNull();
  return id!;
}

test("connecté : garder une sortie dans le compte, la voir, l'ouvrir, puis la supprimer", async ({ page }) => {
  await mockSupabaseAuth(page);
  const sorties = await mockSorties(page);
  await signIn(page);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie du compte");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  const item = page.getByRole("listitem").filter({ hasText: "Sortie du compte" });
  const keep = item.getByRole("button", { name: "Garder aussi dans mon compte" });
  await keep.click();
  await expect(item.getByText("Sortie gardée dans ton compte.")).toBeVisible();

  expect(sorties.upserts).toHaveLength(1);
  const [{ headers, body }] = sorties.upserts;
  expect(headers["authorization"]).toBe(`Bearer jeton-${SESSION_USER.id}`);
  expect(headers["prefer"]).toContain("resolution=merge-duplicates");
  expect(body.user_id).toBeUndefined();
  expect(body.title).toBe("Sortie du compte");
  expect((body.data as { title: string }).title).toBe("Sortie du compte");

  const account = page.getByRole("region", { name: "Dans mon compte" });
  await expect(account).toContainText("Sortie du compte");
  await account.getByRole("button", { name: "Ouvrir Sortie du compte" }).click();
  await expect(page.getByLabel("Nom de la sortie")).toHaveValue("Sortie du compte");

  await account.getByRole("button", { name: "Supprimer Sortie du compte du compte" }).click();
  await account.getByRole("button", { name: "Confirmer la suppression" }).click();
  await expect(page.getByRole("region", { name: "Dans mon compte" })).toHaveCount(0);
});

test("refus de limite : message explicite, la sortie reste sur l'appareil", async ({ page }) => {
  await mockSupabaseAuth(page);
  await mockSorties(page, { limitReached: true });
  await signIn(page);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie de trop");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  const item = page.getByRole("listitem").filter({ hasText: "Sortie de trop" });
  await item.getByRole("button", { name: "Garder aussi dans mon compte" }).click();
  await expect(page.getByText("50 sorties déjà dans ton compte", { exact: false })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dans mon compte" })).toHaveCount(0);
});

test("remplacement : confirmation avec les deux dates, puis remplacement confirmé", async ({ page }) => {
  await mockSupabaseAuth(page);
  const sorties = await mockSorties(page);
  await signIn(page);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie à remplacer");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  const id = await idOf(page, "Sortie à remplacer");
  const accountSavedAt = "2020-01-01T12:00:00.000Z";
  sorties.seed(SESSION_USER.id, { id, title: "Sortie à remplacer", saved_at: accountSavedAt, updated_at: accountSavedAt, data: {} });

  // La liste du compte n'est relue qu'au montage : on la recharge pour voir la version déjà gardée (préparée ci-dessus).
  await page.reload();
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  const item = page.getByRole("listitem").filter({ hasText: "Sortie à remplacer" });
  await item.getByRole("button", { name: "Garder aussi dans mon compte" }).click();
  const confirm = item.getByRole("alert");
  await expect(confirm).toContainText("Remplacer la version du compte du");
  await expect(confirm).toContainText("01/01/2020");
  await item.getByRole("button", { name: "Remplacer", exact: true }).click();
  await expect(page.getByText("Sortie gardée dans ton compte.")).toBeVisible();
  expect(sorties.upserts.at(-1)?.body.id).toBe(id);
});

test("comptes allumés mais non connecté : aucune requête vers /rest/v1/sorties, aucun bouton", async ({ page }) => {
  const sorties = await mockSorties(page);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie sans connexion");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Garder aussi dans mon compte" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Dans mon compte" })).toHaveCount(0);
  expect(sorties.calls).toEqual([]);
});

test("liste du compte en échec : bouton « Garder » remplacé par un message et « Réessayer », aucun envoi", async ({ page }) => {
  await mockSupabaseAuth(page);
  const sorties = await mockSorties(page, { listFails: true });
  await signIn(page);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie non vérifiable");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();

  const item = page.getByRole("listitem").filter({ hasText: "Sortie non vérifiable" });
  await expect(item.getByRole("button", { name: "Garder aussi dans mon compte" })).toHaveCount(0);
  await expect(item.getByText("Impossible de vérifier ce qui est déjà dans ton compte", { exact: false })).toBeVisible();
  await item.getByRole("button", { name: "Réessayer" }).click();
  await expect(item.getByText("Impossible de vérifier ce qui est déjà dans ton compte", { exact: false })).toBeVisible();
  expect(sorties.upserts).toEqual([]);
});

test("changement de compte : la liste de l'ancien compte ne s'affiche plus", async ({ page }) => {
  await mockSupabaseAuth(page, { users: [SESSION_USER, OTHER_USER] });
  await mockSorties(page);
  await signIn(page, SESSION_USER.email);
  await openOuting(page);
  await page.getByLabel("Nom de la sortie").fill("Sortie compte A");
  await page.getByRole("button", { name: "Enregistrer sur cet appareil" }).click();
  await expect(page.getByRole("status").filter({ hasText: /^Sortie enregistrée sur cet appareil/ })).toBeVisible();
  const item = page.getByRole("listitem").filter({ hasText: "Sortie compte A" });
  await item.getByRole("button", { name: "Garder aussi dans mon compte" }).click();
  await expect(page.getByRole("region", { name: "Dans mon compte" })).toContainText("Sortie compte A");

  await page.goto("/fr/compte");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("tab", { name: "Créer un compte" })).toBeVisible();
  await signIn(page, OTHER_USER.email);

  await page.goto("/fr/carte/outils");
  await expect(explorer(page)).toHaveAttribute("data-map-status", "ready", { timeout: 30_000 });
  await page.getByRole("tab", { name: "Organisation" }).click();
  await expect(page.getByRole("region", { name: "Dans mon compte" })).toHaveCount(0);
});
