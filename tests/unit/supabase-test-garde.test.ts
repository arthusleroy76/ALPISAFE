import { readdirSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { describe, expect, it } from "vitest";
import { main as comptes } from "../../scripts/supabase-test/comptes.mjs";
import { main as essais } from "../../scripts/supabase-test/essais.mjs";
import { lancer, lireConfig, MARQUE, ouvrir } from "../../scripts/supabase-test/garde.mjs";
import { main as menage } from "../../scripts/supabase-test/menage.mjs";

// Valeurs fictives.
const REFERENCE = "abcdefghijklmnopqrst";
const URL_TEST = `https://${REFERENCE}.supabase.co`;
const CLE = "sb_publishable_FictiveFictive123";
// Clé secrète factice, assemblée ici : écrite d'un bloc, elle ressemblerait à une vraie pour un détecteur de secrets.
const SECRETE = ["sb", "secret", "FictiveFictive123"].join("_");
const MOT_DE_PASSE = "Fictif-MotDePasse-42";
const ENV = {
  ALPISAFE_TEST_SUPABASE_URL: URL_TEST,
  ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: CLE,
  ALPISAFE_TEST_PROJET: REFERENCE,
  ALPISAFE_TEST_MOT_DE_PASSE: MOT_DE_PASSE,
};

type Env = Record<string, string | undefined>;
const jeton = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signature`;

/** Faux client : note chaque appel, et répond ce qu'on lui dit. */
function faux(repondre: (nom: string) => unknown = () => ({ data: null, error: null })) {
  const appels: string[] = [];
  let clients = 0;
  const appel = async (nom: string) => {
    appels.push(nom);
    return repondre(nom);
  };
  const creerClient = () => {
    clients += 1;
    return {
      rpc: (nom: string) => appel(`rpc:${nom}`),
      from: (table: string) => ({ select: () => ({ limit: () => appel(`from:${table}`) }) }),
      auth: {
        signInWithPassword: () => appel("connexion"),
        signUp: () => appel("inscription"),
        signOut: () => appel("deconnexion"),
      },
    };
  };
  return { creerClient, appels, clients: () => clients };
}

function sansValeur(texte: string, env: Env) {
  const valeurs = [...Object.entries(env).filter(([nom]) => nom !== "CI").map(([, valeur]) => valeur), REFERENCE, CLE, MOT_DE_PASSE];
  for (const valeur of valeurs) if (valeur && valeur.length > 3) expect(texte).not.toContain(valeur);
  expect(texte).not.toMatch(/\n\s+at /);
}

const REFUS: [string, Env, string][] = [
  ...Object.keys(ENV).map((nom): [string, Env, string] => [`${nom} absente`, { ...ENV, [nom]: undefined }, nom]),
  ...[
    `http://${REFERENCE}.supabase.co`,
    `${URL_TEST}/`,
    `${URL_TEST}/rest/v1`,
    `https://${REFERENCE}.supabase.co.exemple.test`,
    "https://exemple.test",
    "http://localhost:54321",
  ].map((adresse): [string, Env, string] => [`adresse refusée ${adresse}`, { ...ENV, ALPISAFE_TEST_SUPABASE_URL: adresse }, "ALPISAFE_TEST_SUPABASE_URL"]),
  ["référence différente", { ...ENV, ALPISAFE_TEST_PROJET: "zyxwvutsrqponmlkjihg" }, "ALPISAFE_TEST_PROJET"],
  ["clé secrète", { ...ENV, ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: SECRETE }, "ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY"],
  ["jeton service_role", { ...ENV, ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: jeton("service_role") }, "ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY"],
  ...(
    [
      ["espace devant une clé secrète", ` ${SECRETE}`],
      ["tabulation devant une clé secrète", `\t${SECRETE}`],
      ["espace devant un jeton service_role", ` ${jeton("service_role")}`],
      ["espace devant une clé publique", ` ${CLE}`],
      ["saut de ligne après une clé publique", `${CLE}\n`],
      ["jeton illisible", "abc.def-illisible.ghi"],
      ["jeton anon suivi d'une partie", `${jeton("anon")}.suite`],
      ["chaîne quelconque", "une-chaine-quelconque"],
    ] as const
  ).map(([cas, cle]): [string, Env, string] => [cas, { ...ENV, ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: cle }, "Publishable key"]),
  ["intégration continue", { ...ENV, CI: "1" }, "CI"],
  ["CI vide mais présente", { ...ENV, CI: "" }, "CI"],
  ["mot de passe court", { ...ENV, ALPISAFE_TEST_MOT_DE_PASSE: "Court-123" }, "ALPISAFE_TEST_MOT_DE_PASSE"],
  ["adresse de base mal écrite", { ...ENV, ALPISAFE_TEST_ADRESSES: "pas-une-adresse" }, "ALPISAFE_TEST_ADRESSES"],
];

async function jouer(commande: Parameters<typeof lancer>[0], env: Env, client = faux()) {
  const sorties: string[] = [];
  const code = await lancer(commande, { env, charger: () => {}, creerClient: client.creerClient, ecrire: (ligne: string) => sorties.push(ligne) });
  return { code, texte: sorties.join("\n"), client };
}

describe("garde : refus sans réseau", () => {
  it.each(REFUS)("refuse : %s", async (_, env, variable) => {
    const { code, texte, client } = await jouer(essais, env);
    expect(code).toBe(1);
    expect(texte).toContain(variable);
    sansValeur(texte, env);
    expect(client.clients()).toBe(0);
  });

  it("accepte une clé publique, ancien jeton anon compris", () => {
    expect(lireConfig(ENV).reference).toBe(REFERENCE);
    expect(() => lireConfig({ ...ENV, ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: jeton("anon") })).not.toThrow();
  });
});

describe("garde : preuve distante", () => {
  const erreur = (status: number, code: string, message: string) => () => ({ data: null, status, error: { code, message } });
  const MARQUE_ABSENTE = "marquer-projet-de-test.sql";
  const API = "API de données";
  const INJOIGNABLE = "injoignable";
  const CLE_REFUSEE = "clé est refusée";
  const MOTIFS = [MARQUE_ABSENTE, API, INJOIGNABLE, CLE_REFUSEE];
  const fuite = `${URL_TEST} apikey=${CLE} password=${MOT_DE_PASSE} qui@exemple.test`;

  const MAUVAISES: [string, () => unknown, string][] = [
    ["la fonction manque", erreur(404, "PGRST202", `Could not find the function at ${fuite}`), MARQUE_ABSENTE],
    ["le droit d'exécution manque", erreur(401, "42501", `permission denied for function ${fuite}`), MARQUE_ABSENTE],
    ["le texte diffère", () => ({ data: "projet de test", status: 200, error: null }), MARQUE_ABSENTE],
    ["le schéma n'est pas exposé", erreur(406, "PGRST106", `The schema must be one of the following: ${fuite}`), API],
    ["l'API de données ne répond pas", erreur(503, "PGRST002", `Could not query the database ${fuite}`), API],
    ["l'adresse de l'API rend 404", erreur(404, "", fuite), API],
    ["la requête ne part pas", erreur(0, "", `TypeError: fetch failed ${fuite}`), INJOIGNABLE],
    ["la bibliothèque lève une erreur", () => {
      throw new Error(`fetch failed ${fuite}`);
    }, INJOIGNABLE],
    ["la clé est refusée", erreur(401, "", `Invalid API key ${fuite}`), CLE_REFUSEE],
  ];
  const COMMANDES = { comptes, essais, menage };

  for (const [cas, repondre, attendu] of MAUVAISES) {
    it.each(Object.entries(COMMANDES))(`${cas} : %s n'écrit rien et nomme la cause`, async (_, commande) => {
      const { code, texte, client } = await jouer(commande, ENV, faux(repondre));
      expect(code).toBe(1);
      expect(client.appels).toEqual(["rpc:alpisafe_projet_de_test"]);
      expect(client.clients()).toBe(1);
      expect(texte).toContain("Rien n'a été écrit");
      expect(MOTIFS.filter((motif) => texte.includes(motif))).toEqual([attendu]);
      sansValeur(texte, ENV);
      expect(texte).not.toContain("qui@exemple.test");
    });
  }

  it("ne donne un client qu'après la preuve", async () => {
    const client = faux(() => ({ data: MARQUE, error: null }));
    const porte = await ouvrir(ENV, client.creerClient);
    expect(client.appels).toEqual(["rpc:alpisafe_projet_de_test"]);
    expect(porte.nouveauClient()).toBeDefined();
  });

  it("masque une erreur levée après la preuve", async () => {
    const client = faux((nom) => {
      if (nom === "rpc:alpisafe_projet_de_test") return { data: MARQUE, error: null };
      throw new Error(`boum ${URL_TEST} ${CLE} ${MOT_DE_PASSE} ${jeton("anon")} qui@exemple.test`);
    });
    const { code, texte } = await jouer(comptes, ENV, client);
    expect(code).toBe(1);
    sansValeur(texte, ENV);
    expect(texte).not.toContain("eyJ");
    expect(texte).not.toContain("qui@exemple.test");
  });

  it("reste le seul fichier à créer un client", () => {
    const dossier = "scripts/supabase-test";
    const fautifs = readdirSync(dossier).filter((nom) => nom !== "garde.mjs" && readFileSync(`${dossier}/${nom}`, "utf8").includes("@supabase/"));
    expect(fautifs).toEqual([]);
  });
});

/** Projet de test simulé côté authentification seulement. */
function projet(reponses: Partial<Record<"connexion" | "inscription", unknown>>) {
  return faux((nom) => {
    if (nom === "rpc:alpisafe_projet_de_test") return { data: MARQUE, error: null };
    return reponses[nom as "connexion"] ?? { data: null, error: null };
  });
}
const SESSION = { data: { session: {}, user: { id: "00000000-0000-4000-8000-000000000001" } }, error: null };
const INCONNU = { data: { session: null, user: null }, error: { code: "invalid_credentials", message: "Invalid login credentials" } };

describe("modèle .env.supabase-test.example", () => {
  it("garde entières des valeurs qui contiennent « # »", () => {
    const factices: Record<string, string> = {
      ALPISAFE_TEST_SUPABASE_URL: "https://factice.exemple.test/#ancre",
      ALPISAFE_TEST_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_factice#1",
      ALPISAFE_TEST_PROJET: "factice#projet",
      ALPISAFE_TEST_MOT_DE_PASSE: "abc#def-factice",
      ALPISAFE_TEST_ADRESSES: "nom#factice@exemple.test",
    };
    const rempli = readFileSync(".env.supabase-test.example", "utf8").replace(
      /^(ALPISAFE_TEST_\w+=)("?)("?)$/gm,
      (_, debut: string, ouvrant: string, fermant: string) => `${debut}${ouvrant}${factices[debut.slice(0, -1)]}${fermant}`,
    );
    expect(parseEnv(rempli)).toEqual(factices);
  });
});

describe("comptes fictifs", () => {
  it("inscrit les six rôles et donne la ligne SQL, sans adresse ni mot de passe", async () => {
    const { code, texte, client } = await jouer(comptes, ENV, projet({ connexion: INCONNU, inscription: SESSION }));
    expect(code).toBe(0);
    expect(client.appels.filter((a) => a === "inscription")).toHaveLength(6);
    expect(texte).toContain("insert into public.refuge_administrateurs (user_id) values ('00000000-0000-4000-8000-000000000001') on conflict do nothing;");
    expect(texte).not.toContain("@");
    sansValeur(texte, ENV);
  });

  it("explique les deux issues quand l'adresse fictive est refusée", async () => {
    const refus = { data: { session: null }, error: { code: "email_address_invalid", message: 'Email address "ordinaire.alpisafe@exemple.test" is invalid' } };
    const { code, texte, client } = await jouer(comptes, ENV, projet({ connexion: INCONNU, inscription: refus }));
    expect(code).toBe(1);
    expect(client.appels.filter((a) => a === "inscription")).toHaveLength(1);
    expect(texte).toContain("ALPISAFE_TEST_ADRESSES");
    expect(texte).toContain("Add user");
    expect(texte).not.toContain("ordinaire.alpisafe@exemple.test");
  });

  it("dit que « Confirm email » est resté activé quand l'inscription ne rend pas de session", async () => {
    const sansSession = { data: { session: null, user: { id: "x" } }, error: null };
    const { code, texte } = await jouer(comptes, ENV, projet({ connexion: INCONNU, inscription: sansSession }));
    expect(code).toBe(1);
    expect(texte).toContain("Confirm email");
  });
});

describe("ménage des comptes", () => {
  it("ne supprime rien sans la demande explicite, et les six comptes avec", async () => {
    const reponses = () =>
      faux((nom) => {
        if (nom === "rpc:alpisafe_projet_de_test") return { data: MARQUE, error: null };
        if (nom === "connexion") return SESSION;
        if (nom === "rpc:refuge_mon_espace") return { data: { administrateur: false, habilitations: [] }, error: null };
        return { data: null, error: null };
      });
    const sans = await jouer(menage, ENV, reponses());
    expect(sans.client.appels).not.toContain("rpc:supprimer_mon_compte");
    expect(sans.client.appels).not.toContain("inscription");
    const avec = await jouer((env, creer, ecrire) => menage(env, creer, ecrire, ["--supprimer-les-comptes", "--sans-menage"]), ENV, reponses());
    expect(avec.client.appels.filter((a) => a === "rpc:supprimer_mon_compte")).toHaveLength(6);
    expect(avec.client.appels).not.toContain("inscription");
    expect(avec.texte).toContain("remise-a-zero.sql");
    sansValeur(avec.texte, ENV);
  });
});
