import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261218000000_partage_en_direct.sql", "utf8");
/** Les commentaires ne doivent jamais faire passer une assertion : on les retire avant de chercher quoi que ce soit. */
const clean = sql.replace(/--.*$/gm, "");

const fnBlock = (name: string) => clean.match(new RegExp(`create or replace function public\\.${name}\\([\\s\\S]*?\\n\\$\\$;`))?.[0] ?? "";
const FUNCTIONS = ["creer_partage", "envoyer_positions", "changer_etat_partage", "voir_partage", "purger_partages_expires"];

describe("migration SQL du partage en direct", () => {
  it("active et force la sécurité ligne par ligne sur les deux tables", () => {
    for (const table of ["partages", "positions_partagees"]) {
      expect(clean).toContain(`alter table public.${table} enable row level security`);
      expect(clean).toContain(`alter table public.${table} force row level security`);
    }
  });

  it("n'accorde aucun droit à anon, ni à public, sur les tables", () => {
    expect(clean).toContain("revoke all on public.partages from public, anon, authenticated");
    expect(clean).toContain("revoke all on public.positions_partagees from public, anon, authenticated");
    expect(clean).not.toMatch(/grant [^;]*on public\.(partages|positions_partagees) to [^;]*anon/);
  });

  it("limite le propriétaire à ses propres partages, en lecture seulement, sans droit direct sur les positions", () => {
    expect(clean).toContain("grant select, delete on public.partages to authenticated");
    expect(clean).not.toMatch(/grant [^;]*(insert|update)[^;]* on public\.partages/);
    expect(clean).not.toMatch(/grant [^;]* on public\.positions_partagees/);
    expect(clean.match(/create policy "partages_proprietaire_[a-z_]+" on public\.partages[\s\S]*?;/g)?.every((p) => /\(select auth\.uid\(\)\) = user_id/.test(p))).toBe(true);
  });

  it("ne stocke que l'empreinte du jeton, unique, et supprime les partages avec le compte", () => {
    expect(clean).toMatch(/jeton_empreinte text not null unique check \(jeton_empreinte ~ '\^\[0-9a-f\]\{64\}\$'\)/);
    expect(clean).not.toMatch(/\bjeton text\b/);
    expect(clean).toContain("references auth.users (id) on delete cascade");
    expect(clean).toContain("references public.partages (id) on delete cascade");
  });

  it("borne la durée à 3 jours et les états", () => {
    expect(clean).toContain("expire_le <= cree_le + interval '3 days'");
    expect(clean).toContain("check (etat in ('actif', 'pause', 'termine', 'revoque'))");
  });

  it("n'accepte que les liens https vers les domaines Garmin officiels", () => {
    expect(clean).toMatch(/livetrack_url[^;]*https:\/\/livetrack\\\.garmin\\\.com/);
    expect(clean).toMatch(/mapshare_url[^;]*https:\/\/share\\\.garmin\\\.com/);
  });

  it("borne les coordonnées et rend une mesure unique par partage", () => {
    expect(clean).toContain("lat between -90 and 90");
    expect(clean).toContain("lon between -180 and 180");
    expect(clean).toContain("unique (partage_id, mesure_le)");
  });

  it.each(FUNCTIONS)("%s : security definer, search_path vide, droits d'exécution ciblés", (name) => {
    const block = fnBlock(name);
    expect(block).not.toBe("");
    expect(block).toContain("security definer");
    expect(block).toContain("set search_path = ''");
    expect(clean).toMatch(new RegExp(`revoke execute on function public\\.${name}\\([^)]*\\) from public, anon, authenticated`));
  });

  it("réserve les fonctions du propriétaire aux comptes connectés, et la lecture publique à tous", () => {
    for (const name of ["creer_partage", "envoyer_positions", "changer_etat_partage"]) {
      expect(clean).toMatch(new RegExp(`grant execute on function public\\.${name}\\([^)]*\\) to authenticated;`));
      expect(fnBlock(name)).toContain("auth.uid()");
    }
    expect(clean).toMatch(/grant execute on function public\.voir_partage\(text\) to anon, authenticated;/);
  });

  it("voir_partage : calcule l'empreinte avec sha256 natif, ne renvoie jamais l'identifiant du compte", () => {
    const block = fnBlock("voir_partage");
    expect(block).toContain("sha256(convert_to(");
    expect(block).not.toMatch(/user_id/);
    expect(block).toMatch(/limit 5000/);
  });

  it("efface les positions à l'arrêt, à la révocation et après expiration", () => {
    expect(fnBlock("changer_etat_partage")).toContain("delete from public.positions_partagees");
    expect(fnBlock("purger_partages_expires")).toContain("delete from public.positions_partagees");
    expect(fnBlock("voir_partage")).toContain("delete from public.positions_partagees");
  });

  it("envoyer_positions : lot borné, partage actif et non expiré, limite de points, sans doublon", () => {
    const block = fnBlock("envoyer_positions");
    expect(block).toContain("etat = 'actif'");
    expect(block).toContain("expire_le > now()");
    expect(block).toContain("20000");
    expect(block).toContain("on conflict (partage_id, mesure_le) do nothing");
    expect(block).toMatch(/> 200/);
  });

  it("purge chaque heure avec pg_cron, après avoir désinscrit l'ancien job", () => {
    expect(clean).toContain("create extension if not exists pg_cron");
    expect(clean).toMatch(/cron\.unschedule\(jobid\)[\s\S]*?from cron\.job where jobname = 'purger-partages-expires'/);
    expect(clean).toMatch(/cron\.schedule\(\s*'purger-partages-expires',\s*'0 \* \* \* \*',\s*\$cron\$select public\.purger_partages_expires\(\)\$cron\$/);
    expect(clean.indexOf("cron.unschedule")).toBeLessThan(clean.indexOf("cron.schedule("));
  });

  it("purger_partages_expires : positions dès l'expiration, lignes un jour après, réservée au job", () => {
    const block = fnBlock("purger_partages_expires");
    expect(block).toContain("security definer");
    expect(block).toContain("set search_path = ''");
    expect(block).toContain("expire_le < now()");
    expect(block).toContain("expire_le < now() - interval '1 day'");
    expect(clean).toMatch(/revoke execute on function public\.purger_partages_expires\(\) from public, anon, authenticated/);
    expect(clean).not.toMatch(/grant execute on function public\.purger_partages_expires/);
    expect(fnBlock("creer_partage")).toContain("public.purger_partages_expires()");
  });

  it("creer_partage : au plus 10 créations par compte et par heure, en plus des 5 ouverts", () => {
    const block = fnBlock("creer_partage");
    expect(block).toContain("cree_le > now() - interval '1 hour'");
    expect(block).toContain(">= 10");
    expect(block).toContain("partages_frequence");
  });

  it("envoyer_positions : renvoie le nombre de points insérés et de points hors fenêtre", () => {
    const block = fnBlock("envoyer_positions");
    expect(block).toContain("returns jsonb");
    expect(block).toContain("'inseres'");
    expect(block).toContain("'hors_fenetre'");
  });

  it("peut être rejoué sans erreur", () => {
    expect(clean).toContain("create table if not exists public.partages");
    expect(clean).toContain("create table if not exists public.positions_partagees");
    expect(clean.match(/drop policy if exists/g)?.length).toBe(clean.match(/create policy/g)?.length);
  });
});
