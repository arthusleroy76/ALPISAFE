import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261217010000_supprimer_mon_compte.sql", "utf8");
const clean = sql.replace(/--.*$/gm, "");

describe("migration SQL de public.supprimer_mon_compte", () => {
  it("s'exécute avec les droits du créateur, jamais ceux de l'appelant", () => {
    expect(clean).toContain("security definer");
  });

  it("ne laisse aucun schéma s'imposer par surprise dans les appels internes", () => {
    expect(clean).toContain("set search_path = ''");
  });

  it("refuse toute suppression sans session reconnue", () => {
    expect(clean).toMatch(/if auth\.uid\(\) is null then/);
  });

  it("ne supprime que la ligne de la personne connectée", () => {
    expect(clean).toMatch(/delete from auth\.users where id = auth\.uid\(\)/);
  });

  it("ne contient aucun autre delete", () => {
    expect(clean.match(/delete from/gi)).toHaveLength(1);
  });

  it("retire tout droit d'exécution au public et aux anonymes", () => {
    expect(clean).toContain("revoke all on function public.supprimer_mon_compte() from public, anon");
  });

  it("ne rend le droit d'exécution qu'au rôle authentifié", () => {
    expect(clean).toContain("grant execute on function public.supprimer_mon_compte() to authenticated");
  });
});
