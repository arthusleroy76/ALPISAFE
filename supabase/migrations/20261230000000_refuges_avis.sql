-- Avis partagés de Refuges & Abris (docs/superpowers/specs/2026-12-30-peaufinage-design.md, chapitre 5).
-- NON APPLIQUÉE. Mêmes conditions préalables que le réseau gardiens (20261227000000_refuges_gardiens.sql), qui doit
-- être appliqué avant : ce fichier réutilise son contrôle de texte, son administrateur et son journal.
-- Rejouable.
--
-- Principes :
--   * Aucun droit direct sur les tables : tout passe par des fonctions `security definer`.
--   * La lecture publique ne rend ni compte, ni nom, ni adresse.
--   * Un avis dit ce qui a été vu à sa date de visite. Rien ne le reporte dans les états d'un refuge.
--   * Supprimer le compte supprime ses avis et ses signalements (cascade).

create table if not exists public.refuge_avis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  structure text not null check (structure ~ '^r[0-9a-f]{12}$'),
  note integer not null check (note between 1 and 5),
  visite date not null check (visite >= date '1900-01-01'),
  etat_constate text check (etat_constate in ('ouvert', 'ferme', 'partiel')),
  acces text not null default '' check (char_length(acces) <= 200),
  retour text not null default '' check (char_length(retour) <= 500),
  ecrit_le timestamptz not null default clock_timestamp(),
  retire_le timestamptz,
  retire_par uuid references auth.users (id) on delete set null,
  unique (user_id, structure, visite)
);

create index if not exists refuge_avis_structure_idx on public.refuge_avis (structure, visite desc) where retire_le is null;

create table if not exists public.refuge_avis_signalements (
  avis_id uuid not null references public.refuge_avis (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  le timestamptz not null default clock_timestamp(),
  primary key (avis_id, user_id)
);

alter table public.refuge_avis enable row level security;
alter table public.refuge_avis force row level security;
alter table public.refuge_avis_signalements enable row level security;
alter table public.refuge_avis_signalements force row level security;

drop policy if exists "refuge_avis_fonctions" on public.refuge_avis;
create policy "refuge_avis_fonctions" on public.refuge_avis for all to postgres using (true) with check (true);
drop policy if exists "refuge_avis_signalements_fonctions" on public.refuge_avis_signalements;
create policy "refuge_avis_signalements_fonctions" on public.refuge_avis_signalements for all to postgres using (true) with check (true);

revoke all on public.refuge_avis from public, anon, authenticated;
revoke all on public.refuge_avis_signalements from public, anon, authenticated;

-- Lecture sans compte : le nombre et la moyenne de tous les avis du lieu (anciens identifiants compris), et les
-- 50 visites les plus récentes.
create or replace function public.refuge_avis_publics(p_structures text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(cardinality(p_structures), 0) > 5 then
    raise exception using errcode = '22023', message = 'structure_invalide';
  end if;
  return (
    select jsonb_build_object(
      'total', count(*),
      'moyenne', round(avg(a.note), 2),
      'avis', coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', c.id, 'note', c.note, 'visite', c.visite, 'etat_constate', c.etat_constate, 'acces', c.acces,
            'retour', c.retour, 'de_moi', coalesce(c.user_id = auth.uid(), false)) order by c.visite desc, c.ecrit_le desc, c.id)
        from (
          select * from public.refuge_avis as x
          where x.structure = any (p_structures) and x.retire_le is null
          order by x.visite desc, x.ecrit_le desc
          limit 50
        ) as c), '[]'::jsonb))
    from public.refuge_avis as a
    where a.structure = any (p_structures) and a.retire_le is null
  );
end;
$$;

-- Publier, ou remplacer son avis du même refuge à la même date. Un avis retiré par l'administration ne revient pas.
create or replace function public.refuge_avis_publier(
  p_structure text, p_note integer, p_visite date, p_etat text default null, p_acces text default '', p_retour text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  v_acces text := regexp_replace(coalesce(p_acces, ''), '^\s+|\s+$', '', 'g');
  v_retour text := regexp_replace(coalesce(p_retour, ''), '^\s+|\s+$', '', 'g');
  v_id uuid;
begin
  if p_structure is null or p_structure !~ '^r[0-9a-f]{12}$' then
    raise exception using errcode = '22023', message = 'structure_invalide';
  end if;
  if p_note is null or p_note not between 1 and 5
     or p_etat not in ('ouvert', 'ferme', 'partiel')
     or char_length(v_acces) > 200 or char_length(v_retour) > 500
     -- La règle des textes des gardiens : ni adresse e-mail, ni lien, ni numéro de téléphone.
     or (v_acces <> '' and not public.refuge_valeur_valide('information', v_acces))
     or (v_retour <> '' and not public.refuge_valeur_valide('information', v_retour)) then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;
  if p_visite is null or p_visite < date '1900-01-01' or p_visite > public.refuge_aujourdhui() then
    raise exception using errcode = '22023', message = 'periode_invalide';
  end if;
  perform public.refuge_verrou_compte();
  if (select count(*) from public.refuge_avis as x
        where x.user_id = v_user and x.ecrit_le > clock_timestamp() - interval '1 hour') >= 20 then
    raise exception using errcode = 'P0001', message = 'refuge_frequence';
  end if;
  if exists (select 1 from public.refuge_avis as x
        where x.user_id = v_user and x.structure = p_structure and x.visite = p_visite and x.retire_le is not null) then
    raise exception using errcode = 'P0001', message = 'avis_retire';
  end if;
  insert into public.refuge_avis (user_id, structure, note, visite, etat_constate, acces, retour)
  values (v_user, p_structure, p_note, p_visite, p_etat, v_acces, v_retour)
  on conflict (user_id, structure, visite) do update
    set note = excluded.note, etat_constate = excluded.etat_constate, acces = excluded.acces,
        retour = excluded.retour, ecrit_le = clock_timestamp()
  returning id into v_id;
  -- Un texte changé n'est plus celui qui a été signalé.
  delete from public.refuge_avis_signalements where avis_id = v_id;
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.refuge_avis_supprimer(p_avis uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  a public.refuge_avis;
begin
  select * into a from public.refuge_avis as x where x.id = p_avis for update;
  if a.id is null or a.user_id <> v_user then
    raise exception using errcode = '42501', message = 'refuge_reserve';
  end if;
  if a.retire_le is not null then
    raise exception using errcode = 'P0001', message = 'avis_retire';
  end if;
  delete from public.refuge_avis where id = a.id;
end;
$$;

-- Un signalement par compte et par avis, 20 par heure.
create or replace function public.refuge_avis_signaler(p_avis uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
begin
  perform public.refuge_verrou_compte();
  if (select count(*) from public.refuge_avis_signalements as s
        where s.user_id = v_user and s.le > clock_timestamp() - interval '1 hour') >= 20 then
    raise exception using errcode = 'P0001', message = 'refuge_frequence';
  end if;
  insert into public.refuge_avis_signalements (avis_id, user_id)
  select a.id, v_user from public.refuge_avis as a where a.id = p_avis and a.retire_le is null
  on conflict do nothing;
end;
$$;

create or replace function public.refuge_avis_admin_signales()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refuge_exiger_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'structure', c.structure, 'note', c.note, 'visite', c.visite, 'etat_constate', c.etat_constate,
        'acces', c.acces, 'retour', c.retour, 'signalements', c.signalements) order by c.signalements desc, c.visite desc, c.id), '[]'::jsonb)
    from (
      select a.id, a.structure, a.note, a.visite, a.etat_constate, a.acces, a.retour, count(*) as signalements
      from public.refuge_avis as a join public.refuge_avis_signalements as s on s.avis_id = a.id
      where a.retire_le is null
      group by a.id
      order by count(*) desc
      limit 200
    ) as c
  );
end;
$$;

-- `p_retirer` à vrai : l'avis n'est plus publié (journalisé, sans adresse). À faux : les signalements sont écartés.
create or replace function public.refuge_avis_admin_decider(p_avis uuid, p_retirer boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.refuge_exiger_admin();
  a public.refuge_avis;
begin
  if p_retirer is null then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;
  if p_retirer then
    update public.refuge_avis set retire_le = clock_timestamp(), retire_par = v_admin
      where id = p_avis and retire_le is null
      returning * into a;
    if a.id is not null then
      perform public.refuge_noter('avis_retire', a.structure, null, null, a.user_id, jsonb_build_object('avis', a.id));
    end if;
  end if;
  delete from public.refuge_avis_signalements where avis_id = p_avis;
end;
$$;

revoke execute on function public.refuge_avis_publics(text[]) from public, anon, authenticated;
revoke execute on function public.refuge_avis_publier(text, integer, date, text, text, text) from public, anon, authenticated;
revoke execute on function public.refuge_avis_supprimer(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_avis_signaler(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_avis_admin_signales() from public, anon, authenticated;
revoke execute on function public.refuge_avis_admin_decider(uuid, boolean) from public, anon, authenticated;

grant execute on function public.refuge_avis_publics(text[]) to anon, authenticated;
grant execute on function public.refuge_avis_publier(text, integer, date, text, text, text) to authenticated;
grant execute on function public.refuge_avis_supprimer(uuid) to authenticated;
grant execute on function public.refuge_avis_signaler(uuid) to authenticated;
grant execute on function public.refuge_avis_admin_signales() to authenticated;
grant execute on function public.refuge_avis_admin_decider(uuid, boolean) to authenticated;
