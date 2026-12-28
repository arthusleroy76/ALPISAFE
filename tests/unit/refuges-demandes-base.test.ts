import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";
import { createMigratedDatabase } from "./supabase-test-base-pglite";

const GARDIENS = "supabase/migrations/20261227000000_refuges_gardiens.sql";
const DEMANDES = "supabase/migrations/20261228000000_refuges_demandes.sql";

// Refuges et comptes fictifs.
const HUT = "r000000000001";
const OTHER = "r000000000002";
const hut = (n: number) => `r${String(n).padStart(12, "0")}`;
const FUNCTIONS = [
  "refuge_admin_demandes", "refuge_admin_traiter_demande", "refuge_annuler_demande", "refuge_demander", "refuge_mes_demandes",
];
const MESSAGE = "Message fictif : je garde ce refuge cet hiver.";

let base: Awaited<ReturnType<typeof createDatabase>>;
let chef: string;
let adjoint: string;
let camille: string;
let passant: string;

beforeAll(async () => {
  base = await createDatabase(GARDIENS, DEMANDES);
}, 60_000);

async function account(name: string, confirmed = true) {
  const [{ id }] = await base.admin<{ id: string }>(
    "insert into auth.users (email, email_confirmed_at) values ($1, case when $2 then now() end) returning id",
    [`${name}@exemple.test`, confirmed],
  );
  return id;
}

async function call<T = unknown>(caller: Caller, name: string, ...args: unknown[]): Promise<T> {
  const places = args.map((_, index) => `$${index + 1}`).join(", ");
  const [row] = await base.as<{ r: T }>(caller, `select public.${name}(${places}) as r`, args);
  return row.r;
}

const ask = async (caller: Caller, structure = HUT, role = "gardien", message: string | null = null) =>
  (await call<{ id: string }>(caller, "refuge_demander", structure, role, message)).id;
const cancel = (caller: Caller, id: string) => call(caller, "refuge_annuler_demande", id);
type Decision = { accept?: boolean | null; direct?: boolean | null; expiry?: string | null; reason?: string | null };
const decide = (id: string, { accept = true, direct = null, expiry = null, reason = null }: Decision = {}, caller: Caller = chef) =>
  call(caller, "refuge_admin_traiter_demande", id, accept, direct, expiry, reason);
const grant = (email: string, role = "gardien", structure = HUT) =>
  call(chef, "refuge_admin_accorder", `${email}@exemple.test`, role, [structure], null, null);

type Mine = { id: string; structure: string; role: string; etat: string; demandee_le: string; traitee_le: string | null; motif: string | null };
const mine = (caller: Caller) => call<Mine[]>(caller, "refuge_mes_demandes");
type Pending = { id: string; adresse: string; structure: string; role: string; message: string | null; demandee_le: string; role_actuel: string | null; publication_directe_actuelle: boolean | null; expire_le_actuel: string | null };
const queue = () => call<Pending[]>(chef, "refuge_admin_demandes");

const row = async (id: string) => (await base.admin<{ etat: string; message: string | null; motif: string | null; traitee_par: string | null }>(
  "select etat, message, motif, traitee_par from public.refuge_demandes where id = $1", [id]))[0];
const habilitations = (user: string) => base.admin<{ role: string; structure: string; publication_directe: boolean; expire_le: string | null }>(
  "select role, structure, publication_directe, expire_le::text from public.refuge_habilitations where user_id = $1 and retiree_le is null order by structure", [user]);
const journal = () => base.admin<{ action: string; acteur: string | null; cible: string | null; structure: string; champ: string | null; valeur: string | null; detail: Record<string, unknown> }>(
  "select action, acteur, cible, structure, champ, valeur, detail from public.refuge_journal order by id");
async function day(offset = 0) {
  const [{ d }] = await base.admin<{ d: string }>("select to_char((now() at time zone 'Europe/Paris')::date + $1::int, 'YYYY-MM-DD') as d", [offset]);
  return d;
}

const refused = (message: string, code = "P0001") => expect.objectContaining({ code, message });
const DENIED = expect.objectContaining({ code: "42501" });
const UNKNOWN = "00000000-0000-4000-8000-000000000000";

beforeEach(async () => {
  await base.db.exec("begin");
  chef = await account("chef");
  adjoint = await account("adjoint");
  camille = await account("camille");
  passant = await account("passant");
  await base.admin("insert into public.refuge_administrateurs (user_id) values ($1), ($2)", [chef, adjoint]);
});

afterEach(async () => {
  await base.db.exec("rollback");
});

describe("droits", () => {
  it("n'ouvre la table ni en lecture ni en écriture, même à l'auteur ou à l'administrateur", async () => {
    await ask(camille);
    for (const caller of [null, camille, chef]) {
      for (const query of [
        "select * from public.refuge_demandes",
        "insert into public.refuge_demandes default values",
        "update public.refuge_demandes set etat = 'acceptee'",
        "delete from public.refuge_demandes",
        "truncate public.refuge_demandes",
      ]) await expect(base.as(caller, query), query).rejects.toEqual(DENIED);
    }
  });

  it("active et force la sécurité ligne par ligne, avec une seule politique réservée à postgres", async () => {
    expect(await base.admin("select relrowsecurity as active, relforcerowsecurity as forcee from pg_class where oid = 'public.refuge_demandes'::regclass"))
      .toEqual([{ active: true, forcee: true }]);
    expect(await base.admin("select array_to_string(roles, ',') as roles from pg_policies where tablename = 'refuge_demandes'")).toEqual([{ roles: "postgres" }]);
  });

  it("n'ouvre les cinq fonctions qu'aux comptes connectés, avec un chemin de recherche vide", async () => {
    const functions = await base.admin<{ proname: string; anon: boolean; connecte: boolean; secdef: boolean; config: string[] | null }>(
      `select proname, has_function_privilege('anon', oid, 'execute') as anon,
              has_function_privilege('authenticated', oid, 'execute') as connecte, prosecdef as secdef, proconfig as config
       from pg_proc where pronamespace = 'public'::regnamespace and proname like '%demande%' order by proname`);
    expect(functions.map((f) => f.proname)).toEqual(FUNCTIONS);
    for (const f of functions) expect(f, f.proname).toMatchObject({ anon: false, connecte: true, secdef: true, config: ['search_path=""'] });
  });

  it("refuse tout à un visiteur sans compte", async () => {
    for (const query of [
      `select public.refuge_demander('${HUT}', 'gardien')`,
      "select public.refuge_mes_demandes()",
      `select public.refuge_annuler_demande('${UNKNOWN}')`,
      "select public.refuge_admin_demandes()",
      `select public.refuge_admin_traiter_demande('${UNKNOWN}', true)`,
    ]) await expect(base.as(null, query), query).rejects.toEqual(DENIED);
  });

  it("refuse les fonctions d'administration à un compte ordinaire, à l'auteur et à un gardien", async () => {
    const id = await ask(camille);
    await grant("passant", "gardien", OTHER);
    for (const caller of [camille, passant]) {
      await expect(call(caller, "refuge_admin_demandes")).rejects.toEqual(refused("refuge_reserve", "42501"));
      await expect(decide(id, {}, caller)).rejects.toEqual(refused("refuge_reserve", "42501"));
    }
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
  });

  it("refuse un compte dont le jeton ne porte pas d'identifiant", async () => {
    await base.db.exec("set local role authenticated");
    await expect(base.db.query("select public.refuge_mes_demandes()")).rejects.toMatchObject({ message: "non_connecte" });
  });
});

describe("demander", () => {
  it("crée une demande en attente, visible de son auteur, sans habilitation", async () => {
    const id = await ask(camille, HUT, "gestionnaire", MESSAGE);
    expect(await mine(camille)).toEqual(
      [{ id, structure: HUT, role: "gestionnaire", etat: "en_attente", demandee_le: await day(), traitee_le: null, motif: null }]);
    expect(await mine(passant)).toEqual([]);
    expect(await habilitations(camille)).toEqual([]);
  });

  it.each([
    ["contributeur", "role_invalide", { role: "contributeur" }],
    ["un rôle absent", "role_invalide", { role: null }],
    ["un refuge mal écrit", "structure_invalide", { structure: "refuge" }],
    ["un refuge absent", "structure_invalide", { structure: null }],
    ["un message trop court", "valeur_invalide", { message: "ok" }],
    ["un message trop long", "valeur_invalide", { message: "a".repeat(501) }],
    ["un message avec une adresse", "valeur_invalide", { message: "Écris à camille@exemple.test" }],
    ["un message avec un lien", "valeur_invalide", { message: "Voir www.exemple.test" }],
    ["un message avec un numéro", "valeur_invalide", { message: "Appelle le 06 00 00 00 00" }],
  ])("refuse %s", async (_cas, message, given) => {
    const draft = { structure: HUT, role: "gardien", message: null, ...given };
    await expect(call(camille, "refuge_demander", draft.structure, draft.role, draft.message)).rejects.toEqual(refused(message, "22023"));
    expect(await mine(camille)).toEqual([]);
  });

  it("rogne le message et tient un message vide pour absent", async () => {
    const trimmed = await ask(camille, HUT, "gardien", `  \n${MESSAGE}  `);
    const empty = await ask(camille, OTHER, "gardien", "   ");
    expect((await row(trimmed)).message).toBe(MESSAGE);
    expect((await row(empty)).message).toBeNull();
  });

  it("n'en admet qu'une en attente par compte et par refuge, quel que soit le rôle", async () => {
    const first = await ask(camille);
    await expect(ask(camille, HUT, "gestionnaire")).rejects.toEqual(refused("demande_en_cours"));
    await ask(passant);
    await ask(camille, OTHER);
    await cancel(camille, first);
    await expect(ask(camille)).resolves.toBeDefined();
    await expect(base.admin("insert into public.refuge_demandes (user_id, structure, role) values ($1, $2, 'gardien')", [camille, HUT]))
      .rejects.toMatchObject({ code: "23505" });
  });

  it("refuse le rôle déjà tenu sur ce refuge, accepte un autre rôle ou un rôle expiré", async () => {
    await grant("camille");
    await expect(ask(camille)).rejects.toEqual(refused("deja_habilite"));
    await expect(ask(camille, OTHER)).resolves.toBeDefined();
    await expect(ask(camille, HUT, "gestionnaire")).resolves.toBeDefined();
    await grant("passant");
    await base.admin("update public.refuge_habilitations set expire_le = $1 where user_id = $2", [await day(-1), passant]);
    await expect(ask(passant)).resolves.toBeDefined();
  });

  it("s'arrête à 5 demandes en attente par compte", async () => {
    const ids = [];
    for (let n = 1; n <= 5; n += 1) ids.push(await ask(camille, hut(n)));
    await expect(ask(camille, hut(6))).rejects.toEqual(refused("trop_de_demandes"));
    await ask(passant, hut(6));
    await decide(ids[0], { accept: false });
    await expect(ask(camille, hut(6))).resolves.toBeDefined();
  });

  it("s'arrête à 10 demandes sur 24 heures, annulées comprises", async () => {
    for (let n = 1; n <= 10; n += 1) await cancel(camille, await ask(camille, hut(n)));
    await expect(ask(camille, hut(11))).rejects.toEqual(refused("trop_de_demandes"));
    await expect(ask(passant, hut(11))).resolves.toBeDefined();
  });

  it("ne compte plus les demandes de plus de 24 heures", async () => {
    // Le journal est en ajout seul : les lignes anciennes sont posées telles quelles.
    await base.admin(
      "insert into public.refuge_journal (acteur, action, structure, le) select $1, 'demande_ajoutee', $2, now() - interval '25 hours' from generate_series(1, 10)",
      [camille, HUT]);
    await expect(ask(camille)).resolves.toBeDefined();
  });
});

describe("mes demandes et annulation", () => {
  it("montre les demandes en attente d'abord, puis les plus récentes, 20 au plus", async () => {
    await base.admin(
      `insert into public.refuge_demandes (user_id, structure, role, etat, demandee_le)
       select $1, 'r' || lpad(n::text, 12, '0'), 'gardien', case when n <= 2 then 'en_attente' else 'annulee' end, now() - (30 - n) * interval '1 day'
       from generate_series(1, 25) as n`, [camille]);
    const lues = await mine(camille);
    expect(lues).toHaveLength(20);
    expect(lues.slice(0, 4).map((d) => d.structure)).toEqual([hut(2), hut(1), hut(25), hut(24)]);
    expect(lues.at(-1)?.structure).toBe(hut(8));
  });

  it("annule, date l'annulation et efface le message", async () => {
    const id = await ask(camille, HUT, "gardien", MESSAGE);
    await cancel(camille, id);
    expect(await mine(camille)).toMatchObject([{ id, etat: "annulee", traitee_le: await day(), motif: null }]);
    expect(await row(id)).toEqual({ etat: "annulee", message: null, motif: null, traitee_par: null });
    expect(await queue()).toEqual([]);
  });

  it("répond de même pour la demande d'un autre, une demande absente et une demande close", async () => {
    const id = await ask(camille);
    for (const caller of [passant, chef]) await expect(cancel(caller, id)).rejects.toEqual(refused("demande_introuvable"));
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
    await expect(cancel(camille, UNKNOWN)).rejects.toEqual(refused("demande_introuvable"));
    await decide(id);
    await expect(cancel(camille, id)).rejects.toEqual(refused("demande_introuvable"));
    const other = await ask(camille, OTHER);
    await cancel(camille, other);
    await expect(cancel(camille, other)).rejects.toEqual(refused("demande_introuvable"));
  });
});

describe("administration", () => {
  it("sert les demandes de la plus ancienne à la plus récente, avec l'adresse, le message et ce que l'acceptation remplace", async () => {
    await call(chef, "refuge_admin_accorder", "camille@exemple.test", "gardien", [HUT], true, await day(30));
    const second = await ask(passant, OTHER, "gardien");
    const first = await ask(camille, HUT, "gestionnaire", MESSAGE);
    await base.admin("update public.refuge_demandes set demandee_le = now() - interval '2 days' where id = $1", [first]);
    expect(await queue()).toEqual([
      { id: first, adresse: "camille@exemple.test", structure: HUT, role: "gestionnaire", message: MESSAGE, demandee_le: await day(-2),
        role_actuel: "gardien", publication_directe_actuelle: true, expire_le_actuel: await day(30) },
      { id: second, adresse: "passant@exemple.test", structure: OTHER, role: "gardien", message: null, demandee_le: await day(),
        role_actuel: null, publication_directe_actuelle: null, expire_le_actuel: null },
    ]);
  });

  it("borne la file aux 200 demandes les plus anciennes", async () => {
    await base.admin(
      `insert into public.refuge_demandes (user_id, structure, role, demandee_le)
       select $1, 'r' || lpad(n::text, 12, '0'), 'gardien', now() - (300 - n) * interval '1 minute' from generate_series(1, 201) as n`, [camille]);
    const lues = await queue();
    expect(lues).toHaveLength(200);
    expect([lues[0].structure, lues[199].structure]).toEqual([hut(1), hut(200)]);
  });

  it("accepte : accorde l'habilitation sans publication directe tant que l'administrateur ne la choisit pas", async () => {
    const id = await ask(camille, HUT, "gardien", MESSAGE);
    await decide(id);
    expect(await habilitations(camille)).toEqual([{ role: "gardien", structure: HUT, publication_directe: false, expire_le: null }]);
    expect(await row(id)).toEqual({ etat: "acceptee", message: null, motif: null, traitee_par: chef });
    expect(await mine(camille)).toMatchObject([{ etat: "acceptee", traitee_le: await day(), motif: null }]);
  });

  it("accepte avec publication directe, date de fin et motif", async () => {
    const id = await ask(camille, HUT, "gestionnaire");
    await decide(id, { direct: true, expiry: await day(30), reason: "  Lien vérifié par le contact public.  " });
    expect(await habilitations(camille)).toEqual([{ role: "gestionnaire", structure: HUT, publication_directe: true, expire_le: await day(30) }]);
    expect((await mine(camille))[0].motif).toBe("Lien vérifié par le contact public.");
  });

  it("remplace le rôle tenu par le rôle demandé", async () => {
    await grant("camille", "gardien");
    await decide(await ask(camille, HUT, "gestionnaire"));
    expect((await habilitations(camille)).map((h) => h.role)).toEqual(["gestionnaire"]);
    expect((await journal()).map((l) => l.action).slice(-3)).toEqual(["habilitation_retiree", "habilitation_accordee", "demande_acceptee"]);
  });

  it("n'écrase pas le même rôle accordé après la demande", async () => {
    const id = await ask(camille);
    await call(adjoint, "refuge_admin_accorder", "camille@exemple.test", "gardien", [HUT], true, null);
    await expect(decide(id)).rejects.toEqual(refused("deja_habilite"));
    expect(await habilitations(camille)).toEqual([{ role: "gardien", structure: HUT, publication_directe: true, expire_le: null }]);
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
    await expect(decide(id, { accept: false })).resolves.toBeDefined();
  });

  it("n'écrase pas un autre rôle accordé après la demande, que la liste déjà lue ne montrait pas", async () => {
    const id = await ask(camille);
    // PGlite date à la milliseconde : la demande est reculée pour précéder à coup sûr l'habilitation.
    await base.admin("update public.refuge_demandes set demandee_le = now() - interval '1 minute' where id = $1", [id]);
    await call(adjoint, "refuge_admin_accorder", "camille@exemple.test", "gestionnaire", [HUT], true, null);
    await expect(decide(id)).rejects.toEqual(refused("deja_habilite"));
    expect(await habilitations(camille)).toEqual([{ role: "gestionnaire", structure: HUT, publication_directe: true, expire_le: null }]);
  });

  it("n'écrase pas le même rôle devenu actif avant la demande puis redemandé hors des contrôles d'envoi", async () => {
    await call(chef, "refuge_admin_accorder", "camille@exemple.test", "gardien", [HUT], true, null);
    const [{ id }] = await base.admin<{ id: string }>(
      "insert into public.refuge_demandes (user_id, structure, role) values ($1, $2, 'gardien') returning id", [camille, HUT]);
    await expect(decide(id)).rejects.toEqual(refused("deja_habilite"));
  });

  it("refuse : garde le motif pour la personne, efface le message, n'accorde rien", async () => {
    const id = await ask(camille, HUT, "gardien", MESSAGE);
    await decide(id, { accept: false, direct: true, reason: "Lien non vérifié." });
    expect(await habilitations(camille)).toEqual([]);
    expect(await row(id)).toEqual({ etat: "refusee", message: null, motif: "Lien non vérifié.", traitee_par: chef });
    expect(await mine(camille)).toMatchObject([{ etat: "refusee", motif: "Lien non vérifié." }]);
  });

  it("tient un motif vide pour absent", async () => {
    const id = await ask(camille);
    await decide(id, { accept: false, reason: "  " });
    expect((await row(id)).motif).toBeNull();
  });

  it.each([
    ["sans choix entre accepter et refuser", { accept: null }],
    ["avec une adresse dans le motif", { accept: false, reason: "Écris à chef@exemple.test" }],
    ["avec un motif trop court", { accept: false, reason: "no" }],
  ])("ne traite rien %s", async (_cas, given) => {
    const id = await ask(camille);
    await expect(decide(id, given as Decision)).rejects.toEqual(refused("valeur_invalide", "22023"));
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
  });

  it("refuse une date de fin passée et laisse la demande en attente", async () => {
    const id = await ask(camille);
    await expect(decide(id, { expiry: await day(-1) })).rejects.toEqual(refused("periode_invalide", "22023"));
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
  });

  it("n'habilite pas un compte à l'adresse non confirmée, même si un autre compte confirmé porte la même adresse", async () => {
    const unconfirmed = await account("double", false);
    const id = await ask(unconfirmed);
    await expect(decide(id)).rejects.toEqual(refused("compte_introuvable"));
    const twin = await account("double");
    await expect(decide(id)).rejects.toEqual(refused("compte_introuvable"));
    expect(await habilitations(twin)).toEqual([]);
    expect(await row(id)).toMatchObject({ etat: "en_attente" });
    await expect(decide(id, { accept: false })).resolves.toBeDefined();
  });

  it("ne traite qu'une fois : le second administrateur trouve la demande close", async () => {
    const id = await ask(camille);
    await decide(id, { accept: false });
    await expect(decide(id, {}, adjoint)).rejects.toEqual(refused("demande_introuvable"));
    expect(await habilitations(camille)).toEqual([]);
    const cancelled = await ask(camille, OTHER);
    await cancel(camille, cancelled);
    await expect(decide(cancelled)).rejects.toEqual(refused("demande_introuvable"));
    await expect(decide(UNKNOWN)).rejects.toEqual(refused("demande_introuvable"));
  });

  // PGlite n'a qu'une connexion : le verrou se lit dans le texte des fonctions.
  it("verrouille la ligne de la demande avant d'accorder, et le compte avant de compter", async () => {
    for (const [name, steps] of [
      ["refuge_admin_traiter_demande", ["for update", "pg_advisory_xact_lock(", "from public.refuge_habilitations", "refuge_admin_accorder(", "update public.refuge_demandes"]],
      ["refuge_demander", ["refuge_verrou_compte(", "select count(*)", "insert into public.refuge_demandes"]],
    ] as const) {
      const [{ source }] = await base.admin<{ source: string }>("select prosrc as source from pg_proc where proname = $1", [name]);
      const positions = steps.map((step) => source.indexOf(step));
      expect(positions.every((position) => position >= 0), `${name} ${positions}`).toBe(true);
      expect(positions, name).toEqual([...positions].sort((a, b) => a - b));
    }
  });
});

describe("journal", () => {
  it("garde une ligne par geste, sans message ni adresse, avec le demandeur en cible des réponses", async () => {
    const cancelled = await ask(camille, HUT, "gardien", MESSAGE);
    await cancel(camille, cancelled);
    const accepted = await ask(camille, HUT, "gardien", MESSAGE);
    await decide(accepted, { reason: "Lien vérifié." });
    const rejected = await ask(camille, OTHER, "gestionnaire", MESSAGE);
    await decide(rejected, { accept: false });
    const lines = (await journal()).filter((l) => l.action.startsWith("demande_"));
    const line = (action: string, acteur: string, cible: string | null, structure: string, valeur: string, demande: string, motif: string | null) =>
      ({ action, acteur, cible, structure, champ: null, valeur, detail: { demande, motif } });
    expect(lines).toEqual([
      line("demande_ajoutee", camille, null, HUT, "gardien", cancelled, null),
      line("demande_annulee", camille, null, HUT, "gardien", cancelled, null),
      line("demande_ajoutee", camille, null, HUT, "gardien", accepted, null),
      line("demande_acceptee", chef, camille, HUT, "gardien", accepted, "Lien vérifié."),
      line("demande_ajoutee", camille, null, OTHER, "gestionnaire", rejected, null),
      line("demande_refusee", chef, camille, OTHER, "gestionnaire", rejected, null),
    ]);
    const all = JSON.stringify(await base.admin("select * from public.refuge_journal"));
    expect(all).not.toContain("Message fictif");
    expect(all).not.toContain("@");
  });

  it("ne compte pas les demandes dans la limite de 60 écritures par heure", async () => {
    await ask(camille);
    const [{ source }] = await base.admin<{ source: string }>("select prosrc as source from pg_proc where proname = 'refuge_limiter'");
    expect(source).not.toContain("demande");
  });
});

describe("migration", () => {
  it("se rejoue sur des données sans rien perdre", async () => {
    const id = await ask(camille, HUT, "gardien", MESSAGE);
    for (const migration of [DEMANDES, GARDIENS, DEMANDES]) await base.db.exec(readFileSync(migration, "utf8"));
    expect(await row(id)).toMatchObject({ etat: "en_attente", message: MESSAGE });
    expect(await mine(camille)).toHaveLength(1);
  });
});

describe("suppression d'un compte", () => {
  it("emporte ses demandes et détache l'administrateur qui les a traitées", async () => {
    const db = await createMigratedDatabase();
    const query = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
    const user = async (name: string) =>
      (await query<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [`${name}@exemple.test`]))[0].id;
    const act = async (caller: string, sql: string, params: unknown[] = []) => {
      const claims = { sub: caller, amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }] };
      await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
      await db.exec("set role authenticated");
      try {
        return await query<{ r: { id: string } }>(sql, params);
      } finally {
        await db.exec("reset role");
      }
    };
    const admin = await user("chef");
    const asker = await user("camille");
    await query("insert into public.refuge_administrateurs (user_id) values ($1)", [admin]);
    const [{ r }] = await act(asker, "select public.refuge_demander($1, 'gardien') as r", [HUT]);
    await act(asker, "select public.refuge_demander($1, 'gardien', $2) as r", [OTHER, MESSAGE]);
    await act(admin, "select public.refuge_admin_traiter_demande($1, true) as r", [r.id]);

    await act(admin, "select public.supprimer_mon_compte() as r");
    expect(await query("select count(*)::int as n, count(traitee_par)::int as par from public.refuge_demandes")).toEqual([{ n: 2, par: 0 }]);
    await act(asker, "select public.supprimer_mon_compte() as r");
    expect(await query("select count(*)::int as n from public.refuge_demandes")).toEqual([{ n: 0 }]);
    expect(await query("select count(*)::int as n, count(acteur)::int as a, count(cible)::int as c from public.refuge_journal")).toEqual([{ n: 4, a: 0, c: 0 }]);
  }, 60_000);
});
