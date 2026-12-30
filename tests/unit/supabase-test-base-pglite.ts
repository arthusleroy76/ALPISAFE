/**
 * Un PostgreSQL réel (PGlite) qui imite une base Supabase neuve, pour essayer toutes les migrations dans l'ordre
 * et les scripts SQL de `supabase/essais/`. Ce n'est pas un projet Supabase : ni PostgREST, ni jetons signés,
 * et le propriétaire de la base est ici un superutilisateur.
 *
 * Deux contournements, parce que PGlite n'a pas l'extension pg_cron :
 *   * la seule ligne `create extension if not exists pg_cron;` est retirée du SQL avant de l'exécuter ;
 *   * un faux schéma `cron` (table `job`, fonctions `schedule` et `unschedule`) reçoit la tâche. Rien ne la lance.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

const BASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;

  create schema cron;
  create table cron.job (jobid bigint generated always as identity primary key, jobname text unique, schedule text, command text, active boolean not null default true);
  create function cron.schedule(nom text, horaire text, commande text) returns bigint language sql as
    $$ insert into cron.job (jobname, schedule, command) values (nom, horaire, commande) returning jobid $$;
  create function cron.unschedule(numero bigint) returns boolean language sql as
    $$ with retire as (delete from cron.job where jobid = numero returning 1) select exists (select 1 from retire) $$;
`;

// Droits que Supabase donnait par défaut à tout nouvel objet ; un projet récent peut ne plus les donner.
const DROITS_PAR_DEFAUT = `
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

/**
 * Écrite mais appliquée nulle part : le contrôle et la remise à zéro du projet de test ne la couvrent pas encore.
 * Ses essais sont dans `refuges-avis-base.test.ts`. À retirer d'ici le jour où elle est appliquée.
 */
const NON_APPLIQUEES = ["20261230000000_refuges_avis.sql"];

export const MIGRATIONS = readdirSync("supabase/migrations")
  .filter((name) => name.endsWith(".sql") && !NON_APPLIQUEES.includes(name))
  .sort()
  .map((name) => `supabase/migrations/${name}`);

export async function createEmptyDatabase({ droitsParDefaut = true } = {}) {
  const db = await PGlite.create();
  await db.exec(droitsParDefaut ? BASE + DROITS_PAR_DEFAUT : BASE);
  return db;
}

export async function applyMigration(db: PGlite, file: string) {
  await db.exec(readFileSync(file, "utf8").replace("create extension if not exists pg_cron;", ""));
}

export async function createMigratedDatabase(options?: { droitsParDefaut?: boolean }) {
  const db = await createEmptyDatabase(options);
  for (const file of MIGRATIONS) await applyMigration(db, file);
  return db;
}

export type Controle = { controle: string; attendu: string; trouve: string; resultat: "OK" | "À CORRIGER" | "À REGARDER" };

/** `query` n'accepte qu'une instruction : le fichier de contrôle doit donc rester une seule requête. */
export async function controler(db: PGlite) {
  return (await db.query<Controle>(readFileSync("supabase/essais/controle-apres-migration.sql", "utf8"))).rows;
}
