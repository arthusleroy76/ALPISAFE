-- Suppression de compte en libre-service (conception : docs/superpowers/specs/2026-12-17-suppression-compte-design.md).
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
--
-- Pourquoi `security definer` : sans la clé service_role (jamais posée côté application), la personne
-- connectée n'a aucun autre moyen de supprimer sa propre ligne `auth.users` ; `security definer` prête
-- ce droit à la fonction, qui ne touche jamais qu'à la ligne de `auth.uid()`. Les sorties gardées dans
-- `public.sorties` partent avec, par la suppression en cascade posée dans `20261217000000_sorties.sql`.
-- Rejouable : `create or replace function` suffit, pas de `drop` nécessaire avant.

create or replace function public.supprimer_mon_compte()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'non_connecte';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
