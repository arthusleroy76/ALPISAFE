-- Sorties gardées dans le compte (conception : docs/superpowers/specs/2026-12-17-sorties-compte-design.md).
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
--
-- Rien d'autre n'est requis côté client : seules l'URL du projet et la clé publique (anon) sont utilisées,
-- jamais la clé service_role. La sécurité tient entièrement à la sécurité ligne par ligne (RLS) ci-dessous.
-- Rejouable : chaque politique et chaque déclencheur sont supprimés avant d'être recréés.

create table if not exists public.sorties (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  title text not null default '' check (char_length(title) <= 120),
  saved_at timestamptz not null,
  data jsonb not null check (octet_length(data::text) <= 2097152),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.sorties enable row level security;
alter table public.sorties force row level security;

drop policy if exists "sorties_select_own" on public.sorties;
create policy "sorties_select_own" on public.sorties
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "sorties_insert_own" on public.sorties;
create policy "sorties_insert_own" on public.sorties
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "sorties_update_own" on public.sorties;
create policy "sorties_update_own" on public.sorties
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "sorties_delete_own" on public.sorties;
create policy "sorties_delete_own" on public.sorties
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Aucun droit par défaut (y compris pour le rôle authentifié) : seul le grant qui suit lui rend la main.
revoke all on public.sorties from public, anon, authenticated;
grant select, insert, update, delete on public.sorties to authenticated;

-- Au-delà de 50 sorties pour le même compte, l'insertion est refusée (code et message identifiables côté client).
-- Un upsert passe aussi par ce déclencheur avant la détection du conflit : remplacer une sortie existante reste permis.
-- Le verrou pose une file d'attente par compte : deux insertions lancées en même temps ne peuvent plus compter
-- 49 chacune et passer toutes les deux au-delà de la limite.
create or replace function public.sorties_verifier_limite()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));
  if not exists (select 1 from public.sorties as s where s.user_id = new.user_id and s.id = new.id)
     and (select count(*) from public.sorties as s where s.user_id = new.user_id) >= 50 then
    raise exception using errcode = 'P0001', message = 'sorties_limite';
  end if;
  return new;
end;
$$;

revoke execute on function public.sorties_verifier_limite() from public, anon, authenticated;

drop trigger if exists sorties_limite_avant_insertion on public.sorties;
create trigger sorties_limite_avant_insertion
  before insert on public.sorties
  for each row
  execute function public.sorties_verifier_limite();

create or replace function public.sorties_poser_mise_a_jour()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke execute on function public.sorties_poser_mise_a_jour() from public, anon, authenticated;

drop trigger if exists sorties_mise_a_jour_avant_modification on public.sorties;
create trigger sorties_mise_a_jour_avant_modification
  before update on public.sorties
  for each row
  execute function public.sorties_poser_mise_a_jour();
