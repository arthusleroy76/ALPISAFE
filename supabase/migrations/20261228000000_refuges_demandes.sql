-- Demandes de rattachement à un refuge (conception : docs/superpowers/specs/2026-12-27-refuges-gardiens-design.md).
--
-- À appliquer après 20261227000000_refuges_gardiens.sql : ce fichier emploie ses fonctions. Mêmes conditions avant
-- le projet qui sert le site (voir l'en-tête de ce fichier).
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
-- Rejouable : politique recréée, fonctions remplacées, table et index créés s'ils manquent.
--
-- Principes :
--   * Aucun droit direct sur la table : tout passe par des fonctions `security definer` à chemin de recherche vide.
--   * Le message est effacé dès que la demande est close, et n'entre jamais au journal, qui ne s'efface pas.
--   * Ordre des verrous : demande, puis habilitation, puis compte, puis champs d'un refuge, puis déclarations.
--     Seul le traitement verrouille une demande avant d'accorder ; aucune fonction ne verrouille une demande en
--     tenant déjà une habilitation.

create table if not exists public.refuge_demandes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  structure text not null check (structure ~ '^r[0-9a-f]{12}$'),
  role text not null check (role in ('gestionnaire', 'gardien')),
  message text check (char_length(message) between 3 and 500),
  etat text not null default 'en_attente' check (etat in ('en_attente', 'acceptee', 'refusee', 'annulee')),
  demandee_le timestamptz not null default clock_timestamp(),
  traitee_le timestamptz,
  traitee_par uuid references auth.users (id) on delete set null,
  motif text check (char_length(motif) between 3 and 500),
  check (etat = 'en_attente' or message is null)
);

create unique index if not exists refuge_demandes_attente_idx
  on public.refuge_demandes (user_id, structure) where etat = 'en_attente';
create index if not exists refuge_demandes_compte_idx on public.refuge_demandes (user_id, demandee_le);
create index if not exists refuge_demandes_traitee_par_idx on public.refuge_demandes (traitee_par);
create index if not exists refuge_demandes_file_idx on public.refuge_demandes (demandee_le) where etat = 'en_attente';

alter table public.refuge_demandes enable row level security;
alter table public.refuge_demandes force row level security;

drop policy if exists "refuge_demandes_fonctions" on public.refuge_demandes;
create policy "refuge_demandes_fonctions" on public.refuge_demandes for all to postgres using (true) with check (true);

revoke all on public.refuge_demandes from public, anon, authenticated;

create or replace function public.refuge_demander(p_structure text, p_role text, p_message text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  v_message text := nullif(regexp_replace(p_message, '^\s+|\s+$', '', 'g'), '');
  v_id uuid;
begin
  if p_role is null or p_role not in ('gestionnaire', 'gardien') then
    raise exception using errcode = '22023', message = 'role_invalide';
  end if;
  if p_structure is null or p_structure !~ '^r[0-9a-f]{12}$' then
    raise exception using errcode = '22023', message = 'structure_invalide';
  end if;
  if v_message is not null and not public.refuge_valeur_valide('information', v_message) then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;

  perform public.refuge_verrou_compte();
  if exists (select 1 from public.refuge_demandes as d
      where d.user_id = v_user and d.structure = p_structure and d.etat = 'en_attente') then
    raise exception using errcode = 'P0001', message = 'demande_en_cours';
  end if;
  if exists (select 1 from public.refuge_habilitations as h
      where h.user_id = v_user and h.structure = p_structure and h.role = p_role and h.retiree_le is null
        and (h.expire_le is null or h.expire_le >= public.refuge_aujourdhui())) then
    raise exception using errcode = 'P0001', message = 'deja_habilite';
  end if;
  -- Les 24 heures se comptent au journal : annuler ne rend pas de demande.
  if (select count(*) from public.refuge_demandes as d where d.user_id = v_user and d.etat = 'en_attente') >= 5
     or (select count(*) from public.refuge_journal as j
          where j.acteur = v_user and j.action = 'demande_ajoutee' and j.le > clock_timestamp() - interval '24 hours') >= 10 then
    raise exception using errcode = 'P0001', message = 'trop_de_demandes';
  end if;

  insert into public.refuge_demandes (user_id, structure, role, message)
  values (v_user, p_structure, p_role, v_message)
  returning id into v_id;
  perform public.refuge_noter('demande_ajoutee', p_structure, null, p_role, null, jsonb_build_object('demande', v_id, 'motif', null));
  return jsonb_build_object('id', v_id);
end;
$$;

create or replace function public.refuge_mes_demandes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'structure', c.structure, 'role', c.role, 'etat', c.etat, 'demandee_le', public.refuge_jour(c.demandee_le),
        'traitee_le', public.refuge_jour(c.traitee_le), 'motif', c.motif)
        order by (c.etat = 'en_attente') desc, c.demandee_le desc, c.id), '[]'::jsonb)
    from (
      select * from public.refuge_demandes as d
      where d.user_id = v_user
      order by (d.etat = 'en_attente') desc, d.demandee_le desc, d.id
      limit 20
    ) as c
  );
end;
$$;

-- Une demande absente, déjà close ou d'un autre compte : même réponse.
create or replace function public.refuge_annuler_demande(p_demande uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  d public.refuge_demandes;
begin
  update public.refuge_demandes set etat = 'annulee', message = null, traitee_le = clock_timestamp()
    where id = p_demande and user_id = v_user and etat = 'en_attente'
    returning * into d;
  if d.id is null then
    raise exception using errcode = 'P0001', message = 'demande_introuvable';
  end if;
  perform public.refuge_noter('demande_annulee', d.structure, null, d.role, null, jsonb_build_object('demande', d.id, 'motif', null));
end;
$$;

create or replace function public.refuge_admin_demandes()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.refuge_exiger_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'adresse', c.email, 'structure', c.structure, 'role', c.role, 'message', c.message,
        'demandee_le', public.refuge_jour(c.demandee_le), 'role_actuel', c.role_actuel,
        'publication_directe_actuelle', c.directe_actuelle, 'expire_le_actuel', c.fin_actuelle) order by c.demandee_le, c.id), '[]'::jsonb)
    from (
      select d.*, u.email, h.role as role_actuel, h.publication_directe as directe_actuelle, h.expire_le as fin_actuelle
      from public.refuge_demandes as d
      join auth.users as u on u.id = d.user_id
      left join public.refuge_habilitations as h on h.user_id = d.user_id and h.structure = d.structure and h.retiree_le is null
        and (h.expire_le is null or h.expire_le >= public.refuge_aujourdhui())
      where d.etat = 'en_attente'
      order by d.demandee_le, d.id
      limit 200
    ) as c
  );
end;
$$;

-- La ligne de la demande est verrouillée d'abord : de deux administrateurs, le second la trouve close.
create or replace function public.refuge_admin_traiter_demande(
  p_demande uuid, p_accepter boolean, p_publication_directe boolean default false, p_expire_le date default null, p_motif text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.refuge_exiger_admin();
  v_motif text := nullif(regexp_replace(p_motif, '^\s+|\s+$', '', 'g'), '');
  v_adresse text;
  d public.refuge_demandes;
begin
  if p_accepter is null or v_motif is not null and not public.refuge_valeur_valide('information', v_motif) then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;
  select * into d from public.refuge_demandes as x where x.id = p_demande and x.etat = 'en_attente' for update;
  if d.id is null then
    raise exception using errcode = 'P0001', message = 'demande_introuvable';
  end if;

  if p_accepter then
    -- Accepter remplace toute l'habilitation. Le même rôle, ou un droit accordé depuis la demande (la liste affichée
    -- a pu être lue avant), arrête tout. Le verrou est celui de `refuge_admin_accorder`.
    perform pg_advisory_xact_lock(hashtextextended(d.user_id::text, 5));
    if exists (select 1 from public.refuge_habilitations as h
        where h.user_id = d.user_id and h.structure = d.structure and h.retiree_le is null
          and (h.expire_le is null or h.expire_le >= public.refuge_aujourdhui())
          and (h.role = d.role or h.accordee_le > d.demandee_le)) then
      raise exception using errcode = 'P0001', message = 'deja_habilite';
    end if;
    -- L'adresse du demandeur doit être confirmée sur son compte : sinon un autre compte confirmé à la même
    -- adresse recevrait l'habilitation.
    select u.email into v_adresse from auth.users as u where u.id = d.user_id and u.email_confirmed_at is not null;
    if v_adresse is null then
      raise exception using errcode = 'P0001', message = 'compte_introuvable';
    end if;
    perform public.refuge_admin_accorder(v_adresse, d.role, array[d.structure], coalesce(p_publication_directe, false), p_expire_le);
  end if;

  update public.refuge_demandes
    set etat = case when p_accepter then 'acceptee' else 'refusee' end, message = null, motif = v_motif,
        traitee_le = clock_timestamp(), traitee_par = v_admin
    where id = d.id;
  perform public.refuge_noter(case when p_accepter then 'demande_acceptee' else 'demande_refusee' end,
    d.structure, null, d.role, d.user_id, jsonb_build_object('demande', d.id, 'motif', v_motif));
end;
$$;

revoke execute on function public.refuge_demander(text, text, text) from public, anon, authenticated;
revoke execute on function public.refuge_mes_demandes() from public, anon, authenticated;
revoke execute on function public.refuge_annuler_demande(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_admin_demandes() from public, anon, authenticated;
revoke execute on function public.refuge_admin_traiter_demande(uuid, boolean, boolean, date, text) from public, anon, authenticated;

grant execute on function public.refuge_demander(text, text, text) to authenticated;
grant execute on function public.refuge_mes_demandes() to authenticated;
grant execute on function public.refuge_annuler_demande(uuid) to authenticated;
grant execute on function public.refuge_admin_demandes() to authenticated;
grant execute on function public.refuge_admin_traiter_demande(uuid, boolean, boolean, date, text) to authenticated;
