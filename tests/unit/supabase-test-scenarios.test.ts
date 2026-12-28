import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { main as essais } from "../../scripts/supabase-test/essais.mjs";
import { lancer, MARQUE } from "../../scripts/supabase-test/garde.mjs";
import { main as menageSeul } from "../../scripts/supabase-test/menage.mjs";
import { jouer, menage, REFUGES, ROLES } from "../../scripts/supabase-test/scenarios.mjs";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";

let base: Awaited<ReturnType<typeof createDatabase>>;
let comptes: Record<string, string>;

beforeAll(async () => {
  base = await createDatabase(
    "supabase/migrations/20261227000000_refuges_gardiens.sql",
    "supabase/migrations/20261228000000_refuges_demandes.sql",
  );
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
  ecrire: (role: string | null, table: string, { geste, cle, valeur, pose }: Ecriture) => {
    if (geste === "insert") return requete(role, `insert into public.${table} default values`, []);
    if (geste === "delete") return requete(role, `delete from public.${table} where ${cle} = $1`, [valeur]);
    const [colonne, nouvelle] = Object.entries(pose ?? {})[0];
    return requete(role, `update public.${table} set ${colonne} = $1 where ${cle} = $2`, [nouvelle, valeur]);
  },
};

type Ecriture = { geste: "insert" | "update" | "delete"; cle: string; valeur: string | number; pose?: Record<string, unknown> };

const rates = (resultats: { reussi: boolean; nom: string; raison?: string }[]) => resultats.filter((r) => !r.reussi).map((r) => `${r.nom} : ${r.raison}`);

const ENV = {
  ALPISAFE_TEST_SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_FictiveFictive123",
  ALPISAFE_TEST_PROJET: "abcdefghijklmnopqrst",
  ALPISAFE_TEST_MOT_DE_PASSE: "Fictif-MotDePasse-42",
};

/** Un faux client supabase-js branché sur PGlite. `reponses` remplace des fonctions, `appels` les note. */
function clientPGlite(reponses: Record<string, Reponse | (() => Reponse | undefined)> = {}, appels: string[] = []) {
  // Une seule connexion : les appels font la queue.
  let file: Promise<unknown> = Promise.resolve();
  const enFile = async (appel: () => Promise<Reponse>) => {
    const suite = file.then(appel);
    file = suite;
    const { data, erreur } = await suite;
    return { data, error: erreur };
  };
  return () => {
    let role: string | null = null;
    return {
      auth: {
        signInWithPassword: async ({ email }: { email: string }) => {
          role = email.split(".alpisafe@")[0];
          return { data: { session: {}, user: { id: comptes[role] } }, error: null };
        },
        signOut: async () => ({ error: null }),
      },
      rpc: (nom: string, args?: Record<string, unknown>) => {
        appels.push(nom);
        if (nom === "alpisafe_projet_de_test") return Promise.resolve({ data: MARQUE, error: null });
        const reponse = reponses[nom];
        const forcee = typeof reponse === "function" ? reponse() : reponse;
        if (forcee) return Promise.resolve({ data: forcee.data, error: forcee.erreur });
        // La suppression de compte vient d'une autre migration, absente ici.
        if (nom === "supprimer_mon_compte") return Promise.resolve({ data: null, error: null });
        return enFile(() => monde.appeler(role, nom, args));
      },
      from: (table: string) => {
        const filtre = (geste: "update" | "delete", pose?: Record<string, unknown>) => ({
          eq: (cle: string, valeur: string | number) => enFile(() => monde.ecrire(role, table, { geste, cle, valeur, pose })),
        });
        return {
          select: () => ({ limit: () => enFile(() => monde.lire(role, table)) }),
          insert: () => enFile(() => monde.ecrire(role, table, { geste: "insert", cle: "", valeur: "" })),
          update: (pose: Record<string, unknown>) => filtre("update", pose),
          delete: () => filtre("delete"),
        };
      },
    };
  };
}

async function lancerMenage(options: string[], reponses: Parameters<typeof clientPGlite>[0] = {}) {
  const appels: string[] = [];
  const sorties: string[] = [];
  const code = await lancer((env, creerClient, ecrire) => menageSeul(env, creerClient, ecrire, options), {
    env: ENV, charger: () => {}, creerClient: clientPGlite(reponses, appels), ecrire: (ligne: string) => sorties.push(ligne),
  });
  return { code, texte: sorties.join("\n"), suppressions: appels.filter((nom) => nom === "supprimer_mon_compte").length };
}

describe("ménage", () => {
  const PANNE = { refuge_mon_espace: { data: null, erreur: { message: "503 Service Unavailable" } } };
  const PAS_ADMIN = { refuge_mon_espace: { data: { administrateur: false, habilitations: [] }, erreur: null } };

  it("s'arrête sur une erreur de la base, sans supprimer de compte", async () => {
    for (const options of [[], ["--supprimer-les-comptes"]]) {
      const { code, texte, suppressions } = await lancerMenage(options, PANNE);
      expect(code).toBe(1);
      expect(texte).toContain("503 Service Unavailable");
      expect(texte).not.toContain("Pas de compte administrateur");
      expect(suppressions).toBe(0);
    }
  });

  it("garde les comptes quand le ménage n'a pas pu être fait, sauf demande explicite", async () => {
    const refus = await lancerMenage(["--supprimer-les-comptes"], PAS_ADMIN);
    expect(refus.code).toBe(1);
    expect(refus.suppressions).toBe(0);
    expect(refus.texte).toContain("--sans-menage");

    const force = await lancerMenage(["--supprimer-les-comptes", "--sans-menage"], PAS_ADMIN);
    expect(force.code).toBe(0);
    expect(force.suppressions).toBe(ROLES.length);
  });

  it("s'arrête avant de rien retirer quand le fichier des demandes manque", async () => {
    const { code, texte, suppressions } = await lancerMenage(["--supprimer-les-comptes"], {
      refuge_admin_demandes: { data: null, erreur: { code: "PGRST202", message: "Could not find the function" } },
      refuge_admin_retirer: { data: null, erreur: { message: "retrait lancé" } },
      refuge_admin_habilitations: { data: null, erreur: { message: "ménage commencé" } },
    });
    expect(code).toBe(1);
    expect(texte).toContain("six migrations");
    expect(texte).toContain("Rien n'a été retiré ni supprimé");
    expect(texte).not.toContain("ménage commencé");
    expect(suppressions).toBe(0);
  });

  it("fait le ménage puis supprime les six comptes", async () => {
    const { code, texte, suppressions } = await lancerMenage(["--supprimer-les-comptes"]);
    expect(code).toBe(0);
    expect(texte).toContain("Ménage : ");
    expect(texte).toContain("ni les demandes traitées");
    expect(suppressions).toBe(ROLES.length);
  }, 60_000);
});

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
      expect(resultats).toHaveLength(20);
      const notes = resultats.flatMap((r) => r.notes);
      expect(notes.some((note) => note.includes("l'un après l'autre"))).toBe(true);
      // Les deux ordres sont passés.
      expect(notes.join("\n")).toMatch(/refuge_non_habilite/);
      expect(notes.join("\n")).toMatch(/plus_recente/);
    }
    await menage(monde);
    const [{ n }] = await base.admin<{ n: number }>(
      `select (select count(*) from public.refuge_declarations where etat in ('publiee', 'en_attente'))
            + (select count(*) from public.refuge_habilitations where retiree_le is null)
            + (select count(*) from public.refuge_demandes where etat = 'en_attente') as n`);
    expect(Number(n)).toBe(0);
  }, 60_000);

  it("rate l'essai quand une table s'ouvre", async () => {
    await base.db.exec("grant select on public.refuge_journal to anon; create policy ouvert on public.refuge_journal for select to anon using (true)");
    const rate = rates(await jouer(monde));
    expect(rate).toHaveLength(1);
    expect(rate[0]).toContain("refuge_journal");
  }, 60_000);

  it("rate l'essai quand une fonction de compte s'ouvre aux visiteurs sans compte", async () => {
    await base.db.exec("grant execute on all functions in schema public to anon");
    const rate = rates(await jouer(monde));
    expect(rate).toHaveLength(1);
    expect(rate[0]).toContain("Sans compte : les autres fonctions du réseau sont refusées");
  }, 60_000);

  const ADMINISTRATION = "Fonctions d'administration : refusées aux comptes ordinaire, contributeur, gardien et gestionnaire";

  /** Réécrit une fonction de la migration sans l'un de ses contrôles. Le rollback de fin d'essai la remet. */
  async function neutraliser(fonction: string, controle: string) {
    const [{ source }] = await base.admin<{ source: string }>("select pg_get_functiondef($1::regproc) as source", [`public.${fonction}`]);
    expect(source).toContain(controle);
    await base.db.exec(source.replace(controle, "false"));
  }

  it("rate l'essai quand le contrôle d'administration saute", async () => {
    await neutraliser("refuge_exiger_admin", "auth.uid() is null or not public.refuge_est_administrateur()");
    const rate = rates(await jouer(monde)).join("\n");
    expect(rate).toContain(ADMINISTRATION);
    expect(rate).toContain("refuge_reserve attendu");
  }, 60_000);

  it("rate l'essai quand la confirmation ne demande plus la publication directe", async () => {
    await neutraliser("refuge_confirmer", "not h.publication_directe");
    const rate = rates(await jouer(monde));
    expect(rate).toHaveLength(1);
    expect(rate[0]).toContain("Contributeur : ne décide ni ne confirme");
  }, 60_000);

  // Filtrer une modification demande aussi le droit de lire : sans « select », la base refuse avant l'écriture.
  it.each(["insert", "update", "delete"])("rate l'essai quand le droit « %s » s'ouvre sur une table", async (droit) => {
    await base.db.exec(`grant select, ${droit} on public.refuge_declarations to authenticated`);
    const rate = rates(await jouer(monde)).find((r) => r.startsWith("Écriture directe"));
    expect(rate).toContain(`${droit} refuge_declarations (ordinaire)`);
  }, 60_000);

  async function enBase() {
    const habilitations = await base.admin<{ qui: string; structure: string }>(
      "select u.email as qui, h.structure from public.refuge_habilitations as h join auth.users as u on u.id = h.user_id where h.retiree_le is null order by 1, 2");
    const declarations = await base.admin<{ champ: string; etat: string; structure: string }>(
      "select champ, etat, structure from public.refuge_declarations where etat in ('publiee', 'en_attente') order by champ");
    const demandes = await base.admin<{ structure: string }>("select structure from public.refuge_demandes where etat = 'en_attente'");
    return { habilitations: habilitations.map((h) => `${h.qui.split(".alpisafe@")[0]} ${h.structure}`), declarations, demandes };
  }

  async function lancerEssais(options: string[], reponses: Parameters<typeof clientPGlite>[0] = {}, appels: string[] = []) {
    const sorties: string[] = [];
    const code = await lancer((env, creerClient, ecrire) => essais(env, creerClient, ecrire, options), {
      env: ENV, charger: () => {}, creerClient: clientPGlite(reponses, appels), ecrire: (ligne: string) => sorties.push(ligne),
    });
    return { code, texte: sorties.join("\n") };
  }

  it("--garder laisse les habilitations et deux déclarations et une demande d'exemple, et le dit", async () => {
    const { code, texte } = await lancerEssais(["--garder"]);
    expect(code).toBe(0);
    expect(texte).not.toContain("Ménage : ");
    expect(texte).toContain("Gardé en base");
    expect(texte).toContain("npm run essai-supabase:menage");
    for (const refuge of REFUGES) expect(texte).toContain(refuge);
    expect(texte).not.toContain("@exemple");

    const [ici, ailleurs] = REFUGES;
    const reste = await enBase();
    expect(reste.habilitations).toEqual(
      [`contributeur ${ici}`, `gardien ${ici}`, `gestionnaire ${ici}`, `gestionnaire ${ailleurs}`, `second-gardien ${ici}`]);
    expect(reste.declarations).toEqual([
      { champ: "eau", etat: "publiee", structure: ici },
      { champ: "matelas", etat: "en_attente", structure: ici },
    ]);
    expect(reste.demandes).toEqual([{ structure: ici }]);
  }, 60_000);

  const LIMITE: Reponse = { data: null, erreur: { code: "P0001", message: "refuge_frequence" } };

  function verifierLimite(code: number, texte: string) {
    expect(code).toBe(1);
    expect(texte).toContain("Bilan : ");
    expect(texte).toContain("L'installation pour le téléphone n'est pas faite");
    expect(texte).toContain("60 écritures par heure et par compte");
    expect(texte).toContain("Attends une heure");
    expect(texte).toContain("remise-a-zero.sql");
    expect(texte).not.toContain("Erreur inattendue");
    expect(texte).not.toContain("Gardé en base");
  }

  it("--garder : limite horaire pendant les essais, le bilan et la suite à donner sortent", async () => {
    const { code, texte } = await lancerEssais(["--garder"], { refuge_declarer: LIMITE });
    verifierLimite(code, texte);
  }, 60_000);

  it("--garder : limite horaire pendant l'installation seulement, même compte rendu", async () => {
    const appels: string[] = [];
    await lancerEssais([], {}, appels);
    const pendantLesEssais = appels.filter((nom) => nom === "refuge_declarer").length;
    let envois = 0;
    const { code, texte } = await lancerEssais(["--garder"], { refuge_declarer: () => (++envois > pendantLesEssais ? LIMITE : undefined) });
    verifierLimite(code, texte);
    expect(texte).toContain("Bilan : 20 réussis, 0 ratés.");
  }, 120_000);

  it.each([[[]], [["--garder"]]])("limite horaire dès le premier ménage (%s) : le bilan sort quand même", async (options) => {
    const { code, texte } = await lancerEssais(options, { refuge_admin_habilitations: LIMITE });
    expect(code).toBe(1);
    expect(texte).toContain("Bilan : ");
    expect(texte).toContain("Attends une heure");
    expect(texte).not.toContain("Erreur inattendue");
  }, 60_000);

  it("--garder : limite de demandes atteinte, le reste est installé et la demande manquante est dite", async () => {
    const appels: string[] = [];
    await lancerEssais([], {}, appels);
    const pendantLesEssais = appels.filter((nom) => nom === "refuge_demander").length;
    let envois = 0;
    const trop: Reponse = { data: null, erreur: { code: "P0001", message: "trop_de_demandes" } };
    const { code, texte } = await lancerEssais(["--garder"], { refuge_demander: () => (++envois > pendantLesEssais ? trop : undefined) });
    expect(code).toBe(0);
    expect(texte).toContain("pas de demande d'exemple");
    expect((await enBase()).demandes).toEqual([]);
  }, 120_000);

  it("s'arrête et nomme les six migrations quand le fichier des demandes manque", async () => {
    const { code, texte } = await lancerEssais([], {
      refuge_admin_demandes: { data: null, erreur: { code: "PGRST202", message: "Could not find the function" } },
    });
    expect(code).toBe(1);
    expect(texte).toContain("six migrations");
  }, 60_000);

  it("sans --garder, rien ne reste en cours", async () => {
    expect((await lancerEssais([])).texte).toContain("Ménage : ");
    expect(await enBase()).toEqual({ habilitations: [], declarations: [], demandes: [] });
  }, 60_000);

  it("reste sous 60 écritures par heure et par compte, --garder compris, même lancé deux fois", async () => {
    for (let passage = 0; passage < 2; passage += 1) expect((await lancerEssais(["--garder"])).code).toBe(0);
    const comptees = await base.admin<{ qui: string; n: number }>(
      `select u.email as qui, count(*)::int as n from public.refuge_journal as j join auth.users as u on u.id = j.acteur
        where j.action in ('declaration_ajoutee', 'declaration_confirmee', 'declaration_retiree') group by 1`);
    for (const { qui, n } of comptees) expect(n, qui).toBeLessThanOrEqual(60);
    console.log(comptees.map(({ qui, n }) => `${qui.split(".alpisafe@")[0]} ${n / 2}`).join(", "));
  }, 120_000);

  it("ne promet pas de vérifier qu'une période terminée sort de la lecture publique, et le dit", async () => {
    const resultat = (await jouer(monde)).find((r) => r.nom.startsWith("Période passée"));
    expect(resultat?.nom).not.toContain("lecture publique");
    expect(resultat?.notes.join(" ")).toContain("tests PGlite");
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
    expect(resultats.length).toBeLessThan(20);
  }, 60_000);

  it("la commande entière, avec un client branché sur PGlite, affiche le bilan sans adresse", async () => {
    const sorties: string[] = [];
    const code = await lancer(essais, { env: ENV, charger: () => {}, creerClient: clientPGlite(), ecrire: (ligne: string) => sorties.push(ligne) });
    const texte = sorties.join("\n");
    expect(texte).toContain("Bilan : 20 réussis, 0 ratés.");
    expect(texte).toContain("Ménage : ");
    expect(texte).not.toContain("@exemple");
    expect(code).toBe(0);
  }, 60_000);
});
