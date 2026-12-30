import { readFileSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Caller } from "./refuges-gardiens-pglite";

const MIGRATIONS = ["supabase/migrations/20261227000000_refuges_gardiens.sql", "supabase/migrations/20261230000000_refuges_avis.sql"];
const HUT = "r000000000001";
const TABLES = ["refuge_avis", "refuge_avis_signalements", "refuge_avis_envois"];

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

type Draft = { key?: string; structure?: string; rating?: number; visit?: number; state?: string | null; access?: string; comment?: string };
const publish = async (caller: Caller, { key, structure = HUT, rating = 4, visit = -3, state = "ouvert", access = "", comment = "Accueil simple." }: Draft = {}) =>
  call(caller, "refuge_avis_publier", key ?? `${structure}:${visit}`, structure, rating, await day(visit), state, access, comment);
type Listed = { total: number; moyenne: number | null; avis: { id: string; note: number; visite: string; de_moi: boolean; cle: string | null; retour: string }[] };
const stored = () => base.admin<{ retour: string; supprime: boolean }>("select retour, supprime_le is not null as supprime from public.refuge_avis order by visite");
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
    expect((await listed()).avis).toHaveLength(2);
  });

  it("moyenne et total : le dernier avis de chaque compte, pas toutes ses dates", async () => {
    for (let n = 1; n <= 5; n++) await publish(ana, { visit: -n, rating: n === 1 ? 4 : 1 });
    await publish(bo, { visit: -40, rating: 2 });
    expect(await listed()).toMatchObject({ total: 2, moyenne: 3 });
    expect((await listed()).avis).toHaveLength(6);
  });

  it("joint toujours mes avis, même hors des 50 visites les plus récentes", async () => {
    await publish(ana, { visit: -400 });
    await base.admin("insert into public.refuge_avis (user_id, structure, note, visite) select $1, $2, 3, current_date - 1 - n from generate_series(1, 55) as n", [bo, HUT]);
    expect((await listed()).avis).toHaveLength(50);
    const mine = await listed(ana);
    expect(mine.avis).toHaveLength(51);
    expect(mine.avis.filter((row) => row.de_moi)).toMatchObject([{ cle: `${HUT}:-400` }]);
  });

  it("ne rend la clé d'un avis qu'à son auteur", async () => {
    await publish(ana, { key: "appareil-1" });
    expect((await listed()).avis[0].cle).toBeNull();
    expect((await listed(bo)).avis[0].cle).toBeNull();
    expect((await listed(ana)).avis[0].cle).toBe("appareil-1");
  });

  it("date corrigée puis republiée : un seul avis public", async () => {
    await publish(ana, { key: "a1", visit: -5 });
    await publish(ana, { key: "a1", visit: -6 });
    expect((await listed()).avis).toMatchObject([{ visite: await day(-6) }]);
    // Corrigée vers la date d'un autre de ses avis : il n'en reste qu'un à cette date.
    await publish(ana, { key: "a2", visit: -9 });
    await publish(ana, { key: "a1", visit: -9, comment: "Corrigé" });
    expect((await listed()).avis).toMatchObject([{ visite: await day(-9), retour: "Corrigé" }]);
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

  it("limite à 20 envois par heure et par compte, que supprimer ou remplacer ne remet pas à zéro", async () => {
    for (let n = 0; n < 10; n++) {
      await publish(ana);
      const [{ id }] = (await listed(ana)).avis;
      await call(ana, "refuge_avis_supprimer", id);
    }
    for (let n = 0; n < 10; n++) await publish(ana, { rating: 2 });
    await expect(publish(ana)).rejects.toEqual(refused("refuge_frequence", "P0001"));
    await publish(bo);
    await base.admin("update public.refuge_avis_envois set le = le - interval '2 hours'");
    await publish(ana);
  });

  it("supprimer garde la ligne hors de toute lecture ; le texte signalé reste, sinon il est vidé", async () => {
    await publish(ana, { visit: -5 });
    await publish(ana, { visit: -8 });
    const [first] = (await listed(ana)).avis;
    await call(bo, "refuge_avis_signaler", first.id);
    for (const { id } of (await listed(ana)).avis) await call(ana, "refuge_avis_supprimer", id);
    expect(await listed(ana)).toMatchObject({ total: 0, moyenne: null, avis: [] });
    expect(await stored()).toEqual([{ retour: "", supprime: true }, { retour: "Accueil simple.", supprime: true }]);
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{ id: first.id, signalements: 1, supprime: true }]);
    await call(chef, "refuge_avis_admin_decider", first.id, false);
    expect((await stored()).map((row) => row.retour)).toEqual(["", ""]);
    // Republier le même avis retrouve la ligne, et son signalement quand il n'a pas été écarté.
    await publish(ana, { visit: -5 });
    expect((await listed()).avis).toMatchObject([{ id: first.id }]);
  });

  it("un avis supprimé puis republié garde ses signalements", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await call(ana, "refuge_avis_supprimer", id);
    await publish(ana);
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{ id, signalements: 1, supprime: false }]);
  });

  it("un avis retiré par l'administration ferme ce refuge à ce compte, à toute date", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await call(chef, "refuge_avis_admin_decider", id, true);
    await expect(publish(ana, { visit: -4 })).rejects.toEqual(refused("avis_retire", "P0001"));
    await publish(ana, { structure: "r000000000002" });
    await publish(bo);
    expect((await listed()).total).toBe(1);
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

  it("fige le texte signalé : l'administration le reçoit même après réécriture, à côté du texte courant", async () => {
    await publish(ana, { rating: 1, access: "Accès signalé.", comment: "Texte signalé." });
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await publish(ana, { rating: 5, comment: "Autre texte" });
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{
      id, note: 5, retour: "Autre texte", signalements: 1,
      textes_signales: [{ note: 1, acces: "Accès signalé.", retour: "Texte signalé." }],
    }]);
  });

  it("la migration se rejoue, y compris sur des signalements sans copie du texte", async () => {
    await publish(ana);
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await base.db.exec("alter table public.refuge_avis_signalements drop column note, drop column acces, drop column retour");
    await base.db.exec(readFileSync(MIGRATIONS[1], "utf8"));
    await base.db.exec(readFileSync(MIGRATIONS[1], "utf8"));
    expect(await call(chef, "refuge_avis_admin_signales")).toMatchObject([{ id, signalements: 1, textes_signales: [] }]);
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
    const [{ id }] = (await listed()).avis;
    await call(bo, "refuge_avis_signaler", id);
    await call(ana, "refuge_avis_supprimer", id);
    await base.admin("delete from auth.users where id = $1", [ana]);
    for (const table of TABLES) expect(await base.admin(`select count(*)::int as n from public.${table}`), table).toEqual([{ n: 0 }]);
  });
});
