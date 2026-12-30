-- Avis partagés de Refuges & Abris (docs/superpowers/specs/2026-12-30-peaufinage-design.md, chapitre 5).
-- NON APPLIQUÉE. Mêmes conditions préalables que le réseau gardiens (20261227000000_refuges_gardiens.sql), qui doit
-- être appliqué avant : ce fichier réutilise son contrôle de texte, son administrateur et son journal.
-- Rejouable.
--
-- Principes :
--   * Aucun droit direct sur les tables : tout passe par des fonctions `security definer`.
--   * La lecture publique ne rend ni compte, ni nom, ni adresse.
--   * Un avis dit ce qui a été vu à sa date de visite. Rien ne le reporte dans les états d'un refuge.
--   * Supprimer un avis le retire de toute lecture publique ; la ligne et ses signalements restent, et son texte est
--     vidé s'il n'a aucun signalement en cours. Sinon, supprimer puis republier effacerait un signalement.
--   * Les envois sont comptés à part : ni une suppression ni un remplacement ne rend un envoi.
--   * Supprimer le compte supprime ses avis, ses signalements et ses envois (cascade).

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
  -- Posé par l'auteur. La clé est celle de l'avis sur son appareil : elle suit une date corrigée.
  supprime_le timestamptz,
  cle text check (char_length(cle) between 1 and 80),
  unique (user_id, structure, visite),
  unique (user_id, cle)
);

create index if not exists refuge_avis_structure_idx on public.refuge_avis (structure, visite desc) where retire_le is null and supprime_le is null;

create table if not exists public.refuge_avis_signalements (
  avis_id uuid not null references public.refuge_avis (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  le timestamptz not null default clock_timestamp(),
  primary key (avis_id, user_id)
);

-- Ce que l'avis disait au moment du signalement : l'auteur peut republier, l'administration juge sur la copie.
alter table public.refuge_avis_signalements add column if not exists note integer;
alter table public.refuge_avis_signalements add column if not exists acces text;
alter table public.refuge_avis_signalements add column if not exists retour text;

create table if not exists public.refuge_avis_envois (
  user_id uuid not null references auth.users (id) on delete cascade,
  le timestamptz not null default clock_timestamp()
);

create index if not exists refuge_avis_envois_idx on public.refuge_avis_envois (user_id, le);

alter table public.refuge_avis enable row level security;
alter table public.refuge_avis force row level security;
alter table public.refuge_avis_signalements enable row level security;
alter table public.refuge_avis_signalements force row level security;
alter table public.refuge_avis_envois enable row level security;
alter table public.refuge_avis_envois force row level security;

drop policy if exists "refuge_avis_fonctions" on public.refuge_avis;
create policy "refuge_avis_fonctions" on public.refuge_avis for all to postgres using (true) with check (true);
drop policy if exists "refuge_avis_signalements_fonctions" on public.refuge_avis_signalements;
create policy "refuge_avis_signalements_fonctions" on public.refuge_avis_signalements for all to postgres using (true) with check (true);
drop policy if exists "refuge_avis_envois_fonctions" on public.refuge_avis_envois;
create policy "refuge_avis_envois_fonctions" on public.refuge_avis_envois for all to postgres using (true) with check (true);

revoke all on public.refuge_avis from public, anon, authenticated;
revoke all on public.refuge_avis_signalements from public, anon, authenticated;
revoke all on public.refuge_avis_envois from public, anon, authenticated;

-- Lecture sans compte. Total et moyenne : un seul avis par compte, sa visite la plus récente sur ce lieu (anciens
-- identifiants compris). Liste : les 50 visites les plus récentes, et toujours les avis du compte qui lit.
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
    with vus as (
      select * from public.refuge_avis as x
      where x.structure = any (p_structures) and x.retire_le is null and x.supprime_le is null
    ),
    derniers as (
      select distinct on (v.user_id) v.note from vus as v order by v.user_id, v.visite desc, v.ecrit_le desc
    ),
    listes as (
      (select * from vus order by visite desc, ecrit_le desc limit 50)
      union
      select * from vus where user_id = auth.uid()
    )
    select jsonb_build_object(
      'total', (select count(*) from derniers),
      'moyenne', (select round(avg(d.note), 2) from derniers as d),
      'avis', coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', c.id, 'note', c.note, 'visite', c.visite, 'etat_constate', c.etat_constate, 'acces', c.acces,
            'retour', c.retour, 'de_moi', coalesce(c.user_id = auth.uid(), false),
            'cle', case when c.user_id = auth.uid() then c.cle end) order by c.visite desc, c.ecrit_le desc, c.id)
        from listes as c), '[]'::jsonb))
  );
end;
$$;

-- Suppression douce d'un avis, pour les deux fonctions qui en ont besoin.
create or replace function public.refuge_avis_effacer(p_avis uuid)
returns void
language sql
set search_path = ''
as $$
  update public.refuge_avis as a
    set supprime_le = coalesce(a.supprime_le, clock_timestamp()),
        acces = case when exists (select 1 from public.refuge_avis_signalements as s where s.avis_id = a.id) then a.acces else '' end,
        retour = case when exists (select 1 from public.refuge_avis_signalements as s where s.avis_id = a.id) then a.retour else '' end
    where a.id = p_avis;
$$;

-- Publier, ou remplacer : l'avis de même clé (date corrigée comprise) ou de même date sur ce refuge. Tant qu'un avis
-- du compte est retiré sur ce refuge, rien n'y est publié, à aucune date. Les signalements restent : seule
-- l'administration les écarte.
create or replace function public.refuge_avis_publier(
  p_cle text, p_structure text, p_note integer, p_visite date, p_etat text default null, p_acces text default '', p_retour text default ''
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
  v_meme_cle public.refuge_avis;
  v_id uuid;
begin
  if p_structure is null or p_structure !~ '^r[0-9a-f]{12}$' then
    raise exception using errcode = '22023', message = 'structure_invalide';
  end if;
  if p_cle is null or char_length(p_cle) not between 1 and 80
     or p_note is null or p_note not between 1 and 5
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
  delete from public.refuge_avis_envois where user_id = v_user and le <= clock_timestamp() - interval '1 hour';
  if (select count(*) from public.refuge_avis_envois as e where e.user_id = v_user) >= 20 then
    raise exception using errcode = 'P0001', message = 'refuge_frequence';
  end if;
  if exists (select 1 from public.refuge_avis as x
        where x.user_id = v_user and x.structure = p_structure and x.retire_le is not null) then
    raise exception using errcode = 'P0001', message = 'avis_retire';
  end if;

  select * into v_meme_cle from public.refuge_avis as x where x.user_id = v_user and x.cle = p_cle for update;
  select x.id into v_id from public.refuge_avis as x
    where x.user_id = v_user and x.structure = p_structure and x.visite = p_visite for update;
  if v_meme_cle.id is not null and v_meme_cle.id is distinct from v_id then
    if v_id is null and v_meme_cle.structure = p_structure then
      v_id := v_meme_cle.id;
    else
      -- La clé passe à un autre avis : l'ancien n'est plus publié.
      perform public.refuge_avis_effacer(v_meme_cle.id);
      update public.refuge_avis set cle = null where id = v_meme_cle.id;
    end if;
  end if;
  if v_id is null then
    insert into public.refuge_avis (user_id, structure, note, visite, etat_constate, acces, retour, cle)
    values (v_user, p_structure, p_note, p_visite, p_etat, v_acces, v_retour, p_cle)
    returning id into v_id;
  else
    update public.refuge_avis
      set note = p_note, visite = p_visite, etat_constate = p_etat, acces = v_acces, retour = v_retour, cle = p_cle,
          supprime_le = null, ecrit_le = clock_timestamp()
      where id = v_id;
  end if;
  insert into public.refuge_avis_envois (user_id) values (v_user);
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
  perform public.refuge_avis_effacer(a.id);
end;
$$;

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
  insert into public.refuge_avis_signalements (avis_id, user_id, note, acces, retour)
  select a.id, v_user, a.note, a.acces, a.retour from public.refuge_avis as a where a.id = p_avis and a.retire_le is null and a.supprime_le is null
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
        'acces', c.acces, 'retour', c.retour, 'supprime', c.supprime_le is not null, 'signalements', c.signalements, 'textes_signales', c.textes_signales) order by c.signalements desc, c.visite desc, c.id), '[]'::jsonb)
    from (
      select a.id, a.structure, a.note, a.visite, a.etat_constate, a.acces, a.retour, a.supprime_le, count(*) as signalements,
        coalesce(jsonb_agg(distinct jsonb_build_object('note', s.note, 'acces', s.acces, 'retour', s.retour))
          filter (where s.note is not null), '[]'::jsonb) as textes_signales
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
  -- Signalement écarté d'un avis que son auteur avait supprimé : son texte n'a plus à être gardé.
  if not p_retirer then
    perform public.refuge_avis_effacer(x.id) from public.refuge_avis as x where x.id = p_avis and x.supprime_le is not null;
  end if;
end;
$$;

revoke execute on function public.refuge_avis_publics(text[]) from public, anon, authenticated;
revoke execute on function public.refuge_avis_effacer(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_avis_publier(text, text, integer, date, text, text, text) from public, anon, authenticated;
revoke execute on function public.refuge_avis_supprimer(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_avis_signaler(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_avis_admin_signales() from public, anon, authenticated;
revoke execute on function public.refuge_avis_admin_decider(uuid, boolean) from public, anon, authenticated;

grant execute on function public.refuge_avis_publics(text[]) to anon, authenticated;
grant execute on function public.refuge_avis_publier(text, text, integer, date, text, text, text) to authenticated;
grant execute on function public.refuge_avis_supprimer(uuid) to authenticated;
grant execute on function public.refuge_avis_signaler(uuid) to authenticated;
grant execute on function public.refuge_avis_admin_signales() to authenticated;
grant execute on function public.refuge_avis_admin_decider(uuid, boolean) to authenticated;
