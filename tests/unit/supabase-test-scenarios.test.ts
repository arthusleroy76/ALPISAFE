import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { main as essais } from "../../scripts/supabase-test/essais.mjs";
import { lancer, MARQUE } from "../../scripts/supabase-test/garde.mjs";
import { jouer, menage, REFUGES, ROLES } from "../../scripts/supabase-test/scenarios.mjs";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";

let base: Awaited<ReturnType<typeof createDatabase>>;
let comptes: Record<string, string>;

beforeAll(async () => {
  base = await createDatabase("supabase/migrations/20261227000000_refuges_gardiens.sql");
}, 60_000);

beforeEach(async () => {
  await base.db.exec("begin");
  comptes = {};
  for (const role of ROLES) {
    const [{ id }] = await base.admin<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [`${role}.alpisafe@exemple.test`]);
    comptes[role] = id;
  }
  await base.admin("insert into public.refuge_administrateurs (user_id) values ($1)", [comptes.administrateur]);
});

afterEach(async () => {
  await base.db.exec("rollback");
});

type Reponse = { data: unknown; erreur: { code?: string; message: string } | null };

async function requete(role: string | null, sql: string, params: unknown[]): Promise<Reponse> {
  const appelant: Caller = role ? comptes[role] : null;
  try {
    const [ligne] = await base.as<{ r: unknown }>(appelant, sql, params);
    return { data: ligne?.r ?? null, erreur: null };
  } catch (error) {
    const { code, message } = error as { code: string; message: string };
    return { data: null, erreur: { code, message } };
  }
}

const monde = {
  simultane: false,
  adresse: (role: string) => `${role}.alpisafe@exemple.test`,
  appeler: (role: string | null, nom: string, args: Record<string, unknown> = {}) => {
    const places = Object.keys(args).map((cle, index) => `${cle} => $${index + 1}`).join(", ");
    return requete(role, `select public.${nom}(${places}) as r`, Object.values(args));
  },
  lire: (role: string | null, table: string) => requete(role, `select count(*) as r from public.${table}`, []),
};

const rates = (resultats: { reussi: boolean; nom: string; raison?: string }[]) => resultats.filter((r) => !r.reussi).map((r) => `${r.nom} : ${r.raison}`);

describe("essais à blanc sur PGlite", () => {
  it("les refuges fictifs ont la forme attendue et ne sont pas au catalogue", () => {
    const catalogue = new Set<string>(JSON.parse(readFileSync("public/data/refuges/points.json", "utf8")).id);
    expect(catalogue.size).toBeGreaterThan(100);
    expect(new Set(REFUGES).size).toBe(2);
    for (const refuge of REFUGES) {
      expect(refuge).toMatch(/^r[0-9a-f]{12}$/);
      expect(catalogue.has(refuge)).toBe(false);
    }
  });

  it("tous les essais passent, deux fois de suite, et le ménage ne laisse rien en cours", async () => {
    for (let passage = 0; passage < 2; passage += 1) {
      const resultats = await jouer(monde);
      expect(rates(resultats)).toEqual([]);
      expect(resultats).toHaveLength(14);
      const notes = resultats.flatMap((r) => r.notes);
      expect(notes.some((note) => note.includes("l'un après l'autre"))).toBe(true);
      // Les deux ordres sont passés.
      expect(notes.join("\n")).toMatch(/refuge_non_habilite/);
      expect(notes.join("\n")).toMatch(/plus_recente/);
    }
    await menage(monde);
    const [{ n }] = await base.admin<{ n: number }>(
      `select (select count(*) from public.refuge_declarations where etat in ('publiee', 'en_attente'))
            + (select count(*) from public.refuge_habilitations where retiree_le is null) as n`);
    expect(Number(n)).toBe(0);
  }, 60_000);

  it("rate l'essai quand une table s'ouvre", async () => {
    await base.db.exec("grant select on public.refuge_journal to anon; create policy ouvert on public.refuge_journal for select to anon using (true)");
    const rate = rates(await jouer(monde));
    expect(rate).toHaveLength(1);
    expect(rate[0]).toContain("refuge_journal");
  }, 60_000);

  it("s'arrête et dit quoi faire à la limite horaire", async () => {
    const limite = { ...monde, appeler: async (role: string | null, nom: string, args?: Record<string, unknown>) =>
      nom === "refuge_declarer" && role === "gardien"
        ? { data: null, erreur: { code: "P0001", message: "refuge_frequence" } }
        : monde.appeler(role, nom, args) };
    const resultats = await jouer(limite);
    const dernier = resultats[resultats.length - 1];
    expect(dernier.reussi).toBe(false);
    expect(dernier.raison).toContain("Attends une heure");
    expect(resultats.length).toBeLessThan(14);
  }, 60_000);

  it("la commande entière, avec un client branché sur PGlite, affiche le bilan sans adresse", async () => {
    // Une seule connexion : les appels font la queue.
    let file: Promise<unknown> = Promise.resolve();
    const enFile = async (appel: () => Promise<Reponse>) => {
      const suite = file.then(appel);
      file = suite;
      const { data, erreur } = await suite;
      return { data, error: erreur };
    };
    const creerClient = () => {
      let role: string | null = null;
      return {
        auth: {
          signInWithPassword: async ({ email }: { email: string }) => {
            role = email.split(".alpisafe@")[0];
            return { data: { session: {}, user: { id: comptes[role] } }, error: null };
          },
        },
        rpc: (nom: string, args?: Record<string, unknown>) =>
          nom === "alpisafe_projet_de_test"
            ? Promise.resolve({ data: MARQUE, error: null })
            : enFile(() => monde.appeler(role, nom, args)),
        from: (table: string) => ({ select: () => ({ limit: () => enFile(() => monde.lire(role, table)) }) }),
      };
    };
    const env = {
      ALPISAFE_TEST_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_FictiveFictive123",
      ALPISAFE_TEST_PROJET: "abcdefghijklmnopqrst",
      ALPISAFE_TEST_MOT_DE_PASSE: "Fictif-MotDePasse-42",
    };
    const sorties: string[] = [];
    const code = await lancer(essais, { env, charger: () => {}, creerClient, ecrire: (ligne: string) => sorties.push(ligne) });
    const texte = sorties.join("\n");
    expect(texte).toContain("Bilan : 14 réussis, 0 ratés.");
    expect(texte).toContain("Ménage : ");
    expect(texte).not.toContain("@exemple");
    expect(code).toBe(0);
  }, 60_000);
});
