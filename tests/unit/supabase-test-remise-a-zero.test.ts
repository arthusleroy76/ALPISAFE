import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { controler, createMigratedDatabase } from "./supabase-test-base-pglite";

const TABLES = ["sorties", "partages", "positions_partagees", "refuge_administrateurs", "refuge_habilitations", "refuge_declarations", "refuge_journal", "refuge_demandes"];
const MARQUER = "supabase/essais/marquer-projet-de-test.sql";
const sql = (file: string) => readFileSync(file, "utf8");

let db: PGlite;
const remettreAZero = () => db.exec(sql("supabase/essais/remise-a-zero.sql"));
const compter = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;
const compterTout = () => Promise.all(TABLES.map((table) => compter(`public.${table}`)));

beforeAll(async () => {
  db = await createMigratedDatabase();
  // Compte, refuge et position fictifs.
  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-4000-8000-000000000001', 'personne@exemple.test', now());
    insert into public.sorties (user_id, id, saved_at, data) values ('00000000-0000-4000-8000-000000000001', 'sortie-fictive', now(), '{}');
    insert into public.partages (id, user_id, jeton_empreinte, expire_le)
      values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', repeat('a', 64), now() + interval '1 hour');
    insert into public.positions_partagees (partage_id, lat, lon, mesure_le) values ('00000000-0000-4000-8000-000000000002', 45, 6, now());
    insert into public.refuge_administrateurs (user_id) values ('00000000-0000-4000-8000-000000000001');
    insert into public.refuge_habilitations (user_id, role, structure, publication_directe)
      values ('00000000-0000-4000-8000-000000000001', 'gardien', 'r000000000001', true);
    insert into public.refuge_declarations (structure, champ, valeur, debut, validite_jours, role, etat)
      values ('r000000000001', 'eau', 'oui', current_date, 14, 'gardien', 'publiee');
    insert into public.refuge_journal (action, structure) values ('essai', 'r000000000001');
    insert into public.refuge_demandes (user_id, structure, role) values ('00000000-0000-4000-8000-000000000001', 'r000000000001', 'gardien');
  `);
}, 60_000);

describe("remise-a-zero.sql", () => {
  it("refuse sans la marque et ne touche à rien", async () => {
    await expect(remettreAZero()).rejects.toThrow("Remise à zéro refusée");
    expect(await compterTout()).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it("refuse une marque qui ne porte pas le texte attendu", async () => {
    await db.exec("create function public.alpisafe_projet_de_test() returns text language sql as $$ select 'autre' $$");
    await expect(remettreAZero()).rejects.toThrow("Remise à zéro refusée");
    expect(await compterTout()).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it("la marque se rejoue et se lit sans compte comme avec", async () => {
    await db.exec(sql(MARQUER));
    await db.exec(sql(MARQUER));
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      const { rows } = await db.query("select public.alpisafe_projet_de_test() as marque");
      await db.exec("reset role");
      expect(rows).toEqual([{ marque: "projet de test AlpiSafe" }]);
    }
  });

  it("avec la marque, vide les huit tables, garde les comptes et laisse le contrôle entièrement OK", async () => {
    await remettreAZero();
    expect(await compterTout()).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(await compter("auth.users")).toBe(1);
    expect((await controler(db)).filter((ligne) => ligne.resultat !== "OK")).toEqual([]);
    await expect(db.exec("truncate public.refuge_journal")).rejects.toThrow("journal_en_ajout_seul");
  });

  it("est un seul bloc, impossible à lancer à moitié", async () => {
    await expect(db.query(sql("supabase/essais/remise-a-zero.sql"))).resolves.toBeDefined();
    expect(sql("supabase/essais/remise-a-zero.sql").match(/^do \$\$/gm)).toHaveLength(1);
  });
});
