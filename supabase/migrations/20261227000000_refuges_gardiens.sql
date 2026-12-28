-- Réseau gardiens de Refuges & Abris (conception : docs/superpowers/specs/2026-12-27-refuges-gardiens-design.md).
--
-- Avant de l'appliquer au projet qui sert le site :
--   * offre Supabase avec sauvegardes et DPA signé, confidentialité relue, envoi d'e-mails et CAPTCHA en place,
--     une personne désignée pour valider les gardiens. D'ici là : données fictives sur des refuges fictifs ;
--   * Authentication -> « Confirm email » activé. Sans lui, Supabase déclare toute adresse confirmée : n'importe
--     qui pourrait s'inscrire avec l'adresse d'un gardien et recevoir son habilitation.
--
-- Comment l'appliquer :
--   1. Tableau de bord Supabase du projet -> SQL Editor -> coller tout ce fichier -> Run.
--   2. Ou, avec la CLI Supabase installée et le projet lié : `supabase db push`.
-- Rejouable : politiques et déclencheurs recréés, fonctions remplacées, tables et index créés s'ils manquent.
--
-- Premier administrateur, à la main dans le SQL Editor (aucune fonction ne permet d'en créer un). Remplacer
-- l'adresse factice par celle d'un compte existant et confirmé :
--   insert into public.refuge_administrateurs (user_id)
--   select id from auth.users where lower(email) = 'administrateur@exemple.test' and email_confirmed_at is not null;
--
-- Principes :
--   * Aucun droit direct sur les tables pour `anon` ni `authenticated`, même en lecture : tout passe par des
--     fonctions `security definer` à chemin de recherche vide, qui relisent le droit à chaque appel.
--   * La seule fonction ouverte sans compte ne renvoie ni compte, ni identifiant de déclaration, ni motif.
--   * Le journal est en ajout seul, et ne porte jamais d'adresse e-mail.
--   * Politiques réservées au rôle postgres, propriétaire des fonctions (tables en FORCE ROW LEVEL SECURITY).
--   * « Aujourd'hui » se lit à l'heure de Paris. Aucune tâche planifiée.
--   * Ordre des verrous, partout : habilitation, puis compte, puis champs d'un refuge (triés), puis déclarations.

create table if not exists public.refuge_administrateurs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ajoute_le timestamptz not null default now()
);

create table if not exists public.refuge_habilitations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('gestionnaire', 'gardien', 'contributeur')),
  structure text not null check (structure ~ '^r[0-9a-f]{12}$'),
  publication_directe boolean not null,
  expire_le date,
  accordee_le timestamptz not null default clock_timestamp(),
  accordee_par uuid references auth.users (id) on delete set null,
  retiree_le timestamptz,
  retiree_par uuid references auth.users (id) on delete set null,
  check (role <> 'contributeur' or not publication_directe)
);

create unique index if not exists refuge_habilitations_active_idx
  on public.refuge_habilitations (user_id, structure) where retiree_le is null;

create table if not exists public.refuge_declarations (
  id uuid primary key default gen_random_uuid(),
  structure text not null check (structure ~ '^r[0-9a-f]{12}$'),
  champ text not null constraint refuge_declarations_champ_check check (champ in (
    'ouverture', 'gardiennage', 'presence', 'espaceHiver', 'reservation', 'acces',
    'eau', 'douche', 'toilettes', 'chauffage', 'matelas', 'repas', 'electricite', 'fauteuil',
    'capacite', 'capaciteHiver', 'restrictions', 'information')),
  valeur text not null check (char_length(valeur) between 1 and 500),
  debut date not null,
  fin date check (fin >= debut),
  validite_jours integer not null check (validite_jours between 1 and 365),
  role text not null check (role in ('gestionnaire', 'gardien', 'contributeur')),
  auteur uuid references auth.users (id) on delete set null,
  declare_le timestamptz not null default clock_timestamp(),
  confirme_le timestamptz not null default clock_timestamp(),
  etat text not null check (etat in ('en_attente', 'publiee', 'remplacee', 'refusee', 'retiree'))
);

create index if not exists refuge_declarations_structure_idx on public.refuge_declarations (structure, etat, champ);
create index if not exists refuge_declarations_auteur_idx on public.refuge_declarations (auteur);

-- Au plus une publication par champ et par début, hors textes libres. Une fermeture datée (valeur restrictive avec
-- une fin) compte à part : une valeur contraire de même début ne l'efface pas.
create unique index if not exists refuge_declarations_publiee_idx
  on public.refuge_declarations (structure, champ, debut)
  where etat = 'publiee' and champ not in ('restrictions', 'information')
    and not (fin is not null and (valeur in ('ferme', 'non-garde', 'absent', 'indisponible', 'restreint', 'perturbe') or (champ = 'eau' and valeur = 'non')));
create unique index if not exists refuge_declarations_fermeture_idx
  on public.refuge_declarations (structure, champ, debut)
  where etat = 'publiee' and champ not in ('restrictions', 'information')
    and fin is not null and (valeur in ('ferme', 'non-garde', 'absent', 'indisponible', 'restreint', 'perturbe') or (champ = 'eau' and valeur = 'non'));

create table if not exists public.refuge_journal (
  id bigint generated always as identity primary key,
  le timestamptz not null default clock_timestamp(),
  acteur uuid references auth.users (id) on delete set null,
  cible uuid references auth.users (id) on delete set null,
  action text not null,
  structure text not null,
  champ text,
  valeur text,
  detail jsonb
);

create index if not exists refuge_journal_acteur_idx on public.refuge_journal (acteur, le);
create index if not exists refuge_journal_cible_idx on public.refuge_journal (cible);
create index if not exists refuge_journal_structure_idx on public.refuge_journal (structure, id);

alter table public.refuge_administrateurs enable row level security;
alter table public.refuge_administrateurs force row level security;
alter table public.refuge_habilitations enable row level security;
alter table public.refuge_habilitations force row level security;
alter table public.refuge_declarations enable row level security;
alter table public.refuge_declarations force row level security;
alter table public.refuge_journal enable row level security;
alter table public.refuge_journal force row level security;

drop policy if exists "refuge_administrateurs_fonctions" on public.refuge_administrateurs;
create policy "refuge_administrateurs_fonctions" on public.refuge_administrateurs for all to postgres using (true) with check (true);
drop policy if exists "refuge_habilitations_fonctions" on public.refuge_habilitations;
create policy "refuge_habilitations_fonctions" on public.refuge_habilitations for all to postgres using (true) with check (true);
drop policy if exists "refuge_declarations_fonctions" on public.refuge_declarations;
create policy "refuge_declarations_fonctions" on public.refuge_declarations for all to postgres using (true) with check (true);
drop policy if exists "refuge_journal_fonctions" on public.refuge_journal;
create policy "refuge_journal_fonctions" on public.refuge_journal for all to postgres using (true) with check (true);

revoke all on public.refuge_administrateurs from public, anon, authenticated;
revoke all on public.refuge_habilitations from public, anon, authenticated;
revoke all on public.refuge_declarations from public, anon, authenticated;
revoke all on public.refuge_journal from public, anon, authenticated;
revoke all on sequence public.refuge_journal_id_seq from public, anon, authenticated;

-- Journal en ajout seul. Seul passage permis : le lien vers un compte qui vient d'être supprimé passe à vide.
create or replace function public.refuge_journal_fige()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'acteur' - 'cible') = (to_jsonb(old) - 'acteur' - 'cible')
     and (new.acteur is not distinct from old.acteur
          or (new.acteur is null and not exists (select 1 from auth.users as u where u.id = old.acteur)))
     and (new.cible is not distinct from old.cible
          or (new.cible is null and not exists (select 1 from auth.users as u where u.id = old.cible)))
  then
    return new;
  end if;
  raise exception using errcode = '42501', message = 'journal_en_ajout_seul';
end;
$$;

drop trigger if exists refuge_journal_lignes_figees on public.refuge_journal;
create trigger refuge_journal_lignes_figees before update or delete on public.refuge_journal
  for each row execute function public.refuge_journal_fige();
drop trigger if exists refuge_journal_sans_vidage on public.refuge_journal;
create trigger refuge_journal_sans_vidage before truncate on public.refuge_journal
  for each statement execute function public.refuge_journal_fige();

-- Règles métier, recopiées dans src/features/refuges/logique/declarations.ts (un essai compare les deux).

create or replace function public.refuge_validite(p_champ text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case
    when p_champ = 'presence' then 1
    when p_champ in ('acces', 'information') then 7
    when p_champ in ('ouverture', 'eau', 'restrictions') then 14
    when p_champ in ('gardiennage', 'espaceHiver', 'douche', 'toilettes', 'chauffage', 'electricite', 'repas') then 30
    when p_champ = 'reservation' then 90
    when p_champ in ('matelas', 'fauteuil', 'capacite', 'capaciteHiver') then 365
  end;
$$;

-- Texte libre : 3 à 500 caractères, sans adresse e-mail, lien, domaine nu ni numéro de téléphone (9 chiffres ou
-- plus séparés seulement par des blancs, des tirets ou . / ( ) _ · • * |), les dates JJ/MM/AAAA mises à part. Un
-- point collé entre deux mots n'est pris pour un domaine que devant une extension courante ; une extension qui est
-- aussi un mot (« bit.ly », « wa.me ») demande une barre derrière elle. La valeur est attendue déjà rognée.
create or replace function public.refuge_valeur_valide(p_champ text, p_valeur text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(case
    when p_champ = 'ouverture' then p_valeur in ('ouvert', 'ferme')
    when p_champ = 'gardiennage' then p_valeur in ('garde', 'non-garde')
    when p_champ = 'presence' then p_valeur in ('present', 'absent')
    when p_champ = 'espaceHiver' then p_valeur in ('disponible', 'indisponible')
    when p_champ = 'reservation' then p_valeur in ('obligatoire', 'conseillee', 'non-necessaire')
    when p_champ = 'acces' then p_valeur in ('normal', 'restreint', 'perturbe')
    when p_champ in ('eau', 'douche', 'toilettes', 'chauffage', 'matelas', 'repas', 'electricite', 'fauteuil') then p_valeur in ('oui', 'non')
    when p_champ in ('capacite', 'capaciteHiver') then p_valeur ~ '^(0|[1-9][0-9]{0,2})$'
    when p_champ in ('restrictions', 'information') then
      char_length(p_valeur) between 3 and 500
      and strpos(p_valeur, '@') = 0
      and strpos(p_valeur, '://') = 0
      and strpos(lower(p_valeur), 'http') = 0
      and strpos(lower(p_valeur), 'www.') = 0
      and p_valeur !~* '[a-z0-9àâäéèêëîïôöùûüçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒÆ-]\.(fr|com|org|net|ch|it|es|de|at|eu|info|io|be|uk|lu|nl|app|biz|mobi|ovh|bzh|cat|cloud|online|shop|swiss|tirol)(?![a-z0-9àâäéèêëîïôöùûüçœæÀÂÄÉÈÊËÎÏÔÖÙÛÜÇŒÆ])'
      and p_valeur !~* '[a-z0-9-]\.(me|ly|gl|gg|co|to|ee|am|in|gd|gy|link|page)/'
      -- Les dates sortent d'abord. Séparateurs ensuite : blancs, espaces typographiques (160, 8192 à 8203, 8239),
      -- tirets (8208 à 8213) et signe moins (8722).
      and regexp_replace(p_valeur, '(?<![0-9])(0?[1-9]|[12][0-9]|3[01])([/.-])(0?[1-9]|1[0-2])\2(19|20)[0-9]{2}(?![0-9])', 'x', 'g')
        !~ ('[0-9]([. /()_·•*|' || chr(9) || chr(10) || chr(13) || chr(160) || chr(8192) || '-' || chr(8203)
          || chr(8208) || '-' || chr(8213) || chr(8239) || chr(8722) || '-]*[0-9]){8}')
  end, false);
$$;

create or replace function public.refuge_restrictive(p_champ text, p_valeur text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_champ = 'restrictions'
    or p_valeur in ('ferme', 'non-garde', 'absent', 'indisponible', 'restreint', 'perturbe') and p_champ not in ('information', 'eau')
    or p_champ = 'eau' and p_valeur = 'non', false);
$$;

create or replace function public.refuge_aujourdhui()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Paris')::date;
$$;

create or replace function public.refuge_jour(p_instant timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select (p_instant at time zone 'Europe/Paris')::date;
$$;

create or replace function public.refuge_est_administrateur()
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.refuge_administrateurs as a where a.user_id = auth.uid());
$$;

create or replace function public.refuge_exiger_compte()
returns uuid
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'non_connecte';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.refuge_exiger_admin()
returns uuid
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.refuge_est_administrateur() then
    raise exception using errcode = '42501', message = 'refuge_reserve';
  end if;
  return auth.uid();
end;
$$;

-- Habilitation active du compte pour ce refuge, ou rien (champs vides). Le verrou partagé empêche qu'un retrait
-- passe entre ce contrôle et l'écriture qui le suit.
create or replace function public.refuge_habilitation(p_structure text)
returns public.refuge_habilitations
language plpgsql
set search_path = ''
as $$
declare
  h public.refuge_habilitations;
begin
  select * into h from public.refuge_habilitations as r
    where r.user_id = auth.uid() and r.structure = p_structure and r.retiree_le is null
      and (r.expire_le is null or r.expire_le >= public.refuge_aujourdhui())
    for share;
  return h;
end;
$$;

create or replace function public.refuge_noter(
  p_action text, p_structure text, p_champ text default null, p_valeur text default null,
  p_cible uuid default null, p_detail jsonb default null
)
returns void
language sql
set search_path = ''
as $$
  insert into public.refuge_journal (acteur, cible, action, structure, champ, valeur, detail)
  values (auth.uid(), p_cible, p_action, p_structure, p_champ, p_valeur, p_detail);
$$;

-- Verrous tenus jusqu'à la fin de la transaction : un par compte, un par champ d'un refuge.
create or replace function public.refuge_verrou_compte()
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 3));
$$;

create or replace function public.refuge_verrou_champ(p_structure text, p_champ text)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(p_structure || ':' || p_champ, 4));
$$;

-- 60 ajouts, confirmations et retraits par heure et par compte, comptés au journal. Le verrou par compte empêche
-- deux appels simultanés de passer ensemble sous la limite.
create or replace function public.refuge_limiter()
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.refuge_verrou_compte();
  if (select count(*) from public.refuge_journal as j
        where j.acteur = auth.uid() and j.le > clock_timestamp() - interval '1 hour'
          and j.action in ('declaration_ajoutee', 'declaration_confirmee', 'declaration_retiree')) >= 60 then
    raise exception using errcode = 'P0001', message = 'refuge_frequence';
  end if;
end;
$$;

-- 10 publications non terminées au plus par refuge et par champ : la lecture publique reste bornée sans qu'un
-- refuge chasse les lignes d'un autre. À appeler sous le verrou du champ, après la publication et le remplacement.
create or replace function public.refuge_plafonner(p_structure text, p_champ text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.refuge_declarations as x
        where x.structure = p_structure and x.champ = p_champ and x.etat = 'publiee'
          and (x.fin is null or x.fin >= public.refuge_aujourdhui())) > 10 then
    raise exception using errcode = 'P0001', message = 'refuge_trop';
  end if;
end;
$$;

-- À la publication de `p_id` : ses aînées de même début sont remplacées et, si elle est sans fin et commencée, les
-- autres sans fin commencées. Jamais les textes libres, et une fermeture datée ne cède qu'à une autre fermeture
-- datée. Une valeur restrictive sans fin reste face à une valeur contraire commencée avant elle. `p_nouvelle` : la déclaration vient d'être écrite, toutes les autres sont ses aînées. Sinon (proposition
-- acceptée), seules tombent celles déclarées avant elle.
create or replace function public.refuge_remplacer(p_id uuid, p_nouvelle boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  d public.refuge_declarations;
  o record;
  v_ferme boolean;
begin
  select * into d from public.refuge_declarations as x where x.id = p_id;
  if d.champ in ('restrictions', 'information') then
    return;
  end if;
  v_ferme := d.fin is not null and public.refuge_restrictive(d.champ, d.valeur);
  for o in
    update public.refuge_declarations as x set etat = 'remplacee'
      where x.structure = d.structure and x.champ = d.champ and x.etat = 'publiee' and x.id <> d.id
        and (p_nouvelle or x.declare_le < d.declare_le)
        and (v_ferme or x.fin is null or not public.refuge_restrictive(x.champ, x.valeur))
        and (x.debut = d.debut
             or (d.fin is null and d.debut <= public.refuge_aujourdhui() and x.fin is null and x.debut <= public.refuge_aujourdhui()
                 and (x.debut < d.debut or public.refuge_restrictive(d.champ, d.valeur) or not public.refuge_restrictive(x.champ, x.valeur))))
      returning x.id, x.valeur
  loop
    perform public.refuge_noter('declaration_remplacee', d.structure, d.champ, o.valeur, null,
      jsonb_build_object('declaration', o.id, 'par', d.id));
  end loop;
end;
$$;

-- Lecture sans compte : déclarations publiées en cours et à venir de 5 refuges au plus, de la dernière déclarée à
-- la première. Le plafond par champ borne la réponse.
create or replace function public.refuge_declarations_publiques(p_structures text[])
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
    select coalesce(jsonb_agg(jsonb_build_object(
        'structure', d.structure, 'champ', d.champ, 'valeur', d.valeur, 'role', d.role, 'debut', d.debut, 'fin', d.fin,
        'declare_le', public.refuge_jour(d.declare_le), 'confirme_le', public.refuge_jour(d.confirme_le),
        'validite_jours', d.validite_jours) order by d.declare_le desc, d.id), '[]'::jsonb)
    from public.refuge_declarations as d
    where d.structure = any (p_structures) and d.etat = 'publiee'
      and (d.fin is null or d.fin >= public.refuge_aujourdhui())
  );
end;
$$;

create or replace function public.refuge_mon_espace()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
begin
  return jsonb_build_object(
    'administrateur', public.refuge_est_administrateur(),
    'habilitations', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', h.id, 'structure', h.structure, 'role', h.role,
          'publication_directe', h.publication_directe, 'expire_le', h.expire_le) order by h.structure), '[]'::jsonb)
      from (
        select * from public.refuge_habilitations as x
        where x.user_id = v_user and x.retiree_le is null and (x.expire_le is null or x.expire_le >= public.refuge_aujourdhui())
        order by x.structure
        limit 200
      ) as h
    ));
end;
$$;

-- En cours, à venir et en attente d'un refuge. Les propositions d'autrui ne sont montrées qu'à qui publie
-- directement, ou à l'administrateur.
create or replace function public.refuge_mes_declarations(p_structure text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  h public.refuge_habilitations := public.refuge_habilitation(p_structure);
  v_tout boolean := public.refuge_est_administrateur();
begin
  if h.id is null and not v_tout then
    raise exception using errcode = '42501', message = 'refuge_non_habilite';
  end if;
  v_tout := v_tout or coalesce(h.publication_directe, false);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'etat', c.etat, 'de_moi', coalesce(c.auteur = v_user, false),
        'structure', c.structure, 'champ', c.champ, 'valeur', c.valeur, 'role', c.role, 'debut', c.debut, 'fin', c.fin,
        'declare_le', public.refuge_jour(c.declare_le), 'confirme_le', public.refuge_jour(c.confirme_le),
        'validite_jours', c.validite_jours) order by c.declare_le desc, c.id), '[]'::jsonb)
    from (
      -- Deux bornes séparées : des propositions en nombre ne chassent jamais une déclaration publiée.
      (select d.* from public.refuge_declarations as d
        where d.structure = p_structure and d.etat = 'publiee' and (d.fin is null or d.fin >= public.refuge_aujourdhui())
        order by d.declare_le desc
        limit 200)
      union all
      (select d.* from public.refuge_declarations as d
        where d.structure = p_structure and d.etat = 'en_attente' and (v_tout or d.auteur = v_user)
        order by d.declare_le
        limit 200)
    ) as c
  );
end;
$$;

create or replace function public.refuge_declarer(
  p_structure text, p_champ text, p_valeur text, p_debut date, p_fin date default null, p_validite integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  h public.refuge_habilitations := public.refuge_habilitation(p_structure);
  v_jour date := public.refuge_aujourdhui();
  v_max integer := public.refuge_validite(p_champ);
  v_valeur text := p_valeur;
  v_etat text;
  v_id uuid;
begin
  if h.id is null then
    raise exception using errcode = '42501', message = 'refuge_non_habilite';
  end if;
  if v_max is null then
    raise exception using errcode = '22023', message = 'champ_invalide';
  end if;
  if p_champ in ('restrictions', 'information') then
    v_valeur := regexp_replace(p_valeur, '^\s+|\s+$', '', 'g');
  end if;
  if not public.refuge_valeur_valide(p_champ, v_valeur) then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;
  if p_debut is null or p_debut < v_jour - 1 or p_debut > v_jour + 550
     or p_fin is not null and (p_fin < p_debut or p_fin < v_jour or p_fin > v_jour + 550) then
    raise exception using errcode = '22023', message = 'periode_invalide';
  end if;
  if p_validite < 1 or p_validite > v_max then
    raise exception using errcode = '22023', message = 'validite_invalide';
  end if;

  perform public.refuge_limiter();
  perform public.refuge_verrou_champ(p_structure, p_champ);
  v_etat := case when h.publication_directe and h.role <> 'contributeur' then 'publiee' else 'en_attente' end;
  insert into public.refuge_declarations (structure, champ, valeur, debut, fin, validite_jours, role, auteur, etat)
  values (p_structure, p_champ, v_valeur, p_debut, p_fin, coalesce(p_validite, v_max), h.role, v_user, 'en_attente')
  returning id into v_id;
  perform public.refuge_noter('declaration_ajoutee', p_structure, p_champ, v_valeur, null,
    jsonb_build_object('declaration', v_id, 'etat', v_etat, 'debut', p_debut, 'fin', p_fin, 'role', h.role));
  -- Remplacer avant de publier : l'index unique n'admet qu'une publication de même début.
  if v_etat = 'publiee' then
    perform public.refuge_remplacer(v_id, true);
    update public.refuge_declarations set etat = 'publiee' where id = v_id;
    perform public.refuge_plafonner(p_structure, p_champ);
  elsif (select count(*) from public.refuge_declarations as x
      where x.auteur = v_user and x.structure = p_structure and x.etat = 'en_attente') > 10 then
    raise exception using errcode = 'P0001', message = 'refuge_trop';
  end if;
  return jsonb_build_object('id', v_id, 'etat', v_etat);
end;
$$;

-- « Toujours vrai ». Une déclaration absente et une déclaration d'un autre refuge donnent la même réponse.
create or replace function public.refuge_confirmer(p_declaration uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.refuge_declarations;
  h public.refuge_habilitations;
begin
  perform public.refuge_exiger_compte();
  h := public.refuge_habilitation((select x.structure from public.refuge_declarations as x where x.id = p_declaration));
  perform public.refuge_verrou_compte();
  select * into d from public.refuge_declarations as x where x.id = p_declaration for update;
  if h.id is null or not h.publication_directe then
    raise exception using errcode = '42501', message = 'refuge_non_habilite';
  end if;
  if d.etat <> 'publiee' then
    raise exception using errcode = 'P0001', message = 'declaration_close';
  end if;
  if d.fin < public.refuge_aujourdhui() then
    raise exception using errcode = 'P0001', message = 'perimee';
  end if;
  perform public.refuge_limiter();
  update public.refuge_declarations set confirme_le = clock_timestamp() where id = d.id;
  perform public.refuge_noter('declaration_confirmee', d.structure, d.champ, d.valeur, null, jsonb_build_object('declaration', d.id));
end;
$$;

create or replace function public.refuge_retirer_declaration(p_declaration uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := public.refuge_exiger_compte();
  v_admin boolean := public.refuge_est_administrateur();
  d public.refuge_declarations;
  h public.refuge_habilitations;
begin
  h := public.refuge_habilitation((select x.structure from public.refuge_declarations as x where x.id = p_declaration));
  perform public.refuge_verrou_compte();
  select * into d from public.refuge_declarations as x where x.id = p_declaration for update;
  if d.id is null or not (v_admin
      or h.id is not null and (h.publication_directe or coalesce(d.auteur = v_user and d.etat = 'en_attente', false))) then
    raise exception using errcode = '42501', message = 'refuge_non_habilite';
  end if;
  if d.etat not in ('en_attente', 'publiee') then
    raise exception using errcode = 'P0001', message = 'declaration_close';
  end if;
  if not v_admin then
    perform public.refuge_limiter();
  end if;
  update public.refuge_declarations set etat = 'retiree' where id = d.id;
  perform public.refuge_noter('declaration_retiree', d.structure, d.champ, d.valeur, null, jsonb_build_object('declaration', d.id));
end;
$$;

create or replace function public.refuge_admin_accorder(
  p_email text, p_role text, p_structures text[], p_publication_directe boolean default null, p_expire_le date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.refuge_exiger_admin();
  v_comptes uuid[];
  v_user uuid;
  v_directe boolean;
  v_structure text;
  h public.refuge_habilitations;
  v_id uuid;
  v_accordees integer := 0;
begin
  if p_role is null or p_role not in ('gestionnaire', 'gardien', 'contributeur') then
    raise exception using errcode = '22023', message = 'role_invalide';
  end if;
  if coalesce(cardinality(p_structures), 0) not between 1 and 50
     or exists (select 1 from unnest(p_structures) as s where s is null or s !~ '^r[0-9a-f]{12}$') then
    raise exception using errcode = '22023', message = 'structure_invalide';
  end if;
  if p_expire_le < public.refuge_aujourdhui() then
    raise exception using errcode = '22023', message = 'periode_invalide';
  end if;
  select array_agg(u.id) into v_comptes from auth.users as u
    where lower(u.email) = lower(btrim(p_email)) and u.email_confirmed_at is not null;
  -- Deux comptes à la même adresse (connexion d'entreprise) : on ne devine pas lequel.
  if coalesce(cardinality(v_comptes), 0) <> 1 then
    raise exception using errcode = 'P0001', message = 'compte_introuvable';
  end if;
  v_user := v_comptes[1];
  v_directe := p_role <> 'contributeur' and coalesce(p_publication_directe, true);

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 5));
  for v_structure in select distinct s from unnest(p_structures) as s order by s loop
    select * into h from public.refuge_habilitations as r
      where r.user_id = v_user and r.structure = v_structure and r.retiree_le is null
      for update;
    if h.id is not null then
      if h.role = p_role and h.publication_directe = v_directe and h.expire_le is not distinct from p_expire_le then
        continue;
      end if;
      update public.refuge_habilitations set retiree_le = clock_timestamp(), retiree_par = v_admin where id = h.id;
      perform public.refuge_noter('habilitation_retiree', v_structure, null, h.role, v_user, jsonb_build_object('habilitation', h.id));
    end if;
    insert into public.refuge_habilitations (user_id, role, structure, publication_directe, expire_le, accordee_par)
    values (v_user, p_role, v_structure, v_directe, p_expire_le, v_admin)
    returning id into v_id;
    perform public.refuge_noter('habilitation_accordee', v_structure, null, p_role, v_user,
      jsonb_build_object('habilitation', v_id, 'publication_directe', v_directe, 'expire_le', p_expire_le));
    v_accordees := v_accordees + 1;
  end loop;
  return jsonb_build_object('accordees', v_accordees);
end;
$$;

-- Dernière reconfirmation encore valable d'une déclaration, lue au journal : de ce compte, ou de tous.
create or replace function public.refuge_reconfirmee_le(p_declaration uuid, p_compte uuid default null)
returns timestamptz
language sql
volatile
set search_path = ''
as $$
  select max(j.le) from public.refuge_journal as j
    where j.action = 'declaration_confirmee' and j.detail ->> 'declaration' = p_declaration::text
      and j.structure = (select x.structure from public.refuge_declarations as x where x.id = p_declaration)
      and (p_compte is null or j.acteur = p_compte)
      and not exists (select 1 from public.refuge_journal as r
        where r.structure = j.structure and r.action = 'confirmation_retiree' and r.detail -> 'confirmations' @> to_jsonb(j.id));
$$;

-- Coupe l'accès aussitôt. Les propositions en attente tombent toujours ; les publiées, seulement sur demande. Ses
-- reconfirmations des déclarations d'un autre tombent alors aussi : la date revient à la dernière reconfirmation d'un
-- compte dont elles valent encore, lue au journal, sinon au jour de la déclaration.
create or replace function public.refuge_admin_retirer(p_habilitation uuid, p_retirer_declarations boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.refuge_exiger_admin();
  h public.refuge_habilitations;
  d record;
  v_champ text;
  v_retirees integer := 0;
begin
  update public.refuge_habilitations set retiree_le = clock_timestamp(), retiree_par = v_admin
    where id = p_habilitation and retiree_le is null
    returning * into h;
  if h.id is null then
    raise exception using errcode = 'P0001', message = 'habilitation_introuvable';
  end if;
  perform public.refuge_noter('habilitation_retiree', h.structure, null, h.role, h.user_id, jsonb_build_object('habilitation', h.id));
  for v_champ in
    select distinct x.champ from public.refuge_declarations as x
      where x.structure = h.structure and x.etat in ('en_attente', 'publiee')
        and (x.auteur = h.user_id
          or coalesce(p_retirer_declarations, false) and public.refuge_reconfirmee_le(x.id, h.user_id) is not null)
      order by x.champ
  loop
    perform public.refuge_verrou_champ(h.structure, v_champ);
  end loop;
  for d in
    update public.refuge_declarations as x set etat = 'retiree'
      where x.auteur = h.user_id and x.structure = h.structure
        and (x.etat = 'en_attente' or coalesce(p_retirer_declarations, false) and x.etat = 'publiee')
      returning x.id, x.champ, x.valeur
  loop
    perform public.refuge_noter('declaration_retiree', h.structure, d.champ, d.valeur, null, jsonb_build_object('declaration', d.id));
    v_retirees := v_retirees + 1;
  end loop;
  if coalesce(p_retirer_declarations, false) then
    -- Verrouillées avant le calcul : une reconfirmation d'un autre, passée entre-temps, compte.
    for d in
      select y.id, y.champ, y.valeur, y.declare_le from public.refuge_declarations as y
        where y.structure = h.structure and y.etat = 'publiee' and public.refuge_reconfirmee_le(y.id, h.user_id) is not null
        order by y.id
        for update
    loop
      -- Notée même si la date ne bouge pas : sinon elle reviendrait au retrait du compte qui a reconfirmé après.
      -- Les lignes annulées sont désignées par leur numéro : le compte, lui, peut être supprimé plus tard.
      perform public.refuge_noter('confirmation_retiree', h.structure, d.champ, d.valeur, h.user_id, jsonb_build_object(
        'declaration', d.id,
        'confirmations', (select jsonb_agg(j.id) from public.refuge_journal as j
          where j.structure = h.structure and j.action = 'declaration_confirmee' and j.acteur = h.user_id
            and j.detail ->> 'declaration' = d.id::text)));
      update public.refuge_declarations as x
        set confirme_le = least(x.confirme_le, greatest(d.declare_le, public.refuge_reconfirmee_le(d.id)))
        where x.id = d.id;
    end loop;
  end if;
  return jsonb_build_object('retirees', v_retirees);
end;
$$;

create or replace function public.refuge_admin_habilitations()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refuge_exiger_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'adresse', c.email, 'structure', c.structure, 'role', c.role,
        'publication_directe', c.publication_directe, 'expire_le', c.expire_le,
        'accordee_le', public.refuge_jour(c.accordee_le)) order by c.accordee_le desc, c.id), '[]'::jsonb)
    from (
      select h.*, u.email from public.refuge_habilitations as h join auth.users as u on u.id = h.user_id
      where h.retiree_le is null
      order by h.accordee_le desc
      limit 500
    ) as c
  );
end;
$$;

-- Accepter demande que l'auteur soit encore habilité sur ce refuge. « Plus récente » ne compare que des
-- déclarations de même nature : entre fermetures datées, à même début ; entre les autres, quel que soit le début
-- si la plus récente n'est pas finie.
create or replace function public.refuge_admin_decider(p_declaration uuid, p_accepter boolean, p_motif text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.refuge_declarations;
  v_motif text := nullif(regexp_replace(p_motif, '^\s+|\s+$', '', 'g'), '');
  v_ferme boolean;
begin
  perform public.refuge_exiger_admin();
  if p_accepter is null or v_motif is not null and not public.refuge_valeur_valide('information', v_motif) then
    raise exception using errcode = '22023', message = 'valeur_invalide';
  end if;
  select * into d from public.refuge_declarations as x where x.id = p_declaration;
  if p_accepter and d.etat = 'en_attente' then
    perform 1 from public.refuge_habilitations as r
      where r.user_id = d.auteur and r.structure = d.structure and r.retiree_le is null
        and (r.expire_le is null or r.expire_le >= public.refuge_aujourdhui())
      for share;
    if not found then
      raise exception using errcode = 'P0001', message = 'habilitation_introuvable';
    end if;
    perform public.refuge_verrou_champ(d.structure, d.champ);
  end if;
  select * into d from public.refuge_declarations as x where x.id = p_declaration and x.etat = 'en_attente' for update;
  if d.id is null then
    raise exception using errcode = 'P0001', message = 'declaration_introuvable';
  end if;

  if p_accepter then
    if d.fin < public.refuge_aujourdhui() then
      raise exception using errcode = 'P0001', message = 'perimee';
    end if;
    v_ferme := d.fin is not null and public.refuge_restrictive(d.champ, d.valeur);
    if d.champ not in ('restrictions', 'information') and exists (select 1 from public.refuge_declarations as x
        where x.structure = d.structure and x.champ = d.champ and x.etat = 'publiee' and x.declare_le >= d.declare_le
          and (x.fin is not null and public.refuge_restrictive(x.champ, x.valeur)) = v_ferme
          -- Même début : l'index unique refuserait la publication, même si l'autre est déjà finie.
          and (x.debut = d.debut or not v_ferme and (x.fin is null or x.fin >= public.refuge_aujourdhui()))) then
      raise exception using errcode = 'P0001', message = 'plus_recente';
    end if;
    -- Remplacer avant de publier : l'index unique n'admet qu'une publication de même début.
    perform public.refuge_remplacer(d.id, false);
    update public.refuge_declarations set etat = 'publiee' where id = d.id;
    perform public.refuge_plafonner(d.structure, d.champ);
  else
    update public.refuge_declarations set etat = 'refusee' where id = d.id;
  end if;
  perform public.refuge_noter(case when p_accepter then 'declaration_acceptee' else 'declaration_refusee' end,
    d.structure, d.champ, d.valeur, d.auteur, jsonb_build_object('declaration', d.id, 'motif', v_motif));
end;
$$;

-- « En attente » et « périmées » : la plus ancienne d'abord, pour que rien ne reste noyé. « Toutes » : l'inverse.
create or replace function public.refuge_admin_declarations(p_filtre text default 'en_attente')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.refuge_exiger_admin();
begin
  if p_filtre is null or p_filtre not in ('en_attente', 'perimees', 'toutes') then
    raise exception using errcode = '22023', message = 'filtre_invalide';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'etat', c.etat, 'adresse', c.email,
        'structure', c.structure, 'champ', c.champ, 'valeur', c.valeur, 'role', c.role, 'debut', c.debut, 'fin', c.fin,
        'declare_le', public.refuge_jour(c.declare_le), 'confirme_le', public.refuge_jour(c.confirme_le),
        'validite_jours', c.validite_jours)
        order by case when p_filtre = 'toutes' then c.declare_le end desc, c.declare_le, c.id), '[]'::jsonb)
    from (
      select d.*, u.email from public.refuge_declarations as d left join auth.users as u on u.id = d.auteur
      where case p_filtre
          when 'en_attente' then d.etat = 'en_attente'
          when 'perimees' then d.etat = 'publiee' and (d.fin is null or d.fin >= public.refuge_aujourdhui())
            and public.refuge_aujourdhui() - public.refuge_jour(d.confirme_le) > d.validite_jours
          else true
        end
      order by case when p_filtre = 'toutes' then d.declare_le end desc, d.declare_le
      limit 200
    ) as c
  );
end;
$$;

-- 50 lignes, de la plus récente à la plus ancienne ; `p_avant` : identifiant de la dernière ligne déjà lue.
create or replace function public.refuge_admin_journal(p_structure text default null, p_avant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.refuge_exiger_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'le', c.le, 'action', c.action, 'structure', c.structure, 'champ', c.champ, 'valeur', c.valeur,
        'detail', c.detail, 'acteur_adresse', c.acteur_adresse, 'cible_adresse', c.cible_adresse) order by c.id desc), '[]'::jsonb)
    from (
      select j.*, a.email as acteur_adresse, b.email as cible_adresse
      from public.refuge_journal as j
      left join auth.users as a on a.id = j.acteur
      left join auth.users as b on b.id = j.cible
      where (p_structure is null or j.structure = p_structure) and (p_avant is null or j.id < p_avant)
      order by j.id desc
      limit 50
    ) as c
  );
end;
$$;

revoke execute on function public.refuge_journal_fige() from public, anon, authenticated;
revoke execute on function public.refuge_validite(text) from public, anon, authenticated;
revoke execute on function public.refuge_valeur_valide(text, text) from public, anon, authenticated;
revoke execute on function public.refuge_restrictive(text, text) from public, anon, authenticated;
revoke execute on function public.refuge_aujourdhui() from public, anon, authenticated;
revoke execute on function public.refuge_jour(timestamptz) from public, anon, authenticated;
revoke execute on function public.refuge_est_administrateur() from public, anon, authenticated;
revoke execute on function public.refuge_exiger_compte() from public, anon, authenticated;
revoke execute on function public.refuge_exiger_admin() from public, anon, authenticated;
revoke execute on function public.refuge_habilitation(text) from public, anon, authenticated;
revoke execute on function public.refuge_noter(text, text, text, text, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.refuge_verrou_compte() from public, anon, authenticated;
revoke execute on function public.refuge_verrou_champ(text, text) from public, anon, authenticated;
revoke execute on function public.refuge_limiter() from public, anon, authenticated;
revoke execute on function public.refuge_plafonner(text, text) from public, anon, authenticated;
revoke execute on function public.refuge_remplacer(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.refuge_reconfirmee_le(uuid, uuid) from public, anon, authenticated;

revoke execute on function public.refuge_declarations_publiques(text[]) from public, anon, authenticated;
revoke execute on function public.refuge_mon_espace() from public, anon, authenticated;
revoke execute on function public.refuge_mes_declarations(text) from public, anon, authenticated;
revoke execute on function public.refuge_declarer(text, text, text, date, date, integer) from public, anon, authenticated;
revoke execute on function public.refuge_confirmer(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_retirer_declaration(uuid) from public, anon, authenticated;
revoke execute on function public.refuge_admin_accorder(text, text, text[], boolean, date) from public, anon, authenticated;
revoke execute on function public.refuge_admin_retirer(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.refuge_admin_habilitations() from public, anon, authenticated;
revoke execute on function public.refuge_admin_decider(uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.refuge_admin_declarations(text) from public, anon, authenticated;
revoke execute on function public.refuge_admin_journal(text, bigint) from public, anon, authenticated;

grant execute on function public.refuge_declarations_publiques(text[]) to anon, authenticated;
grant execute on function public.refuge_mon_espace() to authenticated;
grant execute on function public.refuge_mes_declarations(text) to authenticated;
grant execute on function public.refuge_declarer(text, text, text, date, date, integer) to authenticated;
grant execute on function public.refuge_confirmer(uuid) to authenticated;
grant execute on function public.refuge_retirer_declaration(uuid) to authenticated;
grant execute on function public.refuge_admin_accorder(text, text, text[], boolean, date) to authenticated;
grant execute on function public.refuge_admin_retirer(uuid, boolean) to authenticated;
grant execute on function public.refuge_admin_habilitations() to authenticated;
grant execute on function public.refuge_admin_decider(uuid, boolean, text) to authenticated;
grant execute on function public.refuge_admin_declarations(text) to authenticated;
grant execute on function public.refuge_admin_journal(text, bigint) to authenticated;
