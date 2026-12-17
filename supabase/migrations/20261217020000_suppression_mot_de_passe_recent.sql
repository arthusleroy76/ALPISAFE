-- Suppression de compte en libre-service : redemande le mot de passe, vérifié par la base elle-même.
-- (conception : docs/superpowers/specs/2026-12-17-suppression-compte-design.md).
--
-- Pourquoi : la version précédente (`20261217010000_supprimer_mon_compte.sql`) se fiait à la seule
-- présence d'une session. Un jeton d'accès volé (XSS, poste partagé, appareil oublié connecté) suffisait
-- alors à vider le compte sans jamais connaître le mot de passe. Cette version ajoute un contrôle lu dans
-- le jeton lui-même, que l'appelant ne peut pas truquer : la session doit porter une authentification par
-- mot de passe de moins de 5 minutes. Forme du claim `amr` vérifiée dans les types de `@supabase/auth-js`
-- (`node_modules/@supabase/auth-js/dist/module/lib/types.d.ts`) : un tableau d'objets `{method, timestamp}`
-- (`AMREntry`), `timestamp` en secondes depuis le 1er janvier 1970 UTC.
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
-- Rejouable : `create or replace function` suffit, pas de `drop` nécessaire avant. Remplace la fonction
-- posée par `20261217010000_supprimer_mon_compte.sql`, qui ne change pas et reste déjà appliquée en base.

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

  if not exists (
    select 1
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) as entree
    where entree ->> 'method' = 'password'
      and (entree ->> 'timestamp')::numeric >= extract(epoch from now()) - 300
  ) then
    raise exception using errcode = '42501', message = 'mot_de_passe_requis';
  end if;

  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
