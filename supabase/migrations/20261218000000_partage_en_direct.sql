-- Partage de la trace en direct (conception : docs/superpowers/specs/2026-12-18-partage-en-direct-design.md).
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
--
-- Rien d'autre n'est requis côté client : seules l'URL du projet et la clé publique (anon) sont utilisées,
-- jamais la clé service_role. Rejouable : chaque politique est supprimée avant d'être recréée, les fonctions
-- sont remplacées, les tables ne sont créées que si elles n'existent pas.
--
-- Principes :
--   * Le jeton du lien n'est jamais stocké : seule son empreinte SHA-256 l'est. Il vit dans le fragment (#) du lien,
--     que le navigateur n'envoie à aucun serveur.
--   * Aucun droit direct pour `anon`. Les proches (sans compte) passent par la seule fonction voir_partage(jeton).
--   * Les écritures du propriétaire passent par des fonctions `security definer` qui vérifient auth.uid() :
--     le propriétaire n'a ni insertion ni modification directe sur ces tables.
--   * Les positions sont effacées à l'arrêt, à la révocation et après expiration. Un job pg_cron horaire
--     (purger_partages_expires) efface les positions dès expire_le et les lignes de partage un jour après ; la
--     purge opportuniste reste en plus : à la création d'un partage et, pour un partage donné, quand quelqu'un
--     le consulte. Une position expirée n'est jamais montrée, même entre deux passages du job.
--   * pg_cron : extension à activer dans le projet (create extension ci-dessous). Si elle n'est pas disponible
--     sur ton offre, retirer le dernier bloc du fichier : la purge opportuniste continue de fonctionner seule.
--   * Fonctions security definer : elles s'exécutent avec les droits du propriétaire de la fonction (postgres).
--     Les tables étant en FORCE ROW LEVEL SECURITY, des politiques réservées au rôle postgres sont posées
--     explicitement : elles ne servent que si ce rôle ne contourne pas déjà la sécurité ligne par ligne.
--   * sha256() est natif à PostgreSQL (depuis la version 11) : aucune extension (pgcrypto) n'est nécessaire.

create table if not exists public.partages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  jeton_empreinte text not null unique check (jeton_empreinte ~ '^[0-9a-f]{64}$'),
  etat text not null default 'actif' check (etat in ('actif', 'pause', 'termine', 'revoque')),
  cree_le timestamptz not null default now(),
  expire_le timestamptz not null,
  livetrack_url text check (livetrack_url ~ '^https://livetrack\.garmin\.com(/[^[:space:]@]*)?$' and char_length(livetrack_url) <= 300),
  mapshare_url text check (mapshare_url ~ '^https://share\.garmin\.com(/[^[:space:]@]*)?$' and char_length(mapshare_url) <= 300),
  modifie_le timestamptz not null default now(),
  check (expire_le > cree_le),
  check (expire_le <= cree_le + interval '3 days')
);

create index if not exists partages_user_id_idx on public.partages (user_id);
create index if not exists partages_expire_le_idx on public.partages (expire_le);

create table if not exists public.positions_partagees (
  id bigint generated always as identity primary key,
  partage_id uuid not null references public.partages (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  precision_m double precision check (precision_m is null or precision_m between 0 and 100000),
  mesure_le timestamptz not null,
  recu_le timestamptz not null default now(),
  unique (partage_id, mesure_le)
);

alter table public.partages enable row level security;
alter table public.partages force row level security;
alter table public.positions_partagees enable row level security;
alter table public.positions_partagees force row level security;

-- Le propriétaire lit et supprime seulement ses propres partages ; il ne les crée ni ne les modifie directement.
drop policy if exists "partages_proprietaire_lecture" on public.partages;
create policy "partages_proprietaire_lecture" on public.partages
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "partages_proprietaire_suppression" on public.partages;
create policy "partages_proprietaire_suppression" on public.partages
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Réservées au rôle des fonctions security definer (voir l'en-tête) : jamais à anon ni à authenticated.
drop policy if exists "partages_fonctions" on public.partages;
create policy "partages_fonctions" on public.partages
  for all to postgres
  using (true)
  with check (true);

drop policy if exists "positions_fonctions" on public.positions_partagees;
create policy "positions_fonctions" on public.positions_partagees
  for all to postgres
  using (true)
  with check (true);

-- Aucun droit par défaut, y compris pour le rôle authentifié ; positions_partagees n'a aucun droit direct.
revoke all on public.partages from public, anon, authenticated;
revoke all on public.positions_partagees from public, anon, authenticated;
grant select, delete on public.partages to authenticated;

-- Purge : positions des partages expirés, puis lignes de partage expirées depuis plus d'un jour.
-- Appelée par le job pg_cron et par creer_partage ; jamais par un client (aucun droit d'exécution).
create or replace function public.purger_partages_expires()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.positions_partagees as p
    using public.partages as s
    where s.id = p.partage_id and s.expire_le < now();
  delete from public.partages where expire_le < now() - interval '1 day';
end;
$$;

-- Création : jusqu'à 5 partages ouverts et 10 créations par heure et par compte ; nettoie au passage les partages expirés de tout le monde.
create or replace function public.creer_partage(
  p_empreinte text,
  p_duree_heures integer,
  p_livetrack text default null,
  p_mapshare text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'non_connecte';
  end if;
  if p_duree_heures is null or p_duree_heures < 1 or p_duree_heures > 72 then
    raise exception using errcode = '22023', message = 'duree_invalide';
  end if;

  -- Nettoyage opportuniste, en plus du job horaire.
  perform public.purger_partages_expires();

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 1));
  if (select count(*) from public.partages as s
        where s.user_id = v_user and s.etat in ('actif', 'pause') and s.expire_le > now()) >= 5 then
    raise exception using errcode = 'P0001', message = 'partages_limite';
  end if;
  if (select count(*) from public.partages as s where s.user_id = v_user and s.cree_le > now() - interval '1 hour') >= 10 then
    raise exception using errcode = 'P0001', message = 'partages_frequence';
  end if;

  insert into public.partages (user_id, jeton_empreinte, expire_le, livetrack_url, mapshare_url)
  values (v_user, p_empreinte, now() + make_interval(hours => p_duree_heures), nullif(p_livetrack, ''), nullif(p_mapshare, ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- Envoi d'un lot de points (200 au plus), seulement dans un partage actif et non expiré du compte connecté.
-- Un point déjà reçu pour le même instant de mesure est ignoré : une reconnexion ne crée jamais de doublon.
-- Renvoie le nombre de points insérés et celui des points refusés parce que hors de la fenêtre de dates.
create or replace function public.envoyer_positions(p_partage uuid, p_points jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_existants integer;
  v_inseres integer;
  v_hors integer;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'non_connecte';
  end if;
  if p_points is null or jsonb_typeof(p_points) <> 'array' or jsonb_array_length(p_points) > 200 then
    raise exception using errcode = '22023', message = 'lot_invalide';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_partage::text, 2));
  if not exists (
    select 1 from public.partages as s
    where s.id = p_partage and s.user_id = v_user and s.etat = 'actif' and s.expire_le > now()
  ) then
    raise exception using errcode = 'P0001', message = 'partage_inactif';
  end if;

  select count(*) into v_existants from public.positions_partagees as p where p.partage_id = p_partage;
  if v_existants >= 20000 then
    raise exception using errcode = 'P0001', message = 'positions_limite';
  end if;

  insert into public.positions_partagees (partage_id, lat, lon, precision_m, mesure_le)
  select p_partage, (e ->> 'lat')::double precision, (e ->> 'lon')::double precision,
         (e ->> 'precision_m')::double precision, (e ->> 'mesure_le')::timestamptz
  from jsonb_array_elements(p_points) as e
  where (e ->> 'mesure_le')::timestamptz between now() - interval '3 days' and now() + interval '5 minutes'
  limit greatest(0, 20000 - v_existants)
  on conflict (partage_id, mesure_le) do nothing;
  get diagnostics v_inseres = row_count;
  select count(*) into v_hors from jsonb_array_elements(p_points) as e
    where not ((e ->> 'mesure_le')::timestamptz between now() - interval '3 days' and now() + interval '5 minutes');
  return jsonb_build_object('inseres', v_inseres, 'hors_fenetre', v_hors);
end;
$$;

-- Pause, reprise, arrêt (termine) ou révocation. Un partage clos ne se rouvre jamais ; arrêt et révocation
-- effacent aussitôt les positions.
create or replace function public.changer_etat_partage(p_partage uuid, p_etat text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_courant text;
  v_expire timestamptz;
begin
  if v_user is null then
    raise exception using errcode = '42501', message = 'non_connecte';
  end if;
  if p_etat is null or p_etat not in ('actif', 'pause', 'termine', 'revoque') then
    raise exception using errcode = '22023', message = 'etat_invalide';
  end if;

  select s.etat, s.expire_le into v_courant, v_expire
    from public.partages as s
    where s.id = p_partage and s.user_id = v_user
    for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'partage_introuvable';
  end if;
  if v_courant in ('termine', 'revoque') then
    raise exception using errcode = 'P0001', message = 'partage_clos';
  end if;

  if p_etat in ('termine', 'revoque') then
    delete from public.positions_partagees as p where p.partage_id = p_partage;
  elsif v_expire <= now() then
    raise exception using errcode = 'P0001', message = 'partage_expire';
  end if;

  update public.partages set etat = p_etat, modifie_le = now() where id = p_partage;
end;
$$;

-- Lecture publique pour les proches : le jeton clair est reçu, son empreinte est comparée, rien d'autre n'est
-- révélé (ni identifiant de compte, ni e-mail). Un partage clos, révoqué ou expiré ne renvoie aucune position.
create or replace function public.voir_partage(p_jeton text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  s record;
  v_points jsonb;
begin
  if p_jeton is null or p_jeton !~ '^[A-Za-z0-9_-]{43}$' then
    return jsonb_build_object('etat', 'inconnu', 'maintenant', now());
  end if;

  select id, etat, expire_le, livetrack_url, mapshare_url into s
    from public.partages
    where jeton_empreinte = encode(sha256(convert_to(p_jeton, 'UTF8')), 'hex');
  if not found then
    return jsonb_build_object('etat', 'inconnu', 'maintenant', now());
  end if;
  if s.etat in ('revoque', 'termine') then
    return jsonb_build_object('etat', s.etat, 'maintenant', now());
  end if;
  if s.expire_le <= now() then
    delete from public.positions_partagees as p where p.partage_id = s.id;
    return jsonb_build_object('etat', 'expire', 'maintenant', now());
  end if;

  select coalesce(jsonb_agg(jsonb_build_array(d.lat, d.lon, d.precision_m, d.mesure_le, d.recu_le) order by d.mesure_le), '[]'::jsonb)
    into v_points
    from (
      select p.lat, p.lon, p.precision_m, p.mesure_le, p.recu_le
      from public.positions_partagees as p
      where p.partage_id = s.id
      order by p.mesure_le desc
      limit 5000
    ) as d;

  return jsonb_build_object(
    'etat', s.etat, 'maintenant', now(), 'expire_le', s.expire_le,
    'livetrack', s.livetrack_url, 'mapshare', s.mapshare_url, 'points', v_points
  );
end;
$$;

revoke execute on function public.creer_partage(text, integer, text, text) from public, anon, authenticated;
revoke execute on function public.envoyer_positions(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.changer_etat_partage(uuid, text) from public, anon, authenticated;
revoke execute on function public.voir_partage(text) from public, anon, authenticated;
revoke execute on function public.purger_partages_expires() from public, anon, authenticated;

grant execute on function public.creer_partage(text, integer, text, text) to authenticated;
grant execute on function public.envoyer_positions(uuid, jsonb) to authenticated;
grant execute on function public.changer_etat_partage(uuid, text) to authenticated;
grant execute on function public.voir_partage(text) to anon, authenticated;

-- Purge horaire. Rejouable : le job du même nom est désinscrit avant d'être recréé.
create extension if not exists pg_cron;

select cron.unschedule(jobid) from cron.job where jobname = 'purger-partages-expires';
select cron.schedule(
  'purger-partages-expires',
  '0 * * * *',
  $cron$select public.purger_partages_expires()$cron$
);
