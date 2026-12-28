/**
 * Un PostgreSQL réel (PGlite) avec ce qu'il faut de Supabase pour essayer les migrations : schéma `auth`
 * réduit, rôles `anon` et `authenticated`, et les droits par défaut que Supabase leur donne sur tout nouvel
 * objet. Ce n'est pas un projet Supabase : ni PostgREST, ni jetons signés.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

/** `null` : visiteur sans compte (rôle `anon`). Sinon l'identifiant d'un compte connecté. */
export type Caller = string | null;

export async function createDatabase(...migrations: string[]) {
  const db = await PGlite.create();
  await db.exec(SUPABASE);
  // Deux fois : les migrations doivent pouvoir être rejouées.
  for (const migration of [...migrations, ...migrations]) await db.exec(readFileSync(migration, "utf8"));

  /** Requête du propriétaire de la base (hors des droits des visiteurs). */
  const admin = async <T = Record<string, unknown>>(query: string, params: unknown[] = []) => (await db.query<T>(query, params)).rows;

  /** Requête d'un visiteur. Un refus n'abîme pas la transaction du test. */
  async function as<T = Record<string, unknown>>(caller: Caller, query: string, params: unknown[] = []): Promise<T[]> {
    await db.exec("savepoint appel");
    try {
      await db.query("select set_config('request.jwt.claims', $1, true)", [caller ? JSON.stringify({ sub: caller }) : ""]);
      await db.exec(`set local role ${caller ? "authenticated" : "anon"}`);
      const { rows } = await db.query<T>(query, params);
      await db.exec("reset role; release savepoint appel");
      return rows;
    } catch (error) {
      await db.exec("rollback to savepoint appel; release savepoint appel");
      throw error;
    }
  }

  return { db, admin, as };
}
