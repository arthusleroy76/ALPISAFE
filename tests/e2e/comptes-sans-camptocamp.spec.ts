import type { Page, Route } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { expect, openMap, test } from "./support";

/**
 * Serveur de parcours « sans-camptocamp » (voir playwright.config.ts), construit avec les comptes allumés
 * et une URL Supabase factice (`http://127.0.0.1:54321`) : aucun appel ne part vers un vrai projet Supabase,
 * tout est intercepté ici avec `page.route`.
 */
const SUPABASE = "http://127.0.0.1:54321";
const SESSION_USER = { id: "11111111-1111-1111-1111-111111111111", aud: "authenticated", role: "authenticated", email: "fixe@exemple.test" };
const MOT_DE_PASSE = "un-mot-de-passe-solide";

async function fulfillJson(route: Route, status: number, body: unknown) {
  // Un petit délai, pour que le bouton d'envoi ait le temps de se montrer désactivé pendant la requête.
  await new Promise((resolve) => setTimeout(resolve, 150));
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** Routes de l'API d'authentification de Supabase (GoTrue), simulées pour ce test seulement. */
async function mockSupabaseAuth(page: Page, { signInFails = false } = {}) {
  await page.route(`${SUPABASE}/auth/v1/signup*`, (route) => fulfillJson(route, 200, { ...SESSION_USER, confirmation_sent_at: new Date().toISOString() }));
  await page.route(`${SUPABASE}/auth/v1/recover*`, (route) => fulfillJson(route, 200, {}));
  await page.route(`${SUPABASE}/auth/v1/logout*`, (route) => route.fulfill({ status: 204, body: "" }));
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) => {
    const identifiantsRefuses =
      signInFails || (route.request().postDataJSON()?.password !== undefined && route.request().postDataJSON()?.password !== MOT_DE_PASSE);
    if (identifiantsRefuses) return fulfillJson(route, 400, { error: "invalid_grant", error_description: "Invalid login credentials", msg: "Invalid login credentials" });
    return fulfillJson(route, 200, {
      access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: "rafraichissement-factice", user: SESSION_USER,
    });
  });
}

/** Connecte la page, prête pour les tests de la section « Supprimer mon compte ». */
async function connecter(page: Page) {
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(SESSION_USER.email);
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${SESSION_USER.email}`)).toBeVisible();
}

test("comptes allumés : le lien « Compte » apparaît dans l'en-tête et ouvre la page", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("/fr/sources");
  await expect(page.getByRole("navigation", { name: "Informations" }).getByRole("link")).toHaveText(["Sources", "Sécurité", "Compte"]);
  await page.getByRole("link", { name: "Compte" }).click();
  await expect(page).toHaveURL(/\/fr\/compte$/);
  await expect(page.getByRole("heading", { level: 1, name: "Compte" })).toBeVisible();
});

test("créer un compte : le même message part, bouton désactivé pendant l'envoi", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("/fr/compte");
  const tab = page.getByRole("tab", { name: "Créer un compte" });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill("nouveau@exemple.test");
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  const submit = panel.locator('button[type="submit"]');
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(panel).toContainText("Regarde ta boîte mail");
  await expect(submit).toBeEnabled();
});

test("créer un compte : le mot de passe est vérifié avant tout envoi", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("/fr/compte");
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill("nouveau@exemple.test");
  await panel.getByLabel("Mot de passe").fill("court");
  await panel.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(panel).toContainText("10 caractères au moins");
});

test("se connecter : succès affiche l'adresse, puis la déconnexion revient aux onglets", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill(SESSION_USER.email);
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page.getByText(`Connecté avec ${SESSION_USER.email}`)).toBeVisible();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("tab", { name: "Créer un compte" })).toBeVisible();
});

test("se connecter : erreur générique, sans préciser si l'adresse existe", async ({ page }) => {
  await mockSupabaseAuth(page, { signInFails: true });
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  const panel = page.getByRole("tabpanel");
  await panel.getByLabel("Adresse e-mail").fill("inconnu@exemple.test");
  await panel.getByLabel("Mot de passe").fill("un-mot-de-passe-solide");
  await panel.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(panel).toContainText("E-mail ou mot de passe incorrect, ou adresse pas encore confirmée.");
});

test("mot de passe oublié : même message, quelle que soit l'adresse", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.goto("/fr/compte");
  await page.getByRole("tab", { name: "Se connecter" }).click();
  await page.getByRole("button", { name: "Mot de passe oublié ?" }).click();
  await page.getByLabel("Adresse e-mail").last().fill("qui-sait@exemple.test");
  await page.getByRole("button", { name: "Recevoir un lien" }).click();
  await expect(page.getByText(/lien pour choisir un nouveau mot de passe/)).toBeVisible();
});

/**
 * `exchangeCodeForSession` part du serveur Next (processus Node de la route), pas du navigateur : `page.route`
 * ne peut pas l'intercepter. Contre l'URL Supabase factice (rien n'écoute sur ce port en CI), l'échange échoue
 * toujours ; le succès complet d'un vrai code PKCE n'est donc pas simulable ici sans un vrai projet Supabase.
 */
test("retour sans code : message de lien mort", async ({ page }) => {
  await page.goto("/fr/compte/retour");
  await expect(page).toHaveURL(/\/fr\/compte\?erreur=lien$/);
  await expect(page.getByText(/Ce lien ne marche plus/)).toBeVisible();
});

test("retour avec un code que Supabase refuse : message de lien mort", async ({ page }) => {
  await page.goto("/fr/compte/retour?code=code-invalide");
  await expect(page).toHaveURL(/\/fr\/compte\?erreur=lien$/);
  await expect(page.getByText(/Ce lien ne marche plus/)).toBeVisible();
});

test("nouveau mot de passe sans session : pas de formulaire, message de lien mort", async ({ page }) => {
  await page.goto("/fr/compte/nouveau-mot-de-passe");
  await expect(page.getByText(/Ce lien ne marche plus/)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  await page.getByRole("link", { name: "Revenir au compte" }).click();
  await expect(page).toHaveURL(/\/fr\/compte$/);
});

test("supprimer mon compte : bouton désactivé avec une mauvaise adresse, aucune requête vers l'API de suppression", async ({ page }) => {
  await mockSupabaseAuth(page);
  const rpcCalls: string[] = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte*`, (route) => {
    rpcCalls.push(route.request().url());
    return fulfillJson(route, 200, null);
  });
  await connecter(page);
  const form = page.getByRole("form", { name: "Supprimer mon compte" });
  const submit = form.getByRole("button", { name: "Supprimer définitivement mon compte" });
  await expect(submit).toBeDisabled();
  await form.getByLabel("Tape ton adresse e-mail pour confirmer").fill("mauvaise@exemple.test");
  await form.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await expect(submit).toBeDisabled();
  expect(rpcCalls).toHaveLength(0);
});

test("supprimer mon compte : bouton désactivé avec le mot de passe vide, aucune requête vers l'API de suppression", async ({ page }) => {
  await mockSupabaseAuth(page);
  const rpcCalls: string[] = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte*`, (route) => {
    rpcCalls.push(route.request().url());
    return fulfillJson(route, 200, null);
  });
  await connecter(page);
  const form = page.getByRole("form", { name: "Supprimer mon compte" });
  const submit = form.getByRole("button", { name: "Supprimer définitivement mon compte" });
  await form.getByLabel("Tape ton adresse e-mail pour confirmer").fill(SESSION_USER.email);
  await expect(submit).toBeDisabled();
  expect(rpcCalls).toHaveLength(0);
});

test("supprimer mon compte : mauvais mot de passe, message dédié, aucune requête vers l'API de suppression", async ({ page }) => {
  await mockSupabaseAuth(page);
  const rpcCalls: string[] = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte*`, (route) => {
    rpcCalls.push(route.request().url());
    return fulfillJson(route, 200, null);
  });
  await connecter(page);
  const form = page.getByRole("form", { name: "Supprimer mon compte" });
  await form.getByLabel("Tape ton adresse e-mail pour confirmer").fill(SESSION_USER.email);
  await form.getByLabel("Mot de passe").fill("mauvais-mot-de-passe");
  await form.getByRole("button", { name: "Supprimer définitivement mon compte" }).click();
  await expect(form).toContainText("Mot de passe incorrect.");
  await expect(page.getByText(`Connecté avec ${SESSION_USER.email}`)).toBeVisible();
  expect(rpcCalls).toHaveLength(0);
});

test("supprimer mon compte : adresse et mot de passe exacts réauthentifient puis envoient une seule requête, puis déconnexion et message de succès", async ({ page }) => {
  await mockSupabaseAuth(page);
  const appels: string[] = [];
  await page.route(`${SUPABASE}/auth/v1/token*`, (route) => {
    appels.push("token");
    return fulfillJson(route, 200, {
      access_token: "jeton-factice", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: "rafraichissement-factice", user: SESSION_USER,
    });
  });
  const rpcCalls: Array<{ url: string; auth: string | undefined }> = [];
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte*`, (route) => {
    appels.push("rpc");
    rpcCalls.push({ url: route.request().url(), auth: route.request().headers().authorization });
    return fulfillJson(route, 200, null);
  });
  await connecter(page);
  appels.length = 0;
  const form = page.getByRole("form", { name: "Supprimer mon compte" });
  await form.getByLabel("Tape ton adresse e-mail pour confirmer").fill(SESSION_USER.email);
  await form.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  const submit = form.getByRole("button", { name: "Supprimer définitivement mon compte" });
  await submit.click();
  await expect(page.getByText("Ton compte et ses sorties sont supprimés.")).toBeVisible();
  await expect(page.getByText(`Connecté avec ${SESSION_USER.email}`)).toHaveCount(0);
  expect(appels).toEqual(["token", "rpc"]);
  expect(rpcCalls).toHaveLength(1);
  expect(rpcCalls[0]!.url).toContain("/rest/v1/rpc/supprimer_mon_compte");
  expect(rpcCalls[0]!.auth).toMatch(/^Bearer /);
});

test("supprimer mon compte : panne du service, message de panne, toujours connecté", async ({ page }) => {
  await mockSupabaseAuth(page);
  await page.route(`${SUPABASE}/rest/v1/rpc/supprimer_mon_compte*`, (route) => fulfillJson(route, 500, { message: "Internal Server Error" }));
  await connecter(page);
  const form = page.getByRole("form", { name: "Supprimer mon compte" });
  await form.getByLabel("Tape ton adresse e-mail pour confirmer").fill(SESSION_USER.email);
  await form.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await form.getByRole("button", { name: "Supprimer définitivement mon compte" }).click();
  await expect(form).toContainText("Impossible de joindre ton compte. Réessaie dans un instant.");
  await expect(page.getByText(`Connecté avec ${SESSION_USER.email}`)).toBeVisible();
});

for (const [nom, viewport] of [["téléphone", { width: 375, height: 812 }], ["bureau", { width: 1440, height: 900 }]] as const) {
  test.describe(`page de compte lisible (${nom})`, () => {
    test.use({ viewport });

    test("les onglets restent dans le flux, entre le titre et le champ e-mail", async ({ page }) => {
      await mockSupabaseAuth(page);
      await page.goto("/fr/compte");
      const titre = await page.getByRole("heading", { level: 1, name: "Compte" }).boundingBox();
      const onglets = await page.getByRole("tablist").boundingBox();
      const champ = await page.getByRole("tabpanel").getByLabel("Adresse e-mail").boundingBox();
      expect(onglets!.y).toBeGreaterThan(titre!.y + titre!.height - 1);
      expect(onglets!.y + onglets!.height).toBeLessThanOrEqual(champ!.y + 1);
      expect(await page.getByRole("tablist").evaluate((el) => getComputedStyle(el).position)).not.toBe("fixed");
    });

    test("les champs ont un cadre visible et le bouton de validation fait 44 px au moins", async ({ page }) => {
      await mockSupabaseAuth(page);
      await page.goto("/fr/compte");
      const panel = page.getByRole("tabpanel");
      for (const champ of [panel.getByLabel("Adresse e-mail"), panel.getByLabel("Mot de passe")]) {
        const style = await champ.evaluate((el) => {
          const s = getComputedStyle(el);
          return { largeur: s.borderTopWidth, couleur: s.borderTopColor, style: s.borderTopStyle, hauteur: el.getBoundingClientRect().height };
        });
        expect(style.style).toBe("solid");
        expect(parseFloat(style.largeur)).toBeGreaterThanOrEqual(1);
        expect(style.couleur).not.toMatch(/rgba\(\d+, \d+, \d+, 0\)|transparent/);
        expect(style.hauteur).toBeGreaterThanOrEqual(44);
      }
      await expect(panel.getByLabel("Mot de passe")).toHaveAccessibleDescription("10 caractères au moins.");
      const bouton = await panel.locator('button[type="submit"]').boundingBox();
      expect(bouton!.height).toBeGreaterThanOrEqual(44);
    });

    test("aucun défilement horizontal, onglet Se connecter compris", async ({ page }) => {
      await mockSupabaseAuth(page);
      await page.goto("/fr/compte");
      for (const onglet of ["Créer un compte", "Se connecter"]) {
        await page.getByRole("tab", { name: onglet }).click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      }
    });

    test("connecté : pas de défilement horizontal, suppression séparée sous la déconnexion", async ({ page }) => {
      await mockSupabaseAuth(page);
      await connecter(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      const sortie = await page.getByRole("button", { name: "Se déconnecter" }).boundingBox();
      const suppression = await page.getByRole("form", { name: "Supprimer mon compte" }).boundingBox();
      expect(suppression!.y).toBeGreaterThan(sortie!.y + sortie!.height);
      const bouton = await page.getByRole("button", { name: "Supprimer définitivement mon compte" }).boundingBox();
      expect(bouton!.height).toBeGreaterThanOrEqual(44);
    });
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`accessibilité de la page de compte (${colorScheme === "light" ? "clair" : "sombre"})`, () => {
    test.use({ colorScheme });
    test("déconnecté, connecté", async ({ page }) => {
      await mockSupabaseAuth(page);
      await page.goto("/fr/compte");
      await page.getByRole("tab", { name: "Se connecter" }).click();
      await page.getByRole("button", { name: "Mot de passe oublié ?" }).click();
      const analyser = async () => {
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished.catch(() => null))));
        const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 4).join(" | ")}`)).toEqual([]);
      };
      await analyser();
      await connecter(page);
      await analyser();
    });
  });
}

test("captures de la page de compte", async ({ page }, testInfo) => {
  test.skip(!process.env.COMPTE_CAPTURES, "captures à la demande");
  await mockSupabaseAuth(page);
  for (const [nom, viewport] of [["375", { width: 375, height: 812 }], ["1440", { width: 1440, height: 900 }]] as const) {
    for (const scheme of ["light", "dark"] as const) {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/fr/compte");
      await page.screenshot({ path: testInfo.outputPath(`compte-creer-${nom}-${scheme}.png`), fullPage: true });
      await page.getByRole("tab", { name: "Se connecter" }).click();
      await page.screenshot({ path: testInfo.outputPath(`compte-connecter-${nom}-${scheme}.png`), fullPage: true });
      await connecter(page);
      await page.screenshot({ path: testInfo.outputPath(`compte-connecte-${nom}-${scheme}.png`), fullPage: true });
      await page.context().clearCookies();
      await page.evaluate(() => localStorage.clear());
    }
  }
});

for (const outil of ["gpx", "meteo-montagne"]) {
  test(`outil ${outil}, comptes allumés : la copie volontaire dans le compte est dite, sans promettre que rien ne part`, async ({ page }) => {
    await page.goto(`/fr/outils/${outil}`);
    const section = page.locator("section", { has: page.locator("#confidentialite") });
    await expect(section).toContainText("Garder aussi dans mon compte");
    await expect(section).toContainText("Supabase");
    await expect(section).not.toContainText("nulle part");
  });
}

test("ancienne carte, comptes allumés : la bulle « Ce qui part » dit la copie dans le compte", async ({ page }) => {
  await openMap(page);
  await expect(page.getByText("Ton fichier reste sur ton appareil, sauf si tu demandes sa copie dans ton compte.")).toBeVisible();
  await page.getByRole("button", { name: "Ce qui part, et ce qui reste : plus d’infos" }).click();
  await expect(page.locator(".info-bubble").filter({ hasText: "la sortie et sa trace partent chez Supabase" })).toBeVisible();
  await expect(page.getByText("ne l'envoie nulle part")).toHaveCount(0);
});
