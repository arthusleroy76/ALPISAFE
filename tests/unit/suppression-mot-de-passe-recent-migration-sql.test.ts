import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261217020000_suppression_mot_de_passe_recent.sql", "utf8");
const clean = sql.replace(/--.*$/gm, "");

describe("migration SQL de la redemande du mot de passe récent", () => {
  it("s'exécute avec les droits du créateur, jamais ceux de l'appelant", () => {
    expect(clean).toContain("security definer");
  });

  it("ne laisse aucun schéma s'imposer par surprise dans les appels internes", () => {
    expect(clean).toContain("set search_path = ''");
  });

  it("refuse toute suppression sans session reconnue", () => {
    expect(clean).toMatch(/if auth\.uid\(\) is null then/);
  });

  it("lit l'authentification récente dans le claim amr de la session", () => {
    expect(clean).toMatch(/auth\.jwt\(\)\s*->\s*'amr'/);
  });

  it("exige une entrée par mot de passe, pas n'importe quelle méthode", () => {
    expect(clean).toContain("entree ->> 'method' = 'password'");
  });

  it("exige que l'authentification date de moins de 5 minutes (300 secondes)", () => {
    expect(clean).toContain("- 300");
  });

  it("refuse avec le message mot_de_passe_requis quand l'authentification est trop vieille ou absente", () => {
    expect(clean).toContain("message = 'mot_de_passe_requis'");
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
