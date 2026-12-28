-- Contrôle après les six migrations de supabase/migrations/. Lecture seule : rien n'est créé ni modifié.
--
-- Comment l'utiliser : tableau de bord Supabase -> SQL Editor -> coller tout ce fichier -> Run.
--
-- Comment lire le tableau :
--   * regarde d'abord la dernière ligne, « Bilan » ;
--   * OK : ce qui est trouvé correspond à ce que les migrations posent ;
--   * À CORRIGER : écart avec les migrations. Ces lignes sont en tête. Au premier passage, l'écart peut venir de
--     la version de PostgreSQL. Ne rejoue rien, ne supprime rien : copie le tableau et montre-le à Claude ;
--   * À REGARDER : une chose que les migrations ne connaissent pas, souvent posée par Supabase ou à la main.
--
-- Ce contrôle ne voit pas tout : ni les réglages de Authentication, ni les autres schémas que public, ni le corps
-- des fonctions (sauf le mot de passe redemandé avant une suppression de compte).
--
-- Colonnes, contraintes et index sont comparés par une empreinte de leur définition : le tableau nomme la table
-- qui diffère, pas le détail. Les empreintes viennent de la base d'essai du dépôt (PostgreSQL 19). Elles n'ont pas
-- été comparées à la version de Supabase, qui peut écrire une définition autrement.

with
tables_attendues(nom, droits_authenticated, colonnes, contraintes, index_) as (
  values
    ('sorties', 'DELETE, INSERT, SELECT, UPDATE', 'c0111e5cc80318d97d89962a0130db05', 'c5f9700e46784da5464c6a7d0e64ed6a', 'bf7ea5b6ab151425a783e32107602d8d'),
    ('partages', 'DELETE, SELECT', 'dbff8632e857e26e085767df787da1d1', 'c9b47a2c981b158c8bded4661bae2310', '56b5bb517fb62e95638411d7e2f3c873'),
    ('positions_partagees', 'aucun', 'dad9eaacb8de5ab1e12cee144905b143', 'a1b8ec1e77d56589206bc3f93311dee6', 'ac84689ae4416c7c5c6659c515e034e8'),
    ('refuge_administrateurs', 'aucun', '4a39c23fc88e18c8bfe531c7f98ff572', '0589b1c965746153c8c894474578cf14', '9260409cf5fc4abcb2a62752464baccc'),
    ('refuge_habilitations', 'aucun', 'a087ec203c0fa19c5eabbd6580b1bc7d', 'f050c14b09a2d39be1f8bf73e7d40689', '67f43662494975229c8135bbe9cccb12'),
    ('refuge_declarations', 'aucun', '1dd1508bd1da3da229383f2de3ed183a', '261c878bc9e08b2e86e69cbe8572d0d6', 'e67c497e09a18ce1a343bd15ff7219af'),
    ('refuge_journal', 'aucun', 'b6e4c41b51bad598ec3410c840034f47', '38646ebee2663162c5b17a3c177e43a3', 'f191e586538485d0712081b1628639d1'),
    ('refuge_demandes', 'aucun', 'd8bc49bc71343bf8e77035226d2e44fe', 'cbbfcd381fbc5caa3dceb2acc9b9277a', 'c01508c7973864503086636447e628f4')
),
-- lignes_visees : la condition « using ». lignes_ecrites : la condition « with check ».
politiques_attendues(table_nom, nom, role, commande, lignes_visees, lignes_ecrites) as (
  values
    ('sorties', 'sorties_select_own', 'authenticated', 'SELECT', '(( SELECT auth.uid() AS uid) = user_id)', null),
    ('sorties', 'sorties_insert_own', 'authenticated', 'INSERT', null, '(( SELECT auth.uid() AS uid) = user_id)'),
    ('sorties', 'sorties_update_own', 'authenticated', 'UPDATE', '(( SELECT auth.uid() AS uid) = user_id)', '(( SELECT auth.uid() AS uid) = user_id)'),
    ('sorties', 'sorties_delete_own', 'authenticated', 'DELETE', '(( SELECT auth.uid() AS uid) = user_id)', null),
    ('partages', 'partages_proprietaire_lecture', 'authenticated', 'SELECT', '(( SELECT auth.uid() AS uid) = user_id)', null),
    ('partages', 'partages_proprietaire_suppression', 'authenticated', 'DELETE', '(( SELECT auth.uid() AS uid) = user_id)', null),
    ('partages', 'partages_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('positions_partagees', 'positions_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('refuge_administrateurs', 'refuge_administrateurs_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('refuge_habilitations', 'refuge_habilitations_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('refuge_declarations', 'refuge_declarations_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('refuge_journal', 'refuge_journal_fonctions', 'postgres', 'ALL', 'true', 'true'),
    ('refuge_demandes', 'refuge_demandes_fonctions', 'postgres', 'ALL', 'true', 'true')
),
politiques_decrites as (
  select origine, table_nom, string_agg(
    concat_ws(', ', nom || ' pour ' || role, commande, 'lignes visées : ' || lignes_visees, 'lignes écrites : ' || lignes_ecrites),
    ' ; ' order by nom) as texte
  from (
    select 'attendue' as origine, table_nom, nom, role, commande, lignes_visees, lignes_ecrites from politiques_attendues
    union all
    select 'trouvée', tablename, policyname, array_to_string(roles, ', '),
      cmd || case when permissive = 'PERMISSIVE' then '' else ' restrictive' end, qual, with_check
    from pg_policies where schemaname = 'public'
  ) as p
  group by origine, table_nom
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
    ('refuge_demander(text,text,text)', true, false, true),
    ('refuge_mes_demandes()', true, false, true),
    ('refuge_annuler_demande(uuid)', true, false, true),
    ('refuge_admin_demandes()', true, false, true),
    ('refuge_admin_traiter_demande(uuid,boolean,boolean,date,text)', true, false, true),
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
    ('refuge_reconfirmee_le(uuid,uuid)', false, false, false),
    ('refuge_remplacer(uuid,boolean)', false, false, false)
),
-- moment : le code pg_trigger.tgtype (avant ou après, quelles écritures, par ligne ou par requête).
declencheurs_attendus(nom, table_nom, fonction, moment) as (
  values
    ('sorties_limite_avant_insertion', 'sorties', 'sorties_verifier_limite()', 7),
    ('sorties_mise_a_jour_avant_modification', 'sorties', 'sorties_poser_mise_a_jour()', 19),
    ('refuge_journal_lignes_figees', 'refuge_journal', 'refuge_journal_fige()', 27),
    ('refuge_journal_sans_vidage', 'refuge_journal', 'refuge_journal_fige()', 34)
),
tables_vues as (
  select t.*, c.oid, c.relrowsecurity, c.relforcerowsecurity
  from tables_attendues as t
  left join pg_class as c on c.oid = to_regclass('public.' || t.nom)
),
-- Une ligne par colonne, contrainte et index. « public. » est retiré : son écriture dépend du chemin de recherche.
definitions as (
  select t.nom, 'colonnes' as sorte, concat_ws(' ', a.attname, format_type(a.atttypid, a.atttypmod),
    a.attnotnull::text, nullif(a.attidentity::text, ''), pg_get_expr(d.adbin, d.adrelid)) as texte
  from tables_vues as t
  join pg_attribute as a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
  left join pg_attrdef as d on d.adrelid = a.attrelid and d.adnum = a.attnum
  union all
  select t.nom, 'contraintes', concat_ws(' ', c.conname, pg_get_constraintdef(c.oid))
  from tables_vues as t
  -- PostgreSQL 18 range aussi les « not null » ici : ils sont déjà comptés avec les colonnes.
  join pg_constraint as c on c.conrelid = t.oid and c.contype <> 'n'
  union all
  select t.nom, 'index', concat_ws(' ', pg_get_indexdef(i.indexrelid), case when not i.indisvalid then 'non valide' end)
  from tables_vues as t
  join pg_index as i on i.indrelid = t.oid
),
empreintes as (
  select nom, sorte, md5(string_agg(replace(texte, 'public.', ''), '|' order by texte collate "C")) as empreinte
  from definitions
  group by nom, sorte
),
structure as (
  select s.sorte, string_agg(t.nom, ', ' order by t.nom) filter (where e.empreinte is distinct from s.attendue) as differentes
  from tables_vues as t
  cross join lateral (values ('colonnes', t.colonnes), ('contraintes', t.contraintes), ('index', t.index_)) as s(sorte, attendue)
  left join empreintes as e on e.nom = t.nom and e.sorte = s.sorte
  group by s.sorte
),
relations_inconnues as (
  select c.relname as nom,
    exists (
      select 1 from (values ('anon'), ('authenticated')) as r(role)
      where has_any_column_privilege(r.role, c.oid, 'select, insert, update, references')
        or has_table_privilege(r.role, c.oid, 'delete, truncate, trigger')
    ) as ouverte
  from pg_class as c
  where c.relnamespace = to_regnamespace('public')
    and c.relkind in ('r', 'p', 'v', 'm', 'f')
    and c.relname not in (select nom from tables_attendues)
    and not exists (select 1 from pg_depend as d where d.classid = 'pg_class'::regclass and d.objid = c.oid and d.deptype = 'e')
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
  select 3, format('Table %s : politiques', a.table_nom), a.texte, coalesce(t.texte, 'aucune'), 'À CORRIGER'
  from politiques_decrites as a
  left join politiques_decrites as t on t.table_nom = a.table_nom and t.origine = 'trouvée'
  where a.origine = 'attendue'
  union all
  select 3, format('%s des 8 tables', initcap(sorte)), 'conformes aux migrations',
    coalesce('différentes : ' || differentes, 'conformes aux migrations'), 'À CORRIGER'
  from structure
  union all
  select 3, 'Tables et vues hors migrations', 'aucune',
    coalesce(string_agg(nom || case when ouverte then ' (ouverte aux visiteurs)' else '' end, ', ' order by nom), 'aucune'),
    case when bool_or(ouverte) then 'À CORRIGER' else 'À REGARDER' end
  from relations_inconnues
  union all
  select 4, 'Fonction public.' || signature, attendu, trouve, 'À CORRIGER' from fonctions_decrites
  union all
  select 5, format('Déclencheur %s (table %s)', d.nom, d.table_nom), 'actif',
    case when t.oid is null then 'absent'
      when t.tgfoid is distinct from to_regprocedure('public.' || d.fonction)::oid then 'relié à une autre fonction'
      when t.tgtype <> d.moment or t.tgqual is not null or t.tgattr::text <> '' then 'moment ou condition modifiés'
      when t.tgenabled in ('O', 'A') then 'actif'
      else 'désactivé' end, 'À CORRIGER'
  from declencheurs_attendus as d
  left join pg_trigger as t on t.tgname = d.nom and t.tgrelid = to_regclass('public.' || d.table_nom)
  union all
  select 6, format('Schéma public : accès de %s', role), 'oui',
    case when has_schema_privilege(role, 'public', 'usage') then 'oui' else 'non' end, 'À CORRIGER'
  from (values ('anon'), ('authenticated')) as r(role)
  union all
  select 6, format('Schéma public : création par %s', role), 'non',
    case when has_schema_privilege(role, 'public', 'create') then 'oui' else 'non' end, 'À CORRIGER'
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
