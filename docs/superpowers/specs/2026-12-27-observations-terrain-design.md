# Observations de terrain entre partenaires de cordée (27/12/2026)

**État au 28/12/2026 : le lot 1 (carnet sur l'appareil) est en ligne, PR 136.** Ce qui a été livré, avec les libellés et les durées retenus, est dans `2026-12-27-carnet-observations-design.md`, qui fait foi pour ce lot. Les lots 2 et 3 restent une conception : aucun code, aucune migration. Avis de `mountain-expert` du 27/12/2026 intégré. `moderation-policy.md` et `confidentialite-brouillon.md` restent des brouillons non relus par un juriste.

## Intention et limites
La personne demande un système collaboratif d'observations (neige, avalanches, fissures, « woum », visibilité, vent, état de l'itinéraire), rapide sur téléphone, ouvert depuis la Météo, la page Avalanche, la synthèse de sortie et la carte. Pas de carte communautaire à part, pas de nouvel onglet.

- Jamais de degré de danger déduit, de score, de « confirmé par 3 personnes », de niveau de confiance ni de nom de victime.
- Un signalement ne se mêle jamais au bulletin officiel ni aux mesures : bloc séparé, libellé propre.
- Rien de partagé tant que les comptes sont éteints en ligne (Supabase Pro, DPA, confidentialité) et que personne ne modère.
- Pas d'alerte « nouvelle observation près du départ ». `src/features/alertes/` compare des sources publiées à la consultation ; y ajouter des signalements laisserait croire à une veille, et pousserait un contenu non vérifié. À revoir après des mois de modération réelle.

## Étapes
- **Lot 1, sans compte : un carnet sur l'appareil.** Possible et honnête à une condition : le bouton dit « Garder sur cet appareil », jamais « Envoyer », et aucun bouton d'envoi grisé. Ce n'est pas encore collaboratif : on le dit à l'écran. Pour prévenir ses partenaires, « Copier le texte » produit un résumé à coller dans leur messagerie.
- **Lots 2 et 3 : partage.** Construits éteints, essayés avec des comptes de test, allumés seulement quand la liste « Ce qui bloque » est vide.

## Parcours téléphone (5 écrans, page `/fr/observation`)
En tête de chaque écran : « Ceci n'alerte personne. Accident ou personne ensevelie : appelle le 112. » Cibles de 46 px, un choix par toucher, retour possible sans rien perdre. Un lien d'entrée passe le point dans le fragment (`#`), jamais dans l'adresse envoyée au serveur.

**1. Quand et comment.** « Quand as-tu observé ? » (maintenant, plus tôt aujourd'hui, autre date), obligatoire : c'est l'heure de l'observation, pas celle de l'envoi. « Comment ? » : « vu de près », « vu de loin », « entendu ou ressenti », obligatoire.

**2. Où.** « Touche la carte » : point obligatoire ; « Utiliser ma position » reste un geste à part, la position n'est jamais lue d'office. « Altitude (m) » obligatoire, proposée par le relief s'il la donne (à vérifier au lot 1). « Orientation de la pente » : N, NE, E, SE, S, SO, O, NO, « terrain plat », obligatoire. Le massif se déduit du point quand un contour existe (`massif-at.ts`, France) ; sinon il reste vide.

**3. Ce que tu as observé.** Chaque ligne : « oui / non / pas regardé » (par défaut « pas regardé »). Au moins un « oui » ou un « non ».

| Ligne (texte affiché) | Précisions si « oui » |
|---|---|
| « Avalanche récente » | « plaque partie, tu vois une cassure », « coulée de neige sans cohésion », « glissement de tout le manteau », « je ne sais pas » ; taille par exemples illustrés ou « je ne sais pas » ; « départ spontané », « déclenché », « je ne sais pas » |
| « Woum entendu sous tes pas » | aucune |
| « Fissures qui partent sous tes skis ou tes pieds » | aucune |
| « Neige soufflée » | « accumulations vues », « transport en cours » |
| « Neige humide » | « pluie », « boules qui roulent », « tu t'enfonces » |
| « Fissures de reptation (grandes ouvertures dans le manteau) » | aucune |
| « Neige fraîche » | centimètres, « depuis quand » |
| « Visibilité » (classe) | « bonne », « moyenne », « mauvaise » |
| « Vent ressenti » (classe) | « calme », « modéré », « fort », « très fort » |
| « Difficulté sur l'itinéraire » | « trace à faire », « portage », « verglas », « éboulement », « crue ou gué », « crevasse ouverte », « passage ou accès coupé », « fermeture affichée », « refuge inaccessible », « point d'eau à sec » |

Visibilité et vent n'ont pas de « non » : une classe ou « pas regardé ». « Plaque » désigne une avalanche partie ; la neige soufflée est une autre ligne. Les noms de classes, les exemples de taille et les difficultés repassent par `mountain-expert` avant d'être codés. Pas de hauteur de neige totale.

**4. Photos et mot (facultatif).** 3 photos au plus. « Évite les visages et les plaques d'immatriculation. La position enregistrée dans la photo est retirée. » Description, 500 caractères : « Décris ce que tu as vu. Aucun nom de personne. » Case « J'ai une formation à l'observation nivologique », affichée ensuite « formation déclarée par l'auteur ».

**5. Relire.** La carte telle qu'elle s'affichera, les incohérences, les doublons possibles, puis « Garder sur cet appareil » (lot 1) ou « Publier » (lot 2).

**Incohérences.** Heure future : refusée. Signalées sans bloquer : plus de 7 jours ; altitude à plus de 200 m du relief ; neige fraîche au-delà de 200 cm. « Avalanche : non » avec visibilité mauvaise s'affiche « rien vu, visibilité mauvaise », jamais « pas d'avalanche ».

**Hors connexion.** Brouillon gardé à chaque écran (IndexedDB, photos déjà réduites) ; la page est mise en cache par le service worker. Au lot 2, l'envoi n'est jamais automatique : au retour du réseau, « 1 observation à publier » et la personne relit puis touche « Publier ».

## Données (lot 2, style des migrations `sorties` et `partages`)
**`observations`** : `id uuid`, `user_id` (défaut `auth.uid()`, cascade), `observe_le timestamptz` (arrondi au quart d'heure), `cree_le`, `lat` et `lon numeric(7,3)` (3 décimales, environ 110 m par 80 m), `altitude_m` (pas de 50 m), `orientation`, `massif` (null permis), `mode`, `phenomenes jsonb` (≤ 4 Ko, clés et valeurs vérifiées), `description` (≤ 500), `description_validee boolean`, `formation_declaree boolean`, `meme_que uuid` (null), `etat` (`publiee`, `en_attente`, `retiree`), `motif_retrait`, `modifie_le`.
**`observation_photos`** : `id`, `observation_id` (cascade), `user_id`, `chemin`, `octets` (≤ 600 000), `etat`.
**`observation_signalements`** : `id`, `observation_id` (cascade), `user_id`, `motif` (`erreur`, `doublon`, `personne_identifiable`, `abus`, `lieu_sensible`, `autre`), `commentaire` (≤ 500), `cree_le`, `traite_le`.
**Deux tables de service** : `moderateurs` (remplie à la main en SQL par la personne) et `moderation_decisions` (qui, quand, quoi, motif), lisible des seuls modérateurs.

**Position et heure.** Arrondies dans le navigateur et de nouveau dans la fonction d'écriture : la valeur précise n'est jamais stockée.
**Auteur.** Lié au compte pour la suppression et les abus, jamais affiché, sans pseudonyme : un nom permettrait de suivre les sorties d'une personne. `user_id` ne sort d'aucune lecture publique.
**Droits.** RLS activée et forcée, `revoke all` pour `anon` et `authenticated`. Comme `voir_partage`, tout passe par des fonctions `security definer` : `publier_observation` (connexion, arrondis, limites), `observations_publiques(emprise, depuis)` (ouverte à `anon`, seulement `publiee`, description seulement si validée, 200 lignes au plus), `signaler_observation`, `supprimer_mon_observation`, `moderer_observation` (réservée à `moderateurs`). Jamais de `service_role`.
**Limites proposées.** 5 observations par heure et 10 par jour et par compte, 12 photos et 10 signalements par jour, avec verrou par compte comme `creer_partage`. CAPTCHA sur l'inscription.
**Doublons.** Requête avant publication : un même « oui », à moins de 500 m, à 3 h près, orientation voisine. « Même événement ? » La réponse remplit `meme_que` ; les deux restent affichées, liées par « l'auteur pense qu'il s'agit du même événement ». Aucune fusion, aucun compteur.
**Conservation proposée.** 12 mois puis purge (`pg_cron`, déjà actif), signalements et décisions compris. L'auteur supprime à tout moment, pour de bon ; les sauvegardes suivent le fournisseur (jusqu'à 365 jours).
**Photos.** Redessinées dans le navigateur (canvas, 1 600 px de grand côté, JPEG, environ 500 Ko), ce qui retire les métadonnées, GPS compris. Un format que le navigateur ne lit pas (HEIC hors Safari) est refusé avec un message. Dépôt privé Supabase Storage, lecture en blob (la CSP ne change pas). Un envoi fait hors du site pourrait garder ses métadonnées : aucune photo n'est publique avant le regard d'un modérateur. Les fichiers se suppriment par l'API Storage **avant** les lignes, y compris dans « Supprimer mon compte » : la cascade SQL ne les efface pas.
**Coût** (tarifs lus le 27/12/2026, https://supabase.com/pricing) : Free 1 Go de fichiers, soit environ 650 observations à 3 photos ; Pro à partir de 25 USD par mois, 100 Go, puis 0,0213 USD par Go.

## Affichage
Carte d'observation, dans cet ordre : « **Signalé par un usager, non vérifié** », phénomènes, « observé le 27/12 vers 10 h 15 », lieu (massif s'il est connu), altitude, orientation, mode, formation déclarée, description validée, photos validées, « Signaler ».
En tête de liste : « Signalements d'usagers, non vérifiés. Ils décrivent un lieu à un moment. L'absence de signalement ne veut pas dire qu'il ne s'est rien passé. » Une panne s'écrit « signalements non chargés », jamais une liste vide. Au lot 1, le libellé est « Ton observation, gardée sur cet appareil ».

Mise en avant, puis mention « ancienne » avec la date, jamais « expirée » : vent et visibilité le jour même ; neige fraîche 48 h ; neige soufflée, woum, fissures, neige humide 72 h ; avalanche et reptation 7 jours. La difficulté d'itinéraire n'a pas de durée dans l'avis de l'expert : à lui demander (7 jours proposés).

| Écran | Contenu |
|---|---|
| Page Avalanche | après le bulletin, bloc distinct : autour du point choisi, 10 km proposés ; « Ajouter une observation » |
| Météo | un lien, et les signalements de vent, visibilité et neige fraîche autour du point |
| Carte | couche « Signalements d'usagers », éteinte par défaut ; pictogrammes neutres, aucune couleur de danger, contour pointillé pour « ancienne » ; seuls les « oui » font un repère |
| Pages massifs | bloc chargé après l'hydratation ; faute de contour, « autour de » la vue du massif, pas « dans le massif » |
| Synthèse de sortie | à moins de 2 km de la trace (ou du départ sans trace) et de moins de 7 jours ; distance à confirmer par `mountain-expert` |

La demande de lecture envoie un rectangle arrondi autour de la zone, jamais la trace. À écrire dans la confidentialité.

## Modération
- Les champs à choix d'un compte connecté sont publiés aussitôt (la fraîcheur compte) ; **description et photos attendent un modérateur**. C'est là que se glissent les noms et les visages.
- File `/fr/observation/moderation` (`noindex`, réservée) : signalements d'abord, puis textes et photos en attente. Décisions : valider, retirer, lier, suspendre un compte. Motif écrit obligatoire, montré à l'auteur dans « Mes observations », avec recours par courriel et réponse humaine.
- Une observation signalée reste visible avec « signalée, en cours de relecture » ; aucun retrait automatique.
- Signalement par tout compte connecté ; sans compte, l'adresse de contact des mentions légales.
- Délais proposés : personne identifiable ou victime nommée, 24 h ; le reste, 48 h. En attente, rien ne devient public par défaut.
- DSA (lu le 27/12/2026 sur eu-digital-services-act.com, reproduction non officielle ; EUR-Lex n'a rien rendu) : l'article 16 demande à un hébergeur un mécanisme de notification ouvert à toute personne ; l'article 19 dispense les micro et petites plateformes de la section qui porte le recours interne. La motivation des décisions (article 17) et l'article 17 du RGPD n'ont pas été relus ce jour. Applicabilité à AlpiSafe : au juriste.

## Ce qui bloque, et dépend de la personne
1. **Supabase Pro et DPA** (`demandes-en-attente.md` 1.3) : 25 USD par mois, environ 300 USD par an ; la façon de signer le DPA reste à établir. La personne ne veut rien dépenser pour l'instant : les lots 2 et 3 restent éteints. Free n'a pas de sauvegarde et met le projet en pause après une semaine sans activité.
2. **Confidentialité, conditions et modération relues** par un juriste (1.6), avec éditeur et contact.
3. **Une personne qui modère**, nommée, avec un remplaçant ou la règle « sans modérateur, publication fermée ».
4. **Anti-abus.** Cloudflare Turnstile a une offre gratuite (20 widgets, 10 noms d'hôte chacun, vérifications illimitées, https://developers.cloudflare.com/turnstile/plans/, lu le 27/12/2026), service propriétaire qui reçoit des données du visiteur ; conditions d'usage non lues, rien n'est branché.
5. Âge minimal à l'inscription (mineurs), et responsabilité pour un espace ouvert (`responsibility.md`).

## Lots
Tests d'abord, vus échouer. Vérifications communes d'`AGENTS.md`, budget de poids compris ; formulaire et couche chargés à la demande. Relecture `reviewer` pour les lots 2 et 3. Les points d'insertion chez `meteo`, `carte-trace` et `sortie` restent d'une ligne ou d'un composant, après accord sur l'ordre des lots.

**Lot 1, carnet sur l'appareil.** `src/features/communaute/logique/` (`observation.ts` : champs et validation, `fraicheur.ts`, `proximite.ts`, `resume.ts`), `donnees/carnet.ts` (IndexedDB), `composants/` (formulaire, carte d'observation, liste, photo réduite), `src/app/[lang]/observation/page.tsx` (`noindex`), textes `src/shared/i18n/fr-observations.ts`, insertions dans `AvalancheView`, `ForecastView`, `LayersPanel`, `SynthesisSection`.
Tests : `communaute-observation.test.ts`, `-fraicheur`, `-proximite`, `-resume`, `-carnet`. E2e `tests/e2e/communaute-carnet.spec.ts` : cinq écrans au téléphone, reprise du brouillon hors ligne, libellés exacts, aucune requête portant la position, photo sans EXIF, suppression.

**Lot 2, partage des champs à choix.** Migration `supabase/migrations/<date>_observations.sql`, `donnees/observations.ts`, `providers.observations` (comptes allumés **et** `NEXT_PUBLIC_OBSERVATIONS_ENABLED`), publication, lecture, doublons, signalement, suppression. Description gardée en attente.
Tests : `communaute-droits.test.ts` (lecture du SQL), `-envoi` ; e2e `communaute-partage.spec.ts` avec Supabase intercepté ; éteint : aucun bouton, aucune requête. Essai des droits et des limites sur le projet de test : accord de la personne avant d'y lancer la migration.

**Lot 3, photos, modération, massifs.** Dépôt Storage et ses droits, page de modération, journal, motifs, purge à 12 mois, bloc des pages massifs, mise à jour de `confidentialite-brouillon.md`, `moderation-policy.md`, `sources-et-licences.md`.
Tests : `communaute-moderation.test.ts` ; e2e `communaute-moderation.spec.ts` (non-modérateur refusé, motif obligatoire). **Lots 2 et 3 s'allument ensemble ou pas du tout.**

## Risques
- Silence lu comme une bonne nouvelle ; peu d'observations au début rend ce risque plus fort. Texte de tête partout, jamais de « aucun problème signalé ».
- Fausses observations ou lieu inventé : signalement, limites, modération ; aucune vérification possible, d'où le libellé.
- Ré-identification : même arrondie, une observation en vallée déserte à une date donnée peut désigner quelqu'un. À dire avant de publier.
- Lieux sensibles (faune, sites fermés) : motif `lieu_sensible`.
- Charge de modération sous-estimée ; photos qui remplissent le stockage.
- Carnet du lot 1 perdu si les données du navigateur sont vidées : à écrire dans « Mes observations ».
