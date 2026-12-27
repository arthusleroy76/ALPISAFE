-- Contrôle après les cinq migrations de supabase/migrations/. Lecture seule : rien n'est créé ni modifié.
--
-- Comment l'utiliser : tableau de bord Supabase -> SQL Editor -> coller tout ce fichier -> Run.
--
-- Comment lire le tableau :
--   * regarde d'abord la dernière ligne, « Bilan » ;
--   * OK : ce qui est trouvé correspond à ce que les migrations posent ;
--   * À CORRIGER : écart avec les migrations. Ces lignes sont en tête. Relance les cinq fichiers dans l'ordre
--     du nom, puis ce contrôle ;
--   * À REGARDER : une chose que les migrations ne connaissent pas, souvent posée par Supabase ou à la main.
--
-- Ce contrôle ne voit pas tout : ni les réglages de Authentication, ni le contenu des règles d'une politique,
-- ni le corps des fonctions (sauf le mot de passe redemandé avant une suppression de compte).

with
tables_attendues(nom, droits_authenticated, politiques) as (
  values
    ('sorties', 'DELETE, INSERT, SELECT, UPDATE',
      'sorties_delete_own pour authenticated ; sorties_insert_own pour authenticated ; sorties_select_own pour authenticated ; sorties_update_own pour authenticated'),
    ('partages', 'DELETE, SELECT',
      'partages_fonctions pour postgres ; partages_proprietaire_lecture pour authenticated ; partages_proprietaire_suppression pour authenticated'),
    ('positions_partagees', 'aucun', 'positions_fonctions pour postgres'),
    ('refuge_administrateurs', 'aucun', 'refuge_administrateurs_fonctions pour postgres'),
    ('refuge_habilitations', 'aucun', 'refuge_habilitations_fonctions pour postgres'),
    ('refuge_declarations', 'aucun', 'refuge_declarations_fonctions pour postgres'),
    ('refuge_journal', 'aucun', 'refuge_journal_fonctions pour postgres')
),
-- proprietaire : la fonction s'exécute avec les droits de son propriétaire (security definer).
fonctions_attendues(signature, proprietaire, anon, compte) as (
  values
    ('voir_partage(text)', true, true, true),
    ('refuge_declarations_publiques(text[])', true, true, true),
    ('supprimer_mon_compte()', true, false, true),
    ('creer_partage(text,integer,text,text)', true, false, true),
    ('envoyer_positions(uuid,jsonb)', true, false, true),
    ('changer_etat_partage(uuid,text)', true, false, true),
    ('refuge_mon_espace()', true, false, true),
    ('refuge_mes_declarations(text)', true, false, true),
    ('refuge_declarer(text,text,text,date,date,integer)', true, false, true),
    ('refuge_confirmer(uuid)', true, false, true),
    ('refuge_retirer_declaration(uuid)', true, false, true),
    ('refuge_admin_accorder(text,text,text[],boolean,date)', true, false, true),
    ('refuge_admin_retirer(uuid,boolean)', true, false, true),
    ('refuge_admin_habilitations()', true, false, true),
    ('refuge_admin_decider(uuid,boolean,text)', true, false, true),
    ('refuge_admin_declarations(text)', true, false, true),
    ('refuge_admin_journal(text,bigint)', true, false, true),
    ('purger_partages_expires()', true, false, false),
    ('refuge_journal_fige()', true, false, false),
    ('sorties_verifier_limite()', false, false, false),
    ('sorties_poser_mise_a_jour()', false, false, false),
    ('refuge_validite(text)', false, false, false),
    ('refuge_valeur_valide(text,text)', false, false, false),
    ('refuge_restrictive(text,text)', false, false, false),
    ('refuge_aujourdhui()', false, false, false),
    ('refuge_jour(timestamp with time zone)', false, false, false),
    ('refuge_est_administrateur()', false, false, false),
    ('refuge_exiger_compte()', false, false, false),
    ('refuge_exiger_admin()', false, false, false),
    ('refuge_habilitation(text)', false, false, false),
    ('refuge_noter(text,text,text,text,uuid,jsonb)', false, false, false),
    ('refuge_verrou_compte()', false, false, false),
    ('refuge_verrou_champ(text,text)', false, false, false),
    ('refuge_limiter()', false, false, false),
    ('refuge_plafonner(text,text)', false, false, false),
    ('refuge_remplacer(uuid,boolean)', false, false, false)
),
declencheurs_attendus(nom, table_nom, fonction) as (
  values
    ('sorties_limite_avant_insertion', 'sorties', 'sorties_verifier_limite()'),
    ('sorties_mise_a_jour_avant_modification', 'sorties', 'sorties_poser_mise_a_jour()'),
    ('refuge_journal_lignes_figees', 'refuge_journal', 'refuge_journal_fige()'),
    ('refuge_journal_sans_vidage', 'refuge_journal', 'refuge_journal_fige()')
),
tables_vues as (
  select t.*, c.oid, c.relrowsecurity, c.relforcerowsecurity
  from tables_attendues as t
  left join pg_class as c on c.oid = to_regclass('public.' || t.nom)
),
droits as (
  select t.nom, r.role,
    case when r.role = 'anon' then 'aucun' else t.droits_authenticated end as attendu,
    case when t.oid is null then 'table absente' else coalesce((
      select string_agg(d.droit, ', ' order by d.droit)
      from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) as d(droit)
      where case when d.droit in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES')
        -- Compte aussi un droit donné sur une seule colonne.
        then has_any_column_privilege(r.role, t.oid, d.droit)
        else has_table_privilege(r.role, t.oid, d.droit) end
    ), 'aucun') end as trouve
  from tables_vues as t
  cross join (values ('anon'), ('authenticated')) as r(role)
),
fonctions_vues as (
  select f.*, p.oid, p.prosecdef,
    coalesce(p.proconfig @> array['search_path=""'], false) as chemin_vide,
    has_function_privilege('anon', p.oid, 'execute') as anon_reel,
    has_function_privilege('authenticated', p.oid, 'execute') as compte_reel
  from fonctions_attendues as f
  left join pg_proc as p on p.oid = to_regprocedure('public.' || f.signature)
),
fonctions_decrites as (
  select signature,
    concat_ws(' ; ',
      case when proprietaire then 'droits du propriétaire' else 'droits de l''appelant' end,
      'chemin de recherche vide',
      case when anon then 'appelable sans compte et avec' when compte then 'appelable avec un compte' else 'appelable par aucun visiteur' end) as attendu,
    case when oid is null then 'fonction absente' else concat_ws(' ; ',
      case when prosecdef then 'droits du propriétaire' else 'droits de l''appelant' end,
      case when chemin_vide then 'chemin de recherche vide' else 'chemin de recherche NON vide' end,
      case when anon_reel and compte_reel then 'appelable sans compte et avec'
        when anon_reel then 'appelable sans compte'
        when compte_reel then 'appelable avec un compte'
        else 'appelable par aucun visiteur' end) end as trouve
  from fonctions_vues
),
fonctions_inconnues as (
  select string_agg(p.oid::regprocedure::text, ', ' order by p.proname) as noms
  from pg_proc as p
  where p.pronamespace = to_regnamespace('public')
    and p.proname <> 'alpisafe_projet_de_test'
    and not exists (select 1 from fonctions_vues as f where f.oid = p.oid)
    and not exists (select 1 from pg_depend as d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
),
-- query_to_xml ne lit cron.job qu'à l'exécution : la requête passe même sans le schéma cron.
tache as (
  select case when to_regclass('cron.job') is null then 'pg_cron absent' else coalesce((xpath('/row/horaire/text()', query_to_xml(
    $q$select string_agg(schedule || case when active then '' else ' (désactivée)' end, ', ') as horaire
       from cron.job where jobname = 'purger-partages-expires'$q$, false, true, '')))[1]::text, 'tâche absente') end as trouve
),
constats(rang, controle, attendu, trouve, ecart) as (
  select 1, format('Table %s : sécurité par ligne', nom), 'activée et forcée',
    case when oid is null then 'table absente'
      when relrowsecurity and relforcerowsecurity then 'activée et forcée'
      when relrowsecurity then 'activée, non forcée'
      else 'désactivée' end, 'À CORRIGER'
  from tables_vues
  union all
  select 2, format('Table %s : droits de %s', nom, role), attendu, trouve, 'À CORRIGER' from droits
  union all
  select 3, format('Table %s : politiques', t.nom), t.politiques,
    coalesce((select string_agg(p.policyname || ' pour ' || array_to_string(p.roles, ', '), ' ; ' order by p.policyname)
      from pg_policies as p where p.schemaname = 'public' and p.tablename = t.nom), 'aucune'), 'À CORRIGER'
  from tables_attendues as t
  union all
  select 4, 'Fonction public.' || signature, attendu, trouve, 'À CORRIGER' from fonctions_decrites
  union all
  select 5, format('Déclencheur %s (table %s)', d.nom, d.table_nom), 'actif',
    case when t.oid is null then 'absent'
      when t.tgfoid is distinct from to_regprocedure('public.' || d.fonction)::oid then 'relié à une autre fonction'
      when t.tgenabled in ('O', 'A') then 'actif'
      else 'désactivé' end, 'À CORRIGER'
  from declencheurs_attendus as d
  left join pg_trigger as t on t.tgname = d.nom and t.tgrelid = to_regclass('public.' || d.table_nom)
  union all
  select 6, format('Schéma public : accès de %s', role), 'oui',
    case when has_schema_privilege(role, 'public', 'usage') then 'oui' else 'non' end, 'À CORRIGER'
  from (values ('anon'), ('authenticated')) as r(role)
  union all
  select 7, 'Compteur du journal (refuge_journal_id_seq) : droits des visiteurs', 'aucun',
    case when to_regclass('public.refuge_journal_id_seq') is null then 'compteur absent'
      when has_sequence_privilege('anon', to_regclass('public.refuge_journal_id_seq'), 'usage, select, update')
        or has_sequence_privilege('authenticated', to_regclass('public.refuge_journal_id_seq'), 'usage, select, update')
      then 'droits donnés'
      else 'aucun' end, 'À CORRIGER'
  union all
  select 8, 'Suppression de compte : mot de passe redemandé', 'oui',
    case when exists (select 1 from pg_proc as p where p.oid = to_regprocedure('public.supprimer_mon_compte()')
      and p.prosrc like '%mot_de_passe_requis%') then 'oui' else 'non' end, 'À CORRIGER'
  union all
  select 9, 'Purge horaire des partages expirés', '0 * * * *', trouve, 'À CORRIGER' from tache
  union all
  select 10, 'Fonctions hors migrations', 'aucune', coalesce(noms, 'aucune'), 'À REGARDER' from fonctions_inconnues
),
lignes as (
  select rang, controle, attendu, trouve,
    case when trouve = attendu then 'OK' else ecart end as resultat
  from constats
  union all
  -- Information seulement : jamais un défaut.
  select 11, 'Marque du projet de test', 'présente dans le projet de test, absente ailleurs',
    case when to_regprocedure('public.alpisafe_projet_de_test()') is null then 'absente' else 'présente' end, 'OK'
),
bilan as (
  select count(*) filter (where resultat = 'À CORRIGER') as a_corriger,
    count(*) filter (where resultat = 'À REGARDER') as a_regarder
  from lignes
)
select controle, attendu, trouve, resultat
from (
  select rang, controle, attendu, trouve, resultat,
    case resultat when 'À CORRIGER' then 1 when 'À REGARDER' then 2 else 3 end as ordre
  from lignes
  union all
  select 0, 'Bilan', '0 à corriger, 0 à regarder', format('%s à corriger, %s à regarder', a_corriger, a_regarder),
    case when a_corriger > 0 then 'À CORRIGER' when a_regarder > 0 then 'À REGARDER' else 'OK' end, 4
  from bilan
) as tout
order by ordre, rang, controle;
