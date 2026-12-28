import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  allowedValue,
  DECLARED_DAYS,
  isAcceptableText,
  isRestrictive,
  readDeclarations,
  type DeclaredField,
} from "@/features/refuges/logique/declarations";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";

const MIGRATION = "supabase/migrations/20261227000000_refuges_gardiens.sql";

// Refuges et comptes fictifs.
const HUT = "r000000000001";
const OTHER = "r000000000002";
const THIRD = "r000000000003";
const TABLES = ["refuge_administrateurs", "refuge_habilitations", "refuge_declarations", "refuge_journal"];
const PUBLIC_FUNCTIONS = ["refuge_declarations_publiques"];
const ACCOUNT_FUNCTIONS = [
  "refuge_admin_accorder", "refuge_admin_decider", "refuge_admin_declarations", "refuge_admin_habilitations",
  "refuge_admin_journal", "refuge_admin_retirer", "refuge_confirmer", "refuge_declarer", "refuge_mes_declarations",
  "refuge_mon_espace", "refuge_retirer_declaration",
];

let base: Awaited<ReturnType<typeof createDatabase>>;
let chef: string;
let gardien: string;
let voisine: string;
let passant: string;

beforeAll(async () => {
  base = await createDatabase(MIGRATION);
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

/** Jour de Paris décalé de `offset` jours, lu dans la base. */
async function day(offset = 0) {
  const [{ d }] = await base.admin<{ d: string }>("select to_char((now() at time zone 'Europe/Paris')::date + $1::int, 'YYYY-MM-DD') as d", [offset]);
  return d;
}

type Grant = { role?: string; direct?: boolean | null; expiry?: string | null; structures?: string[] };
const grant = (email: string, { role = "gardien", direct = null, expiry = null, structures = [HUT] }: Grant = {}) =>
  call(chef, "refuge_admin_accorder", `${email}@exemple.test`, role, structures, direct, expiry);

type Draft = { structure?: string; field?: string; value?: string; start?: number; end?: number | null; days?: number | null };
async function declare(caller: Caller, { structure = HUT, field = "ouverture", value = "ouvert", start = 0, end = null, days = null }: Draft = {}) {
  return call<{ id: string; etat: string }>(caller, "refuge_declarer", structure, field, value, await day(start), end === null ? null : await day(end), days);
}

type Row = { champ: string; valeur: string; debut: string; fin: string | null; role: string };
const published = (structures = [HUT]) => call<Row[]>(null, "refuge_declarations_publiques", structures);
const values = async (field: string) => (await published()).filter((row) => row.champ === field).map((row) => row.valeur).sort();
const stateOf = async (id: string) => (await base.admin<{ etat: string }>("select etat from public.refuge_declarations where id = $1", [id]))[0].etat;
const journal = () => base.admin<{ action: string; acteur: string | null; cible: string | null; structure: string; champ: string | null; valeur: string | null }>(
  "select action, acteur, cible, structure, champ, valeur from public.refuge_journal order by id");
const habilitationOf = async (user: string, structure = HUT) =>
  (await base.admin<{ id: string }>("select id from public.refuge_habilitations where user_id = $1 and structure = $2 and retiree_le is null", [user, structure]))[0].id;

const refused = (message: string, code = "42501") => expect.objectContaining({ code, message });
const DENIED = expect.objectContaining({ code: "42501" });
const NOT_ALLOWED = refused("refuge_non_habilite");

beforeEach(async () => {
  await base.db.exec("begin");
  chef = await account("chef");
  gardien = await account("gardien");
  voisine = await account("voisine");
  passant = await account("passant");
  await base.admin("insert into public.refuge_administrateurs (user_id) values ($1)", [chef]);
});

afterEach(async () => {
  await base.db.exec("rollback");
});

describe("droits", () => {
  it("n'ouvre aucune table, ni en lecture ni en écriture, à anon ni à un compte, même administrateur", async () => {
    const tables = await base.admin<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public' order by 1");
    expect(tables.map((t) => t.tablename)).toEqual([...TABLES].sort());
    for (const table of TABLES) {
      const [{ column_name: column }] = await base.admin<{ column_name: string }>(
        "select column_name from information_schema.columns where table_name = $1 and is_identity = 'NO' order by ordinal_position limit 1", [table]);
      for (const caller of [null, passant, chef]) {
        for (const query of [
          `select * from public.${table}`,
          `insert into public.${table} default values`,
          `update public.${table} set ${column} = ${column}`,
          `delete from public.${table}`,
          `truncate public.${table}`,
        ]) await expect(base.as(caller, query), query).rejects.toEqual(DENIED);
      }
    }
    for (const caller of [null, passant]) {
      await expect(base.as(caller, "select nextval('public.refuge_journal_id_seq')")).rejects.toEqual(DENIED);
    }
  });

  it("active et force la sécurité ligne par ligne sur les quatre tables", async () => {
    const rows = await base.admin<{ relrowsecurity: boolean; relforcerowsecurity: boolean }>(
      "select relrowsecurity, relforcerowsecurity from pg_class where relkind = 'r' and relname like 'refuge\\_%'");
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.relrowsecurity && r.relforcerowsecurity)).toBe(true);
  });

  it("limite l'exécution à la liste blanche exacte, et fige le chemin de recherche", async () => {
    const functions = await base.admin<{ proname: string; anon: boolean; connecte: boolean; secdef: boolean; config: string[] | null }>(
      `select proname, has_function_privilege('anon', oid, 'execute') as anon,
              has_function_privilege('authenticated', oid, 'execute') as connecte, prosecdef as secdef, proconfig as config
       from pg_proc where pronamespace = 'public'::regnamespace order by proname`);
    expect(functions.every((f) => f.proname.startsWith("refuge_"))).toBe(true);
    expect(functions.filter((f) => f.anon).map((f) => f.proname)).toEqual(PUBLIC_FUNCTIONS);
    expect(functions.filter((f) => f.connecte).map((f) => f.proname)).toEqual([...PUBLIC_FUNCTIONS, ...ACCOUNT_FUNCTIONS].sort());
    for (const f of functions) expect(f.config, f.proname).toEqual(['search_path=""']);
    for (const f of functions.filter((f) => f.anon || f.connecte)) expect(f.secdef, f.proname).toBe(true);
  });

  it("refuse chaque fonction d'administration à un compte ordinaire, à un gardien et à anon", async () => {
    await grant("gardien");
    const functions = await base.admin<{ proname: string; pronargs: number }>("select proname, pronargs from pg_proc where proname like 'refuge\\_admin\\_%'");
    expect(functions).toHaveLength(6);
    for (const { proname, pronargs } of functions) {
      const query = `select public.${proname}(${Array(pronargs).fill("null").join(", ")})`;
      for (const caller of [passant, gardien]) await expect(base.as(caller, query), proname).rejects.toEqual(refused("refuge_reserve"));
      await expect(base.as(null, query), proname).rejects.toEqual(DENIED);
    }
  });

  it("refuse tout à un visiteur sans compte, sauf la lecture publique", async () => {
    for (const name of ACCOUNT_FUNCTIONS) {
      const [{ pronargs }] = await base.admin<{ pronargs: number }>("select pronargs from pg_proc where proname = $1", [name]);
      await expect(base.as(null, `select public.${name}(${Array(pronargs).fill("null").join(", ")})`), name).rejects.toEqual(DENIED);
    }
    await expect(published()).resolves.toEqual([]);
    // Un jeton sans compte ne passe pas non plus le contrôle interne.
    await base.db.exec("set local role authenticated");
    await expect(base.db.query("select public.refuge_mon_espace()")).rejects.toEqual(refused("non_connecte"));
  });
});

describe("habilitations", () => {
  it("ne laisse pas un gardien agir sur un autre refuge", async () => {
    await grant("gardien");
    await grant("voisine", { structures: [OTHER] });
    const theirs = await declare(voisine, { structure: OTHER });
    await expect(declare(gardien, { structure: OTHER })).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_confirmer", theirs.id)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_retirer_declaration", theirs.id)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_mes_declarations", OTHER)).rejects.toEqual(NOT_ALLOWED);
    // Une déclaration qui n'existe pas donne la même réponse que celle d'un autre refuge.
    const unknown = "00000000-0000-4000-8000-000000000000";
    await expect(call(gardien, "refuge_confirmer", unknown)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_retirer_declaration", unknown)).rejects.toEqual(NOT_ALLOWED);
    expect(await stateOf(theirs.id)).toBe("publiee");
  });

  it("donne à un gestionnaire chacun de ses refuges et rien d'autre", async () => {
    await grant("gardien", { role: "gestionnaire", structures: [HUT, OTHER] });
    await declare(gardien, { structure: HUT });
    await declare(gardien, { structure: OTHER });
    await expect(declare(gardien, { structure: THIRD })).rejects.toEqual(NOT_ALLOWED);
    const space = await call<{ administrateur: boolean; habilitations: { structure: string; role: string; publication_directe: boolean }[] }>(gardien, "refuge_mon_espace");
    expect(space.administrateur).toBe(false);
    expect(space.habilitations.map((h) => [h.structure, h.role, h.publication_directe])).toEqual([[HUT, "gestionnaire", true], [OTHER, "gestionnaire", true]]);
  });

  it.each(["retirée", "expirée"])("coupe chaque accès d'une habilitation %s", async (how) => {
    await grant("gardien");
    const mine = await declare(gardien);
    if (how === "retirée") await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), false);
    else await base.admin("update public.refuge_habilitations set expire_le = $1", [await day(-1)]);
    await expect(declare(gardien, { field: "eau", value: "oui" })).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_confirmer", mine.id)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_retirer_declaration", mine.id)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_mes_declarations", HUT)).rejects.toEqual(NOT_ALLOWED);
    expect(await call(gardien, "refuge_mon_espace")).toEqual({ administrateur: false, habilitations: [] });
  });

  it("vaut encore le jour de son expiration", async () => {
    await grant("gardien", { expiry: await day(0) });
    await expect(declare(gardien)).resolves.toMatchObject({ etat: "publiee" });
  });

  it("remplace une habilitation expirée ou d'un autre rôle, une seule active, tout au journal", async () => {
    await grant("gardien", { expiry: await day(0) });
    await base.admin("update public.refuge_habilitations set expire_le = $1", [await day(-1)]);
    await grant("gardien");
    await grant("gardien", { role: "contributeur", direct: true });
    const rows = await base.admin<{ role: string; publication_directe: boolean; ouverte: boolean }>(
      "select role, publication_directe, retiree_le is null as ouverte from public.refuge_habilitations order by accordee_le, ouverte");
    expect(rows.filter((r) => r.ouverte)).toEqual([{ role: "contributeur", publication_directe: false, ouverte: true }]);
    expect(rows).toHaveLength(3);
    expect((await journal()).map((line) => line.action)).toEqual([
      "habilitation_accordee", "habilitation_retiree", "habilitation_accordee", "habilitation_retiree", "habilitation_accordee",
    ]);
    // Redonner à l'identique ne change rien.
    await grant("gardien", { role: "contributeur" });
    expect(await journal()).toHaveLength(5);
    await expect(base.admin(
      "insert into public.refuge_habilitations (user_id, role, structure, publication_directe) values ($1, 'gardien', $2, true)", [gardien, HUT],
    )).rejects.toMatchObject({ code: "23505" });
  });

  it("interdit la publication directe à un contributeur jusque dans la table", async () => {
    await expect(base.admin(
      "insert into public.refuge_habilitations (user_id, role, structure, publication_directe) values ($1, 'contributeur', $2, true)", [gardien, HUT],
    )).rejects.toMatchObject({ code: "23514" });
  });

  it("demande un compte à l'adresse confirmée, sans tenir compte de la casse, et des refuges bien écrits", async () => {
    await account("brouillon", false);
    await expect(grant("brouillon")).rejects.toEqual(refused("compte_introuvable", "P0001"));
    await expect(grant("personne")).rejects.toEqual(refused("compte_introuvable", "P0001"));
    await expect(grant("GARDIEN")).resolves.toBeTruthy();
    await expect(grant("voisine", { structures: [] })).rejects.toEqual(refused("structure_invalide", "22023"));
    await expect(grant("voisine", { structures: ["refuge-x"] })).rejects.toEqual(refused("structure_invalide", "22023"));
    await expect(grant("voisine", { structures: Array.from({ length: 51 }, (_, i) => `r${String(i).padStart(12, "0")}`) })).rejects.toEqual(refused("structure_invalide", "22023"));
    await expect(grant("voisine", { role: "administrateur" })).rejects.toEqual(refused("role_invalide", "22023"));
    await expect(grant("voisine", { expiry: await day(-1) })).rejects.toEqual(refused("periode_invalide", "22023"));
  });

  it("liste les habilitations avec l'adresse du compte, pour l'administrateur", async () => {
    await grant("gardien");
    expect(await call(chef, "refuge_admin_habilitations")).toMatchObject([{ structure: HUT, role: "gardien", adresse: "gardien@exemple.test", publication_directe: true }]);
  });
});

describe("validation", () => {
  it.each(["contributeur", "gardien"])("ne publie jamais sans validation : %s sans publication directe", async (role) => {
    await grant("gardien", { role, direct: role === "gardien" ? false : null });
    const proposal = await declare(gardien);
    expect(proposal.etat).toBe("en_attente");
    expect(await published()).toEqual([]);
    await expect(call(gardien, "refuge_confirmer", proposal.id)).rejects.toEqual(NOT_ALLOWED);
    await call(chef, "refuge_admin_decider", proposal.id, true, null);
    expect(await values("ouverture")).toEqual(["ouvert"]);
    // Une fois publiée, elle n'est plus à lui.
    await expect(call(gardien, "refuge_retirer_declaration", proposal.id)).rejects.toEqual(NOT_ALLOWED);
    await expect(call(gardien, "refuge_confirmer", proposal.id)).rejects.toEqual(NOT_ALLOWED);
  });

  it("laisse un contributeur retirer seulement ses propres propositions, et ne voir que les siennes en attente", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine", { role: "contributeur" });
    const mine = await declare(gardien);
    const theirs = await declare(voisine, { field: "eau", value: "oui" });
    await expect(call(gardien, "refuge_retirer_declaration", theirs.id)).rejects.toEqual(NOT_ALLOWED);
    expect(await call(gardien, "refuge_mes_declarations", HUT)).toMatchObject([{ id: mine.id, etat: "en_attente", de_moi: true }]);
    await call(gardien, "refuge_retirer_declaration", mine.id);
    expect(await stateOf(mine.id)).toBe("retiree");
    await expect(call(chef, "refuge_admin_decider", mine.id, true, null)).rejects.toEqual(refused("declaration_introuvable", "P0001"));
  });

  it("rend à l'administrateur, sans habilitation, ce qu'un refuge publie, et lui laisse retirer une déclaration encore valable", async () => {
    await grant("gardien");
    const valid = await declare(gardien, { field: "eau", value: "oui" });
    const coming = await declare(gardien, { value: "ferme", start: 20, end: 30 });
    const list = () => call<{ id: string }[]>(chef, "refuge_mes_declarations", HUT).then((rows) => rows.map((row) => row.id).sort());
    expect(await list()).toEqual([valid.id, coming.id].sort());
    await call(chef, "refuge_retirer_declaration", valid.id);
    expect(await list()).toEqual([coming.id]);
    expect((await published()).map((row) => row.champ)).toEqual(["ouverture"]);
  });

  it("laisse reconfirmer une période qui n'a pas commencé", async () => {
    await grant("gardien");
    const coming = await declare(gardien, { value: "ferme", start: 20, end: 30 });
    await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '40 days', declare_le = declare_le - interval '40 days'");
    await call(gardien, "refuge_confirmer", coming.id);
    expect(await published()).toMatchObject([{ declare_le: await day(-40), confirme_le: await day(0), debut: await day(20) }]);
  });

  it("garde la date de confirmation d'origine et le motif hors de la lecture publique", async () => {
    await grant("gardien", { role: "contributeur" });
    const proposal = await declare(gardien, { start: -1 });
    await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '10 days', declare_le = declare_le - interval '10 days'");
    await call(chef, "refuge_admin_decider", proposal.id, true, "Vu au téléphone avec le refuge.");
    expect(await published()).toEqual([{
      structure: HUT, champ: "ouverture", valeur: "ouvert", role: "contributeur", debut: await day(-1), fin: null,
      declare_le: await day(-10), confirme_le: await day(-10), validite_jours: 14,
    }]);
  });

  it("n'accepte pas une proposition périmée ou dépassée par une plus récente", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const past = await declare(gardien, { field: "eau", value: "oui", end: 1 });
    await base.admin("update public.refuge_declarations set debut = $1, fin = $1 where id = $2", [await day(-1), past.id]);
    await expect(call(chef, "refuge_admin_decider", past.id, true, null)).rejects.toEqual(refused("perimee", "P0001"));

    const old = await declare(gardien);
    await declare(voisine, { value: "ferme" });
    await expect(call(chef, "refuge_admin_decider", old.id, true, null)).rejects.toEqual(refused("plus_recente", "P0001"));
    expect(await stateOf(old.id)).toBe("en_attente");
    await call(chef, "refuge_admin_decider", old.id, false, null);
    expect(await stateOf(old.id)).toBe("refusee");
  });

  it("dit « plus récente », sans erreur d'index, quand la plus récente de même début est déjà finie", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const old = await declare(gardien, { field: "eau", value: "oui", end: 5 });
    const newer = await declare(voisine, { field: "eau", value: "oui", end: 1 });
    await base.admin("update public.refuge_declarations set debut = $1", [await day(-3)]);
    await base.admin("update public.refuge_declarations set fin = $1 where id = $2", [await day(-1), newer.id]);
    await expect(call(chef, "refuge_admin_decider", old.id, true, null)).rejects.toEqual(refused("plus_recente", "P0001"));
  });

  it("ne remplace pas une déclaration plus récente en acceptant une ancienne proposition", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const old = await declare(gardien, { start: -1 });
    const recent = await declare(voisine, { value: "ferme", end: 10 });
    await call(chef, "refuge_admin_decider", old.id, true, null);
    expect(await stateOf(recent.id)).toBe("publiee");
  });

  it("refuse une proposition dépassée par une plus récente, quel que soit son début", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const old = await declare(gardien);
    await declare(voisine, { value: "ferme", start: 5 });
    await expect(call(chef, "refuge_admin_decider", old.id, true, null)).rejects.toEqual(refused("plus_recente", "P0001"));
  });

  it("ne compare une fermeture datée qu'aux fermetures de même début", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const closure = await declare(gardien, { value: "ferme", end: 10 });
    const second = await declare(gardien, { value: "ferme", start: 1, end: 10 });
    await declare(voisine);
    await declare(voisine, { value: "ferme", start: 1, end: 20 });
    await call(chef, "refuge_admin_decider", closure.id, true, null);
    await expect(call(chef, "refuge_admin_decider", second.id, true, null)).rejects.toEqual(refused("plus_recente", "P0001"));
  });

  it("ne dit jamais « plus récente » pour un texte libre", async () => {
    await grant("gardien", { role: "contributeur" });
    await grant("voisine");
    const note = await declare(gardien, { field: "information", value: "Bois rentré." });
    await declare(voisine, { field: "information", value: "Eau coupée." });
    await expect(call(chef, "refuge_admin_decider", note.id, true, null)).resolves.toBeDefined();
  });

  it.each(["expirée", "d'un compte supprimé"])("n'accepte plus la proposition d'une habilitation %s, mais la refuse", async (how) => {
    await grant("gardien", { role: "contributeur" });
    const proposal = await declare(gardien);
    if (how === "expirée") await base.admin("update public.refuge_habilitations set expire_le = $1", [await day(-1)]);
    else await base.admin("delete from public.refuge_habilitations where user_id = $1", [gardien]);
    await expect(call(chef, "refuge_admin_decider", proposal.id, true, null)).rejects.toEqual(refused("habilitation_introuvable", "P0001"));
    await call(chef, "refuge_admin_decider", proposal.id, false, null);
    expect(await stateOf(proposal.id)).toBe("refusee");
  });

  it("sert la file à valider et les périmées de la plus ancienne à la plus récente, sans noyer les premières", async () => {
    await base.admin(
      `insert into public.refuge_declarations (structure, champ, valeur, debut, validite_jours, role, etat, declare_le, confirme_le)
       select $1, 'information', 'Note fictive ' || n, $2, 7, 'contributeur', etat, now() - interval '30 days' + n * interval '1 minute', now() - interval '30 days'
       from generate_series(1, 250) n, unnest(array['en_attente', 'publiee']) etat`, [HUT, await day(0)]);
    for (const filter of ["en_attente", "perimees"]) {
      const rows = await call<{ valeur: string }[]>(chef, "refuge_admin_declarations", filter);
      expect(rows.map((r) => r.valeur).slice(0, 2), filter).toEqual(["Note fictive 1", "Note fictive 2"]);
      expect(rows).toHaveLength(200);
    }
  });

  it("refuse un motif qui porte une adresse", async () => {
    await grant("gardien", { role: "contributeur" });
    const proposal = await declare(gardien);
    await expect(call(chef, "refuge_admin_decider", proposal.id, false, "écrire à x@exemple.test")).rejects.toEqual(refused("valeur_invalide", "22023"));
  });

  it("retire les propositions avec l'habilitation, et les déclarations publiées si on le demande", async () => {
    await grant("gardien", { direct: false });
    const pending = await declare(gardien);
    await grant("voisine");
    const kept = await declare(voisine, { field: "eau", value: "oui" });
    await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), false);
    expect(await stateOf(pending.id)).toBe("retiree");
    await call(chef, "refuge_admin_retirer", await habilitationOf(voisine), true);
    expect(await stateOf(kept.id)).toBe("retiree");
    await expect(call(chef, "refuge_admin_retirer", "00000000-0000-4000-8000-000000000000", false)).rejects.toEqual(refused("habilitation_introuvable", "P0001"));
  });

  describe("reconfirmations d'un compte retiré avec ses déclarations", () => {
    let shared: { id: string };
    /** Une déclaration de la voisine, vieille de dix jours. */
    beforeEach(async () => {
      await grant("gardien");
      await grant("voisine");
      shared = await declare(voisine, { field: "eau", value: "oui" });
      await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '10 days', declare_le = declare_le - interval '10 days'");
    });
    const confirmedOn = async () => (await published())[0];

    it("tombent : la déclaration d'un autre reste, à sa date d'avant, et le journal le dit", async () => {
      await call(gardien, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect(await stateOf(shared.id)).toBe("publiee");
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-10) });
      expect((await journal()).at(-1)).toMatchObject({ action: "confirmation_retiree", acteur: chef, cible: gardien, champ: "eau" });
    });

    it("restent si on garde ses déclarations", async () => {
      await call(gardien, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), false);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(0) });
    });

    it("laissent place à la dernière reconfirmation d'un autre, jamais à celle d'un compte déjà retiré", async () => {
      const confirmed = (user: string, days: number) => base.admin(
        `insert into public.refuge_journal (le, acteur, action, structure, champ, valeur, detail)
         values (now() - make_interval(days => $1), $2, 'declaration_confirmee', $3, 'eau', 'oui', jsonb_build_object('declaration', $4::text))`, [days, user, HUT, shared.id]);
      await confirmed(voisine, 6);
      await grant("passant");
      await call(passant, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(passant), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-6) });
      await call(gardien, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-6) });
    });

    it("tombent même si leur retrait ne change pas la date : elles ne reviennent pas quand la suivante tombe", async () => {
      await grant("passant");
      await call(gardien, "refuge_confirmer", shared.id);
      // Cinq jours passent, puis un autre compte reconfirme.
      await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '5 days'");
      await base.admin("alter table public.refuge_journal disable trigger user");
      await base.admin("update public.refuge_journal set le = le - interval '5 days' where action = 'declaration_confirmee'");
      await base.admin("alter table public.refuge_journal enable trigger user");
      await call(passant, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(0) });
      await call(chef, "refuge_admin_retirer", await habilitationOf(passant), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-10) });
    });

    it("celle d'un autre compte reste valable une fois les deux comptes supprimés", async () => {
      await grant("passant");
      await base.admin(
        `insert into public.refuge_journal (le, acteur, action, structure, champ, valeur, detail)
         values (now() - interval '3 days', $1, 'declaration_confirmee', $2, 'eau', 'oui', jsonb_build_object('declaration', $3::text))`, [passant, HUT, shared.id]);
      await call(gardien, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-3) });
      await base.admin("delete from auth.users where id in ($1, $2)", [gardien, passant]);
      await call(voisine, "refuge_confirmer", shared.id);
      const [{ id }] = await base.admin<{ id: string }>("select id from public.refuge_habilitations where user_id = $1", [voisine]);
      // La déclaration change d'auteur : le retrait de la voisine n'emporte alors que sa reconfirmation.
      await base.admin("update public.refuge_declarations set auteur = null where id = $1", [shared.id]);
      await call(chef, "refuge_admin_retirer", id, true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(-3) });
    });

    it("ne tombent qu'une fois : un compte rétabli puis retiré sans reconfirmer n'ajoute rien", async () => {
      await call(gardien, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      await grant("gardien");
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect((await journal()).filter((line) => line.action === "confirmation_retiree")).toHaveLength(1);
    });

    it("ne touchent pas une date posée après elles par un autre", async () => {
      await call(gardien, "refuge_confirmer", shared.id);
      await call(voisine, "refuge_confirmer", shared.id);
      await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
      expect(await confirmedOn()).toMatchObject({ confirme_le: await day(0) });
    });
  });

  it("filtre les déclarations de l'administration", async () => {
    await grant("gardien");
    await grant("voisine", { role: "contributeur" });
    const stale = await declare(gardien, { field: "presence", value: "present" });
    await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '2 days'");
    await declare(voisine);
    await declare(gardien, { field: "acces", value: "normal" });
    await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '7 days' where champ = 'acces'");
    const list = (filter: string) => call<{ champ: string; adresse: string }[]>(chef, "refuge_admin_declarations", filter);
    expect(await list("en_attente")).toMatchObject([{ champ: "ouverture", adresse: "voisine@exemple.test" }]);
    expect(await list("perimees")).toMatchObject([{ id: stale.id }]);
    expect(await list("toutes")).toHaveLength(3);
    await expect(list("autres")).rejects.toEqual(refused("filtre_invalide", "22023"));
  });
});

describe("remplacement", () => {
  beforeEach(async () => {
    await grant("gardien");
  });

  it("remplace la déclaration de même début", async () => {
    const first = await declare(gardien, { end: 10 });
    await declare(gardien, { end: 20 });
    expect(await stateOf(first.id)).toBe("remplacee");
  });

  it("une valeur sans fin et commencée remplace les autres sans fin commencées, pas les périodes", async () => {
    const before = await declare(gardien, { start: -1 });
    const later = await declare(gardien, { value: "ferme", start: 30 });
    const period = await declare(gardien, { value: "ferme", start: -1, end: 5 });
    expect(await stateOf(before.id)).toBe("remplacee");
    const open = await declare(gardien);
    expect(await stateOf(later.id)).toBe("publiee");
    expect(await stateOf(period.id)).toBe("publiee");
    expect(await stateOf(open.id)).toBe("publiee");
  });

  it("garde une fermeture datée qu'une valeur contraire de même début voudrait effacer", async () => {
    const closed = await declare(gardien, { value: "ferme", end: 30 });
    await declare(gardien, { value: "ouvert" });
    expect(await stateOf(closed.id)).toBe("publiee");
    expect(await values("ouverture")).toEqual(["ferme", "ouvert"]);
    // La corriger reste possible par une autre fermeture datée.
    await declare(gardien, { value: "ferme", end: 10 });
    expect(await stateOf(closed.id)).toBe("remplacee");
  });

  it("ne remplace pas une valeur restrictive sans fin par une valeur contraire commencée avant elle", async () => {
    const restriction = await declare(gardien, { field: "gardiennage", value: "non-garde" });
    await declare(gardien, { field: "gardiennage", value: "garde", start: -1 });
    expect(await stateOf(restriction.id)).toBe("publiee");
    await declare(gardien, { field: "gardiennage", value: "garde" });
    expect(await stateOf(restriction.id)).toBe("remplacee");
  });

  it("n'efface jamais une restriction ou une information par une autre", async () => {
    await declare(gardien, { field: "restrictions", value: "Passerelle retirée." });
    await declare(gardien, { field: "restrictions", value: "Eau coupée au lavoir." });
    expect(await values("restrictions")).toHaveLength(2);
  });

  it("laisse le champ sans valeur quand on retire la dernière", async () => {
    await declare(gardien, { start: -1 });
    const last = await declare(gardien, { value: "ferme" });
    await call(gardien, "refuge_retirer_declaration", last.id);
    expect(await values("ouverture")).toEqual([]);
    await expect(call(gardien, "refuge_retirer_declaration", last.id)).rejects.toEqual(refused("declaration_close", "P0001"));
  });

  it("interdit deux publications de même champ et même début, même en concurrence", async () => {
    await declare(gardien);
    await expect(base.admin(
      `insert into public.refuge_declarations (structure, champ, valeur, debut, validite_jours, role, etat)
       values ($1, 'ouverture', 'ferme', $2, 14, 'gardien', 'publiee')`, [HUT, await day(0)],
    )).rejects.toMatchObject({ code: "23505" });
  });

  it("reconfirme une déclaration publiée en cours, pas une période passée", async () => {
    const mine = await declare(gardien, { end: 3 });
    await base.admin("update public.refuge_declarations set confirme_le = confirme_le - interval '5 days'");
    await call(gardien, "refuge_confirmer", mine.id);
    expect((await published())[0]).toMatchObject({ confirme_le: await day(0) });
    await base.admin("update public.refuge_declarations set debut = $1, fin = $1", [await day(-1)]);
    await expect(call(gardien, "refuge_confirmer", mine.id)).rejects.toEqual(refused("perimee", "P0001"));
  });
});

describe("bornes", () => {
  beforeEach(async () => {
    await grant("gardien");
  });

  it.each([
    [{ field: "potable" }, "champ_invalide"],
    [{ value: "inconnu" }, "valeur_invalide"],
    [{ field: "eau", value: "peut-etre" }, "valeur_invalide"],
    [{ field: "capacite", value: "1000" }, "valeur_invalide"],
    [{ field: "capacite", value: "-1" }, "valeur_invalide"],
    [{ field: "information", value: "  a " }, "valeur_invalide"],
    [{ field: "information", value: "a".repeat(501) }, "valeur_invalide"],
    [{ start: -2 }, "periode_invalide"],
    [{ start: 551 }, "periode_invalide"],
    [{ end: 551 }, "periode_invalide"],
    [{ start: 3, end: 2 }, "periode_invalide"],
    [{ start: -1, end: -1 }, "periode_invalide"],
    [{ days: 0 }, "validite_invalide"],
    [{ days: 15 }, "validite_invalide"],
  ] as [Draft, string][])("refuse %o", async (draft, message) => {
    await expect(declare(gardien, draft)).rejects.toEqual(refused(message, "22023"));
  });

  it("refuse l'absence de champ, de valeur ou de début", async () => {
    await expect(call(gardien, "refuge_declarer", HUT, null, "oui", await day(), null, null)).rejects.toEqual(refused("champ_invalide", "22023"));
    await expect(call(gardien, "refuge_declarer", HUT, "eau", null, await day(), null, null)).rejects.toEqual(refused("valeur_invalide", "22023"));
    await expect(call(gardien, "refuge_declarer", HUT, "eau", "oui", null, null, null)).rejects.toEqual(refused("periode_invalide", "22023"));
  });

  it("accepte les bornes et une durée plus courte, et rogne les blancs d'un texte", async () => {
    await declare(gardien, { field: "capacite", value: "0", start: -1 });
    await declare(gardien, { field: "capaciteHiver", value: "999", start: 550, end: 550 });
    await declare(gardien, { days: 3 });
    await declare(gardien, { field: "information", value: "  Eau coupée.\n " });
    const rows = await published();
    expect(rows.find((r) => r.champ === "ouverture")).toMatchObject({ validite_jours: 3 });
    expect(rows.find((r) => r.champ === "information")).toMatchObject({ valeur: "Eau coupée." });
  });

  it("limite à 60 écritures par heure et par compte", async () => {
    const mine = await declare(gardien);
    for (let i = 1; i < 60; i++) await call(gardien, "refuge_confirmer", mine.id);
    const tooMany = refused("refuge_frequence", "P0001");
    await expect(declare(gardien, { field: "eau", value: "oui" })).rejects.toEqual(tooMany);
    await expect(call(gardien, "refuge_confirmer", mine.id)).rejects.toEqual(tooMany);
    await expect(call(gardien, "refuge_retirer_declaration", mine.id)).rejects.toEqual(tooMany);
    // L'administrateur peut toujours retirer.
    await expect(call(chef, "refuge_retirer_declaration", mine.id)).resolves.toBeDefined();
  });

  it("borne la lecture publique à 5 refuges, sans limite qui mêlerait leurs lignes", async () => {
    const huts = Array.from({ length: 5 }, (_, i) => `r00000000000${i + 1}`);
    await expect(published([...huts, "r000000000006"])).rejects.toEqual(refused("structure_invalide", "22023"));
    await base.admin(
      `insert into public.refuge_declarations (structure, champ, valeur, debut, validite_jours, role, etat)
       select s, 'information', 'Note fictive ' || n, $2, 7, 'gardien', 'publiee' from unnest($1::text[]) s, generate_series(1, 60) n`, [huts, await day(0)]);
    expect(await published(huts)).toHaveLength(300);
  });

  it("limite à 10 les publications non terminées d'un champ, après remplacement", async () => {
    for (let i = 0; i < 12; i++) await declare(gardien, { field: "eau", value: "oui" });
    for (let i = 0; i < 10; i++) await declare(gardien, { field: "information", value: `Note fictive ${i}` });
    const before = (await journal()).length;
    await expect(declare(gardien, { field: "information", value: "Une de trop." })).rejects.toEqual(refused("refuge_trop", "P0001"));
    expect(await journal()).toHaveLength(before);
    expect(await values("information")).toHaveLength(10);
    await base.admin("update public.refuge_declarations set debut = $1, fin = $1 where valeur = 'Note fictive 0'", [await day(-1)]);
    await expect(declare(gardien, { field: "information", value: "La suivante." })).resolves.toBeDefined();
  });

  it("limite à 10 les propositions en attente d'un compte sur un refuge", async () => {
    await grant("voisine", { role: "contributeur", structures: [HUT, OTHER] });
    await grant("passant", { role: "contributeur" });
    for (let i = 0; i < 10; i++) await declare(voisine, { field: "information", value: `Note fictive ${i}` });
    await expect(declare(voisine)).rejects.toEqual(refused("refuge_trop", "P0001"));
    await expect(declare(voisine, { structure: OTHER })).resolves.toBeDefined();
    await expect(declare(passant)).resolves.toBeDefined();
  });

  it("applique le plafond à l'acceptation aussi", async () => {
    await grant("voisine", { role: "contributeur" });
    const proposal = await declare(voisine, { field: "information", value: "Proposition fictive." });
    for (let i = 0; i < 10; i++) await declare(gardien, { field: "information", value: `Note fictive ${i}` });
    await expect(call(chef, "refuge_admin_decider", proposal.id, true, null)).rejects.toEqual(refused("refuge_trop", "P0001"));
    expect(await stateOf(proposal.id)).toBe("en_attente");
  });

  it("borne séparément les publiées et les propositions d'un refuge", async () => {
    await declare(gardien, { value: "ferme", end: 5 });
    await base.admin(
      `insert into public.refuge_declarations (structure, champ, valeur, debut, validite_jours, role, etat)
       select $1, 'information', 'Note fictive ' || n, $2, 7, 'contributeur', 'en_attente' from generate_series(1, 250) n`, [HUT, await day(0)]);
    const rows = await call<{ etat: string }[]>(gardien, "refuge_mes_declarations", HUT);
    expect(rows.filter((r) => r.etat === "publiee")).toHaveLength(1);
    expect(rows.filter((r) => r.etat === "en_attente")).toHaveLength(200);
  });

  it("ne montre ni compte, ni identifiant, ni période passée, ni proposition", async () => {
    await grant("voisine", { role: "contributeur" });
    await declare(voisine, { field: "eau", value: "oui" });
    const past = await declare(gardien, { field: "repas", value: "oui" });
    await base.admin("update public.refuge_declarations set debut = $1, fin = $1 where id = $2", [await day(-1), past.id]);
    await declare(gardien, { end: 2 });
    const rows = await published([HUT, OTHER]);
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(["champ", "confirme_le", "debut", "declare_le", "fin", "role", "structure", "valeur", "validite_jours"]);
    expect(readDeclarations(rows)).toHaveLength(1);
  });
});

describe("ordre des verrous", () => {
  // PGlite n'a qu'une connexion : l'ordre se lit dans le texte des fonctions.
  it.each([
    ["refuge_confirmer", ["refuge_habilitation(", "refuge_verrou_compte(", "for update"]],
    ["refuge_retirer_declaration", ["refuge_habilitation(", "refuge_verrou_compte(", "for update"]],
    ["refuge_declarer", ["refuge_habilitation(", "refuge_limiter(", "refuge_verrou_champ(", "insert into public.refuge_declarations"]],
    ["refuge_admin_decider", ["for share", "refuge_verrou_champ(", "for update"]],
    ["refuge_admin_retirer", ["update public.refuge_habilitations", "refuge_verrou_champ(", "update public.refuge_declarations"]],
    ["refuge_limiter", ["refuge_verrou_compte("]],
  ])("%s", async (name, steps) => {
    const [{ source }] = await base.admin<{ source: string }>("select prosrc as source from pg_proc where proname = $1", [name]);
    const positions = steps.map((step) => source.indexOf(step));
    expect(positions.every((position) => position >= 0), `${positions}`).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });
});

describe("journal", () => {
  it("garde une ligne par écriture, gardien et administrateur, sans adresse", async () => {
    await grant("gardien");
    await grant("voisine", { role: "contributeur" });
    const mine = await declare(gardien);
    await call(gardien, "refuge_confirmer", mine.id);
    await declare(gardien, { value: "ferme" });
    const a = await declare(voisine, { field: "eau", value: "oui" });
    const b = await declare(voisine, { field: "repas", value: "oui" });
    await call(chef, "refuge_admin_decider", a.id, true, null);
    await call(chef, "refuge_admin_decider", b.id, false, "Doublon.");
    await call(chef, "refuge_retirer_declaration", a.id);
    await call(chef, "refuge_admin_retirer", await habilitationOf(gardien), true);
    const lines = await journal();
    expect(lines.map((l) => [l.action, l.acteur === chef ? "admin" : "compte"])).toEqual([
      ["habilitation_accordee", "admin"], ["habilitation_accordee", "admin"],
      ["declaration_ajoutee", "compte"], ["declaration_confirmee", "compte"],
      ["declaration_ajoutee", "compte"], ["declaration_remplacee", "compte"],
      ["declaration_ajoutee", "compte"], ["declaration_ajoutee", "compte"],
      ["declaration_acceptee", "admin"], ["declaration_refusee", "admin"], ["declaration_retiree", "admin"],
      ["habilitation_retiree", "admin"], ["declaration_retiree", "admin"],
    ]);
    expect(JSON.stringify(await base.admin("select * from public.refuge_journal"))).not.toContain("@");
    const read = await call<{ id: number; action: string; acteur_adresse: string }[]>(chef, "refuge_admin_journal", HUT, null);
    expect(read).toHaveLength(13);
    expect(read[0]).toMatchObject({ action: "declaration_retiree", acteur_adresse: "chef@exemple.test" });
    expect(await call<unknown[]>(chef, "refuge_admin_journal", null, read[11].id)).toHaveLength(1);
    expect(await call<unknown[]>(chef, "refuge_admin_journal", OTHER, null)).toEqual([]);
  });

  it("est en ajout seul, même pour le propriétaire de la base", async () => {
    await grant("gardien");
    for (const query of [
      "update public.refuge_journal set action = 'autre'",
      "update public.refuge_journal set acteur = null",
      "update public.refuge_journal set cible = null",
      "delete from public.refuge_journal",
      "truncate public.refuge_journal",
    ]) {
      await base.db.exec("savepoint essai");
      await expect(base.admin(query), query).rejects.toMatchObject({ message: "journal_en_ajout_seul" });
      await base.db.exec("rollback to savepoint essai");
    }
  });
});

describe("ce que le site recopie", () => {
  const fields = Object.keys(DECLARED_DAYS) as DeclaredField[];
  const samples = ["ouvert", "ferme", "garde", "non-garde", "present", "absent", "disponible", "indisponible", "obligatoire", "conseillee",
    "non-necessaire", "normal", "restreint", "perturbe", "inconnu", "oui", "non", "0", "12", "999", "1000", "01", "-1", "", "Eau coupée."];

  it("a les mêmes champs et les mêmes durées que la base", async () => {
    const [{ def }] = await base.admin<{ def: string }>(
      "select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'refuge_declarations_champ_check'");
    expect([...def.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()).toEqual([...fields].sort());
    for (const field of fields) {
      expect((await base.admin("select public.refuge_validite($1) as d", [field]))[0], field).toEqual({ d: DECLARED_DAYS[field] });
    }
  });

  it("a les mêmes valeurs et les mêmes valeurs restrictives que la base", async () => {
    for (const field of fields) {
      for (const value of samples) {
        const [row] = await base.admin("select public.refuge_valeur_valide($1, $2) as valide, public.refuge_restrictive($1, $2) as restrictive", [field, value]);
        expect(row, `${field} ${value}`).toEqual({ valide: allowedValue(field, value), restrictive: isRestrictive(field, value) });
      }
    }
  });

  it.each([
    ["Fermé du 15/01/2027 au 20/01/2027.", true],
    ["Passerelle retirée à 2 700 m.", true],
    ["Refuge à 2700 m, 45 places, ouvert 7 jours sur 7.", true],
    ["Travaux le 2027-01-15.", true],
    ["Fermé 15.01.2027-20.01.2027.", true],
    ["Fermé 15/01/2027 - 20/01/2027.", true],
    ["Travaux le 15-01-2027.", true],
    ["Entre 2 700 m et 3 000 m.", true],
    ["Refuge fermé.Accès par le col.", true],
    ["Eau coupée.Chèvres au pré.", true],
    ["Ouvert les 1, 2, 3, 4, 5, 6, 7, 8, 9 et 10 mai.", true],
    ["Repas à 7:00, 12:30 et 19:00, coucher à 22:00.", true],
    ["Cols à 2 100 m, 2 350 m et 2 800 m.", true],
    ["Refuge ouvert.Me prévenir du nombre.", true],
    ["Refuge ouvert.WC/douche fermés.", true],
    ["Voir exemple.be", false],
    ["Voir exemple.co.uk", false],
    ["Voir exemple.ovh pour réserver.", false],
    ["Voir bit.ly/fictif", false],
    ["Écrire sur wa.me/fictif", false],
    ["Voir t.me/fictif", false],
    ["Réserver sur linktr.ee/fictif", false],
    ["Voir instagr.am/fictif", false],
    ["Voir lnkd.in/fictif", false],
    ["Voir http:exemple", false],
    ["Appeler le 06·00·00·00·00", false],
    ["Appeler le 06 • 00 • 00 • 00 • 00", false],
    ["Appeler le 06\u201400\u201400\u201400\u201400", false],
    ["Appeler le 06\u221200\u221200\u221200\u221200", false],
    ["Appeler le 06\u200700\u200700\u200700\u200700", false],
    ["Appeler le 06\u200b00\u200b00\u200b00\u200b00", false],
    ["Appeler le 06*00*00*00*00", false],
    ["Voir exemple.fr", false],
    ["Voir Exemple.COM pour réserver.", false],
    ["Voir mon-refuge.ch/reserver", false],
    ["Appeler le 06/00/00/00/00", false],
    ["Appeler le +33 (0)6 00 00 00 00", false],
    ["Appeler le 06_00_00_00_00", false],
    ["Le 15/01/2027, appeler le 06 00 00 00 00", false],
    ["Écrire à gardien@exemple.test", false],
    ["Voir https://exemple.test", false],
    ["Voir WWW.exemple.test", false],
    ["Appeler le 06 00 00 00 00", false],
    ["Appeler le +33 6.00.00.00.00", false],
    ["Appeler le 04-50-00-00-00", false],
    ["Appeler le 06\u00a000\u00a000\u00a000\u00a000", false],
    ["Appeler le 0600000000", false],
  ])("juge le texte %s comme la base", async (text, accepted) => {
    expect((await base.admin("select public.refuge_valeur_valide('information', $1) as ok", [text]))[0]).toEqual({ ok: accepted });
    expect(isAcceptableText(text)).toBe(accepted);
  });
});

describe("suppression d'un compte", () => {
  // Dernier du fichier : la suppression doit se jouer après des écritures déjà validées, comme en ligne.
  it("marche et efface le lien, en gardant déclarations et journal", async () => {
    await grant("chef");
    await grant("gardien");
    await declare(chef, { field: "eau", value: "oui" });
    await declare(gardien);
    await base.db.exec("commit; begin");
    await base.admin("delete from auth.users where id in ($1, $2)", [chef, gardien]);
    expect(await base.admin("select count(*)::int as n from public.refuge_habilitations")).toEqual([{ n: 0 }]);
    expect(await base.admin("select count(*)::int as n from public.refuge_declarations where auteur is null")).toEqual([{ n: 2 }]);
    expect(await base.admin("select count(*)::int as n, count(acteur)::int as a, count(cible)::int as c from public.refuge_journal")).toEqual([{ n: 4, a: 0, c: 0 }]);
    await base.db.exec("commit; begin");
  });
});
