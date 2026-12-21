# Partage de la trace en direct, solo (18/12/2026)

## Intention

Une personne connectée montre sa trace en cours à ses proches, sans que ceux-ci aient un compte, avec un lien privé qu'elle choisit de donner. Rien n'est partagé sans son geste ; elle met en pause, reprend, arrête ou révoque seule. Ce n'est ni un SOS ni une détection d'accident : un arrêt de transmission n'est jamais présenté comme un accident.

## Contraintes

- Éteint en ligne avec les comptes (`NEXT_PUBLIC_ACCOUNTS_ENABLED`). Offre Free, comptes de test seulement ; Pro et DPA avant toute donnée réelle (demandes 1.3 et 1.6).
- Le partage n'envoie que les points du suivi GPS déjà lancé explicitement (`2026-12-15-suivi-gps-local-design.md`). La géolocalisation n'est jamais demandée par le partage.
- Pas de clé `service_role`. Supabase chargé à la demande (`supabase-browser-lazy.ts`) : budget de poids inchangé.
- Pas de Realtime : les proches relisent toutes les 30 secondes.

## Choix

- **Jeton** : 32 octets tirés par `crypto.getRandomValues`, base64url (43 caractères), généré sur l'appareil. Le client envoie seulement l'empreinte SHA-256 (hex) ; le jeton clair n'est jamais stocké côté serveur. Il vit dans le **fragment** du lien (`/fr/suivi#<jeton>`) : le navigateur ne l'envoie à aucun serveur, il n'apparaît donc ni dans les journaux Vercel ni dans un en-tête `Referer`. Il est appelé par `voir_partage(jeton)` dans le corps d'une requête vers Supabase. L'appareil du propriétaire garde le jeton dans IndexedDB (même base que la trace locale, clé `partage`) pour réafficher le lien après un rechargement.
- **Empreinte dans la base** : `sha256()` natif de PostgreSQL (disponible depuis la version 11, `pg_catalog`, donc sans extension ni dépendance au `search_path` vide) appliqué à `convert_to(jeton, 'UTF8')`. Côté navigateur : `crypto.subtle.digest("SHA-256")` sur le même texte UTF-8. Les deux sont comparés dans le parcours e2e (le test calcule l'empreinte avec Node).
- **Écritures par fonctions `security definer`** (`search_path = ''`, `revoke execute` public puis `grant` ciblé) plutôt que par droits directs : le propriétaire n'a ni insertion ni modification sur `partages`, et aucun droit sur `positions_partagees`. Les contrôles (partage actif, non expiré, appartenance via `auth.uid()`, taille du lot, limite de points, transitions d'état) sont dans la fonction. Il reste en direct sur `partages` : `select` et `delete` de ses lignes seulement, par RLS.
- **Politiques pour le rôle `postgres`** (`partages_fonctions`, `positions_fonctions`) : les tables sont en `FORCE ROW LEVEL SECURITY` et les fonctions s'exécutent avec les droits de `postgres`. Je n'ai pas pu confirmer dans la documentation Supabase lue le 18/12/2026 que ce rôle contourne la RLS ; ces deux politiques réservées à `postgres` rendent la migration correcte dans les deux cas. **Constaté le 18/12/2026 dans la base** : `postgres` contourne la RLS (`rolbypassrls`) ; ces politiques sont donc une précaution, sans effet ici.
- **États** : `actif`, `pause`, `termine`, `revoque` en base ; `expire` est dérivé de `expire_le`. Un partage clos ne se rouvre jamais. `voir_partage` renvoie `inconnu` pour un jeton mal formé ou sans partage. **Expiré, révoqué, terminé et inconnu restent distincts** : le jeton fait 256 bits et n'est pas devinable, donc distinguer ces états ne révèle rien à qui n'aurait pas déjà le lien.
- **Durée** : 4 h, 12 h, 24 h, 3 jours (`check (expire_le <= cree_le + interval '3 days')` et vérification dans `creer_partage`). Jusqu'à 5 partages ouverts par compte.
- **Liens Garmin** : `livetrack.garmin.com` et `share.garmin.com` seulement, en https, sans identifiants ni port, 300 caractères au plus. Validés par `garminLink` côté client (aussi à la relecture de la réponse de `voir_partage`) et par un `check` de la table. Affichés en liens externes `rel="noopener noreferrer"` ; AlpiSafe n'en lit aucune position. Aucun accès à une API Garmin n'est supposé.
- **File d'envoi** : lue dans la trace locale, sans second stockage. Tout point mesuré après le dernier point envoyé (`sentThroughMs`, heure de mesure) reste à envoyer, par lots de 100 (200 au plus côté base), dans l'ordre, un par instant de mesure. À la reconnexion, `unique (partage_id, mesure_le)` et `on conflict do nothing` évitent tout doublon. Le dernier point affiché est le plus récent par heure de mesure : un point en retard ne le remplace pas.
- **Pause** : plus rien n'est envoyé ; à la reprise, la file repart de l'heure de la reprise, et ce qui a été mesuré pendant la pause n'est jamais partagé. À la création, la file repart de l'heure de création.
- **Arrêt et révocation** : `changer_etat_partage(..., 'termine' | 'revoque')` efface aussitôt les positions. Les deux ferment le lien ; seul le message vu par les proches diffère.
- **Conservation** : un job `pg_cron` horaire (`purger-partages-expires`, désinscrit puis recréé à chaque rejeu) appelle `purger_partages_expires()` : positions effacées dès `expire_le`, lignes de partage un jour après. La purge opportuniste reste en plus (à chaque création de partage, et pour le partage consulté dans `voir_partage`). Une position expirée n'est jamais renvoyée, même entre deux passages du job. Doc Supabase Cron lue le 18/12/2026 : `cron.schedule(nom, '0 * * * *', commande)` et `cron.unschedule` confirmés ; **ni la forme exacte de l'activation de l'extension ni la disponibilité sur l'offre Free ne figurent dans les pages lues** (`create extension if not exists pg_cron;` suit l'usage courant). **Constaté le 18/12/2026 au lancement** : l'extension est acceptée sur l'offre Free et la tâche est active. Si un autre projet la refuse, retirer le dernier bloc de la migration : la purge opportuniste fonctionne seule.
- **Limites de création** : 5 partages ouverts et 10 créations par heure et par compte (`partages_frequence`).
- **Corrections après relecture (18/12/2026)** : sur « partage inactif » à l'envoi, l'appareil relit l'état par `select` sur `partages` (RLS) et ne ferme le partage local que s'il est terminé, révoqué ou absent (une pause décidée pendant l'envoi ne le perd plus) ; clé locale `partage:<compte>` ; points à plus de 5 minutes dans le futur ou hors bornes écartés côté client ; `envoyer_positions` renvoie `{inseres, hors_fenetre}` ; la file avance sur tout le lot envoyé (insérés, doublons de reconnexion, hors fenêtre : aucun ne peut plus être accepté) ; vue des proches vidée quand le jeton change.
- **Limites** : 20 000 points par partage, 5 000 derniers points renvoyés, lot de 200, mesures datées entre `maintenant - 3 jours` et `maintenant + 5 minutes`.
- **Page des proches** `/fr/suivi` : jeton lu dans `location.hash`, `voir_partage` toutes les 30 s (arrêt des relectures dès qu'un état est définitif), carte par `MapCanvas` (trace en trait plein, dernier point distinct, aucun trait à travers une coupure de plus de 10 minutes, cadrage une seule fois). Dernier point : heure de mesure, heure de réception, âge, précision si connue. L'âge est calculé avec l'heure du serveur (`maintenant` de la réponse) corrigée du temps écoulé, pour ne pas dépendre d'une horloge d'appareil fausse. Point ancien au-delà de 15 minutes, dit sans parler d'arrêt. `noindex`, hors sitemap, `/fr/suivi` ajouté aux exclusions de `robots.txt`, `Cache-Control: no-store` et `Referrer-Policy: no-referrer` (`next.config.ts`). Comptes éteints : la page dit que le partage n'est pas disponible. Le rappel « ni SOS, ni détection d'accident » est toujours visible.
- **CSP** : inchangée. L'origine Supabase est déjà dans `connect-src` quand les comptes sont allumés ; aucun websocket (pas de Realtime).
- **Correction au passage** : `MapCanvas` ne transmettait pas `styleInput.live` à ses mises à jour de style (la trace en direct n'était dessinée qu'à la construction). Corrigé, car la page des proches en dépend ; à relire par le domaine carte.

## Documentation lue

Supabase, guide des rôles (https://supabase.com/docs/guides/database/postgres/roles), lu le 18/12/2026 : ne dit rien du contournement de la RLS par `postgres` (d'où les deux politiques ci-dessus). Fonctions `security definer`, `search_path` vide et RLS forcée : modèle des migrations du 17/12 (`sorties`, `supprimer_mon_compte`).

## Non-objectifs, restes

Partage de groupe (rejoindre une session, révoquer un seul membre), zones privées, inReach / Portal Connect (accord écrit Garmin), Realtime, notifications. Migration lancée et droits vérifiés dans Supabase le 18/12/2026. Non testé : partage complet avec un vrai compte, écran verrouillé et arrière-plan sur de vrais appareils (le navigateur peut interrompre la mesure ; l'interface le dit déjà dans le suivi local).

## Vérification

Unitaires : `tests/unit/share.test.ts` (domaine), `tests/unit/partage-migration-sql.test.ts` (relecture du SQL). Parcours : `tests/e2e/partage.spec.ts` (comptes éteints), `tests/e2e/partage-sans-camptocamp.spec.ts` (comptes allumés, Supabase factice).

## Page des proches refaite (21/12/2026)

Gabarit propre à `/fr/suivi` (plus de `TextPage` ni de nappe). Ordre : état et âge de la dernière position, coordonnées (5 décimales, précision, heure) avec copie, rappel 112, carte, liens Garmin, fréquence. Le surtitre reste neutre (« Position partagée »). Connexion perdue : la vue garde le dernier point daté ; l'âge continue de croître avec l'horloge locale depuis l'horloge du serveur lue à la dernière réponse (pas de 15 s ; la latence de la réponse n'est pas retranchée). États terminaux : ni coordonnées ni carte.
