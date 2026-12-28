import type { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { controler, createMigratedDatabase } from "./supabase-test-base-pglite";

let db: PGlite;
beforeAll(async () => {
  db = await createMigratedDatabase();
}, 60_000);
beforeEach(async () => {
  await db.exec("begin");
});
afterEach(async () => {
  await db.exec("rollback");
});

const aCorriger = async () => (await controler(db)).filter((ligne) => ligne.resultat === "À CORRIGER");

const ETAT = `
  select 'relation' as sorte, c.oid::regclass::text as nom, concat_ws(' ', c.relrowsecurity, c.relforcerowsecurity, c.relacl::text) as etat
    from pg_class as c where c.relnamespace in ('public'::regnamespace, 'cron'::regnamespace)
  union all
  select 'fonction', p.oid::regprocedure::text, concat_ws(' ', p.proacl::text, p.proconfig::text, md5(p.prosrc))
    from pg_proc as p where p.pronamespace = 'public'::regnamespace
  union all
  select 'declencheur', t.tgname, t.tgenabled::text from pg_trigger as t where not t.tgisinternal
  union all
  select 'tache', j.jobname, j.schedule from cron.job as j
  order by 1, 2`;

describe("controle-apres-migration.sql", () => {
  it("dit OK sur chaque ligne après les six migrations, bilan en dernier, sous la limite de 100 lignes", async () => {
    const lignes = await controler(db);
    expect(lignes.filter((ligne) => ligne.resultat !== "OK")).toEqual([]);
    expect(lignes.at(-1)).toMatchObject({ controle: "Bilan", trouve: "0 à corriger, 0 à regarder" });
    expect(lignes.filter((ligne) => ligne.controle.startsWith("Fonction public."))).toHaveLength(42);
    expect(lignes.length).toBeLessThan(100);
  });

  it("dit aussi OK sur un projet qui ne donne aucun droit par défaut", async () => {
    const neuve = await createMigratedDatabase({ droitsParDefaut: false });
    expect((await controler(neuve)).filter((ligne) => ligne.resultat !== "OK")).toEqual([]);
  }, 60_000);

  it("ne modifie rien et passe dans une transaction en lecture seule", async () => {
    const avant = (await db.query(ETAT)).rows;
    await db.exec("set transaction read only");
    await controler(db);
    expect((await db.query(ETAT)).rows).toEqual(avant);
  });

  it.each([
    ["sécurité par ligne non forcée", "alter table public.sorties no force row level security", "Table sorties : sécurité par ligne"],
    ["lecture du journal donnée à anon", "grant select on public.refuge_journal to anon", "Table refuge_journal : droits de anon"],
    ["lecture d'une seule colonne donnée à anon", "grant select (acteur) on public.refuge_journal to anon", "Table refuge_journal : droits de anon"],
    ["politique ajoutée", "create policy ouverte on public.sorties for select using (true)", "Table sorties : politiques"],
    ["déclaration ouverte à anon", "grant execute on function public.refuge_declarer(text, text, text, date, date, integer) to anon", "Fonction public.refuge_declarer"],
    ["message des demandes lisible", "grant select (message) on public.refuge_demandes to authenticated", "Table refuge_demandes : droits de authenticated"],
    ["traitement d'une demande ouvert à anon", "grant execute on function public.refuge_admin_traiter_demande(uuid, boolean, boolean, date, text) to anon", "Fonction public.refuge_admin_traiter_demande"],
    ["index des demandes en attente supprimé", "drop index public.refuge_demandes_attente_idx", "Index des 8 tables"],
    ["fonction sans chemin de recherche", "alter function public.voir_partage(text) reset search_path", "Fonction public.voir_partage"],
    ["fonction manquante", "drop function public.refuge_confirmer(uuid)", "Fonction public.refuge_confirmer"],
    ["déclencheur du journal retiré", "drop trigger refuge_journal_sans_vidage on public.refuge_journal", "Déclencheur refuge_journal_sans_vidage"],
    ["déclencheur du journal désactivé", "alter table public.refuge_journal disable trigger refuge_journal_lignes_figees", "Déclencheur refuge_journal_lignes_figees"],
    ["compteur du journal ouvert", "grant usage on sequence public.refuge_journal_id_seq to authenticated", "Compteur du journal"],
    ["tâche de purge absente", "delete from cron.job", "Purge horaire des partages expirés"],
    ["schéma cron absent", "drop schema cron cascade", "Purge horaire des partages expirés"],
    ["table manquante", "drop table public.positions_partagees", "Table positions_partagees : sécurité par ligne"],
    ["vue ajoutée sur le journal", "create view public.v_journal as select * from public.refuge_journal", "Tables et vues hors migrations"],
    ["copie d'une table ouverte aux visiteurs", "create table public.copie as select * from public.refuge_habilitations", "Tables et vues hors migrations"],
    ["vue matérialisée ouverte sur une colonne", "create materialized view public.m as select 1 as a; revoke all on public.m from anon, authenticated; grant select (a) on public.m to anon", "Tables et vues hors migrations"],
    ["index des habilitations supprimé", "drop index public.refuge_habilitations_active_idx", "Index des 8 tables"],
    ["index de publication supprimé", "drop index public.refuge_declarations_publiee_idx", "Index des 8 tables"],
    ["unicité du jeton retirée", "alter table public.partages drop constraint partages_jeton_empreinte_key", "Contraintes des 8 tables"],
    ["suppression en cascade perdue", "alter table public.sorties drop constraint sorties_user_id_fkey", "Contraintes des 8 tables"],
    ["vérification retirée", "alter table public.refuge_habilitations drop constraint refuge_habilitations_role_check", "Contraintes des 8 tables"],
    ["colonne retirée", "alter table public.partages drop column mapshare_url", "Colonnes des 8 tables"],
    ["valeur par défaut retirée", "alter table public.sorties alter column user_id drop default", "Colonnes des 8 tables"],
    ["journal protégé contre le seul effacement", "create or replace trigger refuge_journal_lignes_figees before delete on public.refuge_journal for each row execute function public.refuge_journal_fige()", "Déclencheur refuge_journal_lignes_figees"],
    ["limite des sorties après effacement", "create or replace trigger sorties_limite_avant_insertion after delete on public.sorties for each row execute function public.sorties_verifier_limite()", "Déclencheur sorties_limite_avant_insertion"],
    ["déclencheur sous condition", "create or replace trigger sorties_limite_avant_insertion before insert on public.sorties for each row when (false) execute function public.sorties_verifier_limite()", "Déclencheur sorties_limite_avant_insertion"],
    ["déclencheur limité à une colonne", "create or replace trigger sorties_mise_a_jour_avant_modification before update of title on public.sorties for each row execute function public.sorties_poser_mise_a_jour()", "Déclencheur sorties_mise_a_jour_avant_modification"],
    ["politique de lecture ouverte à tous les comptes", "drop policy sorties_select_own on public.sorties; create policy sorties_select_own on public.sorties for all to authenticated using (true) with check (true)", "Table sorties : politiques"],
    ["règle de lecture élargie", "alter policy sorties_select_own on public.sorties using (true)", "Table sorties : politiques"],
    ["règle d'écriture élargie", "alter policy sorties_insert_own on public.sorties with check (true)", "Table sorties : politiques"],
    ["politique devenue restrictive", "drop policy partages_fonctions on public.partages; create policy partages_fonctions on public.partages as restrictive for all to postgres using (true) with check (true)", "Table partages : politiques"],
    ["création permise à anon", "grant create on schema public to anon", "Schéma public : création par anon"],
    ["création permise aux comptes", "grant create on schema public to authenticated", "Schéma public : création par authenticated"],
  ])("dit À CORRIGER : %s", async (_defaut, sql, controle) => {
    await db.exec(sql);
    const lignes = await aCorriger();
    expect(lignes.some((ligne) => ligne.controle.startsWith(controle))).toBe(true);
    expect(lignes.at(-1)?.controle).toBe("Bilan");
  });

  it("met les lignes à corriger en premier", async () => {
    await db.exec("grant select on public.refuge_journal to anon");
    expect((await controler(db))[0]).toMatchObject({ resultat: "À CORRIGER", attendu: "aucun", trouve: "SELECT" });
  });

  it("signale une fonction inconnue des migrations sans la compter en échec", async () => {
    await db.exec("create function public.essai_inconnu() returns integer language sql as 'select 1'");
    const lignes = await controler(db);
    expect(lignes[0]).toMatchObject({ resultat: "À REGARDER", trouve: "essai_inconnu()" });
    expect(lignes.at(-1)).toMatchObject({ resultat: "À REGARDER", trouve: "0 à corriger, 1 à regarder" });
  });

  it("signale une table hors migrations fermée aux visiteurs sans la compter en échec", async () => {
    await db.exec("create table public.notes (a int); revoke all on public.notes from anon, authenticated");
    const lignes = await controler(db);
    expect(lignes[0]).toMatchObject({ controle: "Tables et vues hors migrations", resultat: "À REGARDER", trouve: "notes" });
    expect(lignes.at(-1)).toMatchObject({ trouve: "0 à corriger, 1 à regarder" });
  });

  it("lit les mêmes définitions quel que soit le chemin de recherche de l'éditeur", async () => {
    await db.exec("set local search_path = pg_catalog");
    expect((await controler(db)).filter((ligne) => ligne.resultat !== "OK")).toEqual([]);
  });

  it("indique la marque du projet de test sans la traiter en défaut", async () => {
    const marque = async () => (await controler(db)).find((ligne) => ligne.controle === "Marque du projet de test");
    expect(await marque()).toMatchObject({ trouve: "absente", resultat: "OK" });
    await db.exec("create function public.alpisafe_projet_de_test() returns text language sql as $$ select 'projet de test AlpiSafe' $$");
    expect(await marque()).toMatchObject({ trouve: "présente", resultat: "OK" });
    expect(await aCorriger()).toEqual([]);
  });
});
