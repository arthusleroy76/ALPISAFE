import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";

const MIGRATIONS = ["supabase/migrations/20261227000000_refuges_gardiens.sql", "supabase/migrations/20261230000000_refuges_avis.sql"];
const HUT = "r000000000001";
const TABLES = ["refuge_avis", "refuge_avis_signalements"];

let base: Awaited<ReturnType<typeof createDatabase>>;
let chef: string;
let ana: string;
let bo: string;

beforeAll(async () => {
  base = await createDatabase(...MIGRATIONS);
}, 60_000);

async function account(name: string) {
  const [{ id }] = await base.admin<{ id: string }>("insert into auth.users (email, email_confirmed_at) values ($1, now()) returning id", [`${name}@exemple.test`]);
  return id;
}

async function call<T = unknown>(caller: Caller, name: string, ...args: unknown[]): Promise<T> {
  const places = args.map((_, index) => `$${index + 1}`).join(", ");
  const [row] = await base.as<{ r: T }>(caller, `select public.${name}(${places}) as r`, args);
  return row.r;
}

async function day(offset = 0) {
  const [{ d }] = await base.admin<{ d: string }>("select to_char((now() at time zone 'Europe/Paris')::date + $1::int, 'YYYY-MM-DD') as d", [offset]);
  return d;
}

type Draft = { structure?: string; rating?: number; visit?: number; state?: string | null; access?: string; comment?: string };
const publish = async (caller: Caller, { structure = HUT, rating = 4, visit = -3, state = "ouvert", access = "", comment = "Accueil simple." }: Draft = {}) =>
  call(caller, "refuge_avis_publier", structure, rating, await day(visit), state, access, comment);
type Listed = { total: number; moyenne: number | null; avis: { id: string; note: number; de_moi: boolean; retour: string }[] };
const listed = (caller: Caller = null) => call<Listed>(caller, "refuge_avis_publics", [HUT]);
const refused = (message: string, code: string) => expect.objectContaining({ code, message });

beforeEach(async () => {
  await base.db.exec("begin");
  [chef, ana, bo] = [await account("chef"), await account("ana"), await account("bo")];
  await base.admin("insert into public.refuge_administrateurs (user_id) values ($1)", [chef]);
});
afterEach(async () => {
  await base.db.exec("rollback");
});

describe("avis partagés (migration non appliquée)", () => {
  it("ne donne aucun droit direct sur les tables", async () => {
    for (const table of TABLES) {
      for (const caller of [null, ana]) await expect(base.as(caller, `select * from public.${table}`)).rejects.toMatchObject({ code: "42501" });
    }
  });

  it("publie avec un compte, se lit sans compte, sans nom ni courriel ni identifiant de compte", async () => {
    await expect(publish(null)).rejects.toMatchObject({ code: "42501" });
    await publish(ana);
    await publish(bo, { rating: 1 });
    const read = await listed();
    expect(read).toMatchObject({ total: 2, moyenne: 2.5 });
    expect(JSON.stringify(read)).not.toContain("exemple.test");
    expect(JSON.stringify(read)).not.toContain(ana);
    expect(read.avis.every((row) => !row.de_moi)).toBe(true);
    expect((await listed(ana)).avis.filter((row) => row.de_moi)).toHaveLength(1);
  });

  it("un avis par compte, refuge et date de visite : la seconde publication remplace", async () => {
    await publish(ana);
    await publish(ana, { rating: 2 });
    expect(await listed()).toMatchObject({ total: 1, moyenne: 2 });
    await publish(ana, { visit: -10 });
    expect((await listed()).total).toBe(2);
  });

  it("refuse une note, une date, un état, un refuge ou un texte hors règles", async () => {
    await expect(publish(ana, { rating: 6 })).rejects.toEqual(refused("valeur_invalide", "22023"));
    await expect(publish(ana, { visit: 1 })).rejects.toEqual(refused("periode_invalide", "22023"));
    await expect(publish(ana, { state: "plein" })).rejects.toEqual(refused("valeur_invalide", "22023"));
    await expect(publish(ana, { structure: "x" })).rejects.toEqual(refused("structure_invalide", "22023"));
    for (const comment of ["ecris a moi@exemple.test", "voir www.exemple.fr", "appelle le 06 12 34 56 78", "x".repeat(501)]) {
      await expect(publish(ana, { comment })).rejects.toEqual(refused("valeur_invalide", "22023"));
    }
    await expect(publish(ana, { access: "x".repeat(201) })).rejects.toEqual(refused("valeur_invalide", "22023"));
  });

  it("limite à 20 publications par heure et par compte", async () => {
    for (let n = 0; n < 20; n++) await publish(ana, { visit: -n });
    await expect(publish(ana, { visit: -30 })).rejects.toEqual(refused("refuge_frequence", "P0001"));
  });

  it("on ne retire que le sien ; l'administration retire après signalement, et rien ne revient", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await expect(call(bo, "refuge_avis_supprimer", id)).rejects.toEqual(refused("refuge_reserve", "42501"));
    await call(bo, "refuge_avis_signaler", id);
    await call(bo, "refuge_avis_signaler", id);
    await expect(call(bo, "refuge_avis_admin_signales")).rejects.toEqual(refused("refuge_reserve", "42501"));
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{ id, signalements: 1 }]);
    await call(chef, "refuge_avis_admin_decider", id, true);
    expect((await listed()).total).toBe(0);
    await expect(call(ana, "refuge_avis_supprimer", id)).rejects.toEqual(refused("avis_retire", "P0001"));
    await expect(publish(ana)).rejects.toEqual(refused("avis_retire", "P0001"));
    expect(await base.admin("select action from public.refuge_journal")).toEqual([{ action: "avis_retire" }]);
  });

  it("republier ne fait pas disparaître un signalement", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await publish(ana, { comment: "Autre texte" });
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{ id, retour: "Autre texte", signalements: 1 }]);
  });

  it("un signalement écarté laisse l'avis ; l'auteur peut supprimer le sien", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await call(chef, "refuge_avis_admin_decider", id, false);
    expect(await call(chef, "refuge_avis_admin_signales")).toEqual([]);
    await call(ana, "refuge_avis_supprimer", id);
    expect((await listed()).total).toBe(0);
  });

  it("disparaît avec le compte", async () => {
    await publish(ana);
    await base.admin("delete from auth.users where id = $1", [ana]);
    expect((await listed()).total).toBe(0);
    expect(await base.admin("select count(*)::int as n from public.refuge_avis")).toEqual([{ n: 0 }]);
  });
});
