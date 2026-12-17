import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261217000000_sorties.sql", "utf8");
/** Les commentaires ne doivent jamais faire passer une assertion : on les retire avant de chercher quoi que ce soit. */
const clean = sql.replace(/--.*$/gm, "");

const policyBlock = (name: string) => clean.match(new RegExp(`create policy "${name}"[\\s\\S]*?;`))?.[0] ?? "";
const USING_OWN = /using \(\(select auth\.uid\(\)\) = user_id\)/;
const WITH_CHECK_OWN = /with check \(\(select auth\.uid\(\)\) = user_id\)/;

describe("migration SQL de public.sorties", () => {
  it("active et force la sécurité ligne par ligne (RLS)", () => {
    expect(clean).toContain("enable row level security");
    expect(clean).toContain("force row level security");
  });

  it("select : limité à ses propres lignes", () => {
    expect(policyBlock("sorties_select_own")).toMatch(USING_OWN);
  });

  it("insert : ne peut écrire que pour soi", () => {
    expect(policyBlock("sorties_insert_own")).toMatch(WITH_CHECK_OWN);
  });

  it("update : limité à ses propres lignes, et ne peut pas les faire changer de propriétaire", () => {
    const block = policyBlock("sorties_update_own");
    expect(block).toMatch(USING_OWN);
    expect(block).toMatch(WITH_CHECK_OWN);
  });

  it("delete : limité à ses propres lignes", () => {
    expect(policyBlock("sorties_delete_own")).toMatch(USING_OWN);
  });

  it("supprime le compte quand son utilisateur est supprimé", () => {
    expect(clean).toContain("on delete cascade");
  });

  it("retire tout droit par défaut, y compris au rôle authentifié, avant de le lui rendre explicitement", () => {
    expect(clean).toContain("revoke all on public.sorties from public, anon, authenticated");
    expect(clean).toContain("grant select, insert, update, delete on public.sorties to authenticated");
  });

  it("retire le droit d'appeler directement les fonctions des déclencheurs", () => {
    expect(clean).toContain("revoke execute on function public.sorties_verifier_limite() from public, anon, authenticated");
    expect(clean).toContain("revoke execute on function public.sorties_poser_mise_a_jour() from public, anon, authenticated");
  });

  it("verrouille par compte avant de compter, pour qu'une rafale d'insertions ne dépasse jamais la limite", () => {
    expect(clean).toContain("pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0))");
  });

  it("laisse remplacer une sortie existante même avec 50 sorties (upsert)", () => {
    expect(clean).toMatch(/if not exists \(select 1 from public\.sorties as s where s\.user_id = new\.user_id and s\.id = new\.id\)/);
  });

  it("borne la taille du contenu sur son texte, pas sur sa forme compressée", () => {
    expect(clean).toContain("octet_length(data::text) <= 2097152");
  });

  it("peut être rejoué sans erreur : chaque politique et chaque déclencheur sont supprimés avant d'être recréés", () => {
    expect(clean.match(/drop policy if exists/g)).toHaveLength(4);
    expect(clean.match(/drop trigger if exists/g)).toHaveLength(2);
  });
});
