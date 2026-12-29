# Audit complet d'AlpiSafe et plan selon les neuf priorités (28/12/2026)

Demande : « Prompt maître d'audit, de vérification et d'amélioration globale », donné par la personne le 28/12/2026.

**Version auditée** : `main` (496e3ddc) plus les lots 35, 37, 38, 40 et 41, encore en PR ce jour-là (170 à 174).

**Méthode** : cinq lectures du code en parallèle, une par zone ; chaque « absent » important recontrôlé dans le code ; application construite puis ouverte à 375 px de large ; adresses du serveur appelées pour de vrai ; deux scénarios menés du lieu jusqu'à « Relire ».

**Statuts** : FONCTIONNEL (existant et fonctionnel) · INCOMPLET (existant mais incomplet) · ABSENT (à développer) · BLOQUÉ (dépendance technique).

## L'essentiel

1. **Deux préparations qui ne se parlent pas assez.** L'en-tête mène au parcours guidé `/fr/preparer`. L'horaire, les points de passage, le contrôle DVA, le rappel de matériel, le sac, la synthèse, les étages de météo et le croisement entre pentes et bulletin sont dans « Outils de la carte » (`/fr/carte/outils`). Aucun lien du parcours n'y mène : qui prépare sa sortie par l'entrée principale ne les voit pas.
2. **La météo du parcours est lue au lieu choisi, pas en haut.** Pour la Rosablanche (3 336 m), le parcours affiche des rafales de 16 à 33 km/h calculées à 1 756 m. L'altitude est écrite, mais la valeur utile manque. La lecture par étages existe déjà dans l'atelier.
3. **Aucun danger n'est nommé, sauf l'avalanche.** Pour la traversée des Dômes de Miage en juillet, « Relire » ne dit rien du glacier, des crevasses, de l'orage ni des chutes de pierres.
4. **Les bulletins italiens et du Val d'Aran se lisent, puis se perdent** : ils ne sont repris ni dans « Relire » ni dans la synthèse, qui ne connaissent que le SLF, l'Euregio et Météo-France.
5. **Le groupe se réduit à des prénoms**, les secours à un bloc facultatif en bas de « Relire », et une sortie faite à une date et une note.

## Matrice par module

### Projet (parcours, étape « Lieu et date »)

| Fonction | Statut | Constat |
|---|---|---|
| Nom, lieu, massif, itinéraire, GPX, date ou période | FONCTIONNEL | Recherche par nom, massif, carte ou fichier ; brouillon gardé sur l'appareil |
| Type de pratique | INCOMPLET | Cinq activités dans l'atelier ; aucune question dans le parcours, même quand camptocamp la donne |
| Saison | INCOMPLET | Déduite de la date pour le rappel de matériel seulement |
| Altitudes, dénivelé, distance | INCOMPLET | Calculés depuis la trace dans l'atelier ; absents du parcours |
| Difficulté | FONCTIONNEL | Cotations de la source montrées avec leur échelle ; la personne saisit la sienne |
| Durée estimée | INCOMPLET | Atelier seulement |
| Guide présent, objectif secondaire | ABSENT | |
| Variantes | INCOMPLET | Une variante, dans l'atelier |

### Itinéraire et carte

| Fonction | Statut | Constat |
|---|---|---|
| Fonds, 2D et 3D, GPX, dessin, profil, dénivelé, contrôle du relief | FONCTIONNEL | IGN en France, swisstopo en Suisse, OpenFreeMap ailleurs |
| Pentes et orientations | FONCTIONNEL | Couches et calcul sur le relief |
| Liste des portions raides de la trace | INCOMPLET | Seulement celles que cite un bulletin, sur la carte |
| Glacier traversé par la trace | INCOMPLET | Glaciers à moins de 2 km, en Suisse et au Haut-Adige ; rien en France |
| Passages exposés, couloirs, arêtes, rochers | ABSENT | Aucune source ouverte ne les donne le long d'une trace ; à faire noter par la personne |
| Zones de départ et de dépôt d'avalanche | BLOQUÉ | La carte suisse du terrain avalancheux interdit l'intégration ; un calcul maison passerait pour un verdict |
| Torrents et gués | INCOMPLET | Débits et vigilance crues à la demande ; gués non lus |
| Points de passage, demi-tour | INCOMPLET | Atelier seulement ; un seul point de demi-tour |
| Points de décision, échappatoires | ABSENT | Un champ de texte libre |
| Recherche, filtres, comparaison d'itinéraires | FONCTIONNEL | |
| Carte sans réseau | BLOQUÉ | Droit de garder les tuiles à confirmer source par source |

### Météo

| Fonction | Statut | Constat |
|---|---|---|
| Température, vent, rafales, précipitations, neige, isotherme 0 °C, nuages, 7 jours, heure par heure, comparaison de modèles, scénarios | FONCTIONNEL | Open-Meteo, source et heure affichées |
| Prévision par altitude | INCOMPLET | Atelier et page Météo ; pas dans le parcours |
| Température ressentie | ABSENT | |
| Visibilité | ABSENT | À évaluer : valeur de modèle peu fiable en relief |
| Orage | INCOMPLET | Codes du modèle et énergie disponible sur demande ; pas rapporté aux heures de passage au point haut |
| Vigilances | FONCTIONNEL | France, PR 174 ; pas dans le parcours |
| Pluie ou neige | INCOMPLET | Dans le bulletin français et sur demande |

### Neige et avalanche

| Fonction | Statut | Constat |
|---|---|---|
| Degré, altitudes, orientations, problèmes, neige fraîche, vent, couches fragiles, neige humide, départs spontanés | FONCTIONNEL | France, Suisse, Euregio, Italie, Val d'Aran |
| Bulletin gardé avec la sortie | INCOMPLET | Italie et Aran oubliés |
| Croisement avec la trace | INCOMPLET | Carte seulement ; au jour présent, pas au jour de la sortie |
| Jours passés, stations, neige au sol | FONCTIONNEL | PR 170 et 171 |
| Repère de gel de la nuit | ABSENT | Les valeurs existent (température, isotherme, nuages) ; elles ne sont pas réunies |

### Conditions d'été

| Fonction | Statut | Constat |
|---|---|---|
| Débits, crues, routes et cols, zones protégées, ouverture des refuges | FONCTIONNEL | À la demande |
| Glaciers et crevasses | INCOMPLET | Contours historiques seulement, dans l'atelier |
| Névés, chutes de pierres, éboulements | ABSENT | Aucune source ouverte en direct ; à dire clairement |
| Forte chaleur | INCOMPLET | Par la vigilance en France |

### Groupe et matériel

| Fonction | Statut | Constat |
|---|---|---|
| Participants | INCOMPLET | Prénoms seuls |
| Expérience, rôle, fatigue, comparaison avec la course | ABSENT | |
| Contrôle DVA, pelle, sonde par personne | INCOMPLET | Atelier seulement |
| Rappel de matériel par activité et saison | INCOMPLET | Atelier seulement ; « Matériel : aucune ligne » dans le parcours |
| Individuel ou collectif, qui porte quoi | ABSENT | |
| Inventaire personnel, état, date de contrôle | ABSENT | |
| Poids du sac | FONCTIONNEL | Atelier |

### Horaire et secours

| Fonction | Statut | Constat |
|---|---|---|
| Montée, descente, pauses, fourchette, jour et nuit | INCOMPLET | Atelier seulement ; le parcours ne demande que l'heure de départ |
| Trajet, parking, retour | ABSENT | |
| Heure limite par passage | INCOMPLET | Une seule, sans passage associé dans le parcours |
| Horaire en face de la météo | INCOMPLET | Atelier : prévision aux heures de passage |
| Proche à prévenir, retour prévu | INCOMPLET | Dans le lien de programme, jamais gardés |
| Conduite à tenir en cas de retard, numéros par pays | FONCTIONNEL | Page `/fr/programme` |
| Moyens de communication, fiche d'urgence du groupe | ABSENT | |
| Couverture réseau | BLOQUÉ | Aucune source vérifiée en montagne |

### Validation, historique, tableau de bord

| Fonction | Statut | Constat |
|---|---|---|
| Récapitulatif, ce qui reste à vérifier, ce qui n'est pas évalué, impression, agenda, fichier | FONCTIONNEL | |
| Progression, reprise | FONCTIONNEL | Six états, aucun pourcentage |
| Décision | INCOMPLET | Reporter et annuler ; ni « maintenue » ni « à adapter » |
| Critères de renoncement | INCOMPLET | Texte libre |
| Sorties faites | INCOMPLET | Date et note ; ni horaires réels, ni conditions, ni incident, ni trace suivie |
| Prochaine sortie, groupes, copie | FONCTIONNEL | `/fr/sorties` |
| Étapes restantes, âge de la prévision et du bulletin | ABSENT | Sur `/fr/sorties` |
| Alertes | INCOMPLET | À l'ouverture du site seulement ; e-mail bloqué par les comptes |

### Communauté et comptes

| Fonction | Statut | Constat |
|---|---|---|
| Carnet d'observations personnel | FONCTIONNEL | Sur l'appareil |
| Publication, commentaires, signalement, modération | BLOQUÉ | Comptes fermés en ligne |
| Commentaires de refuges datés, liens vers les récits | FONCTIONNEL | |
| Partage de position | BLOQUÉ | Comptes et essai sur de vrais téléphones |
| Accès aux données du compte | FONCTIONNEL | Chaque ligne n'est lisible que par son propriétaire ; suppression du compte prévue |

## Sources essayées le 28/12/2026 à 23 h 18

| Source | Résultat |
|---|---|
| Bulletins SLF, Euregio, Piémont, Val d'Aran | Reçus |
| Bulletin Météo-France | Non essayé : la clé n'existe que sur le site en ligne. En local, l'écran dit « Aucun bulletin branché pour ce point » |
| Postes et stations de neige (France, Suisse, Tyrol, Autriche, Bolzano, Piémont) | Reçus |
| Débits à Chamonix et au Châble, vigilance crues de l'Arve | Reçus |
| Bison Futé, Navarre, camptocamp, Open-Meteo | Reçus |
| Overpass, une instance sur trois, en appel direct | Réponse illisible ; le relais du site essaie les autres |
| IGN, BD TOPO, « Glacier, névé » | Reçu : 46 contours autour des Dômes de Miage. Pas encore branché |

## Contrôles du code, avant travaux

Lancés le 28/12/2026 sur `d5a54d80`, avant tout développement : tests unitaires 3 911 réussis sur 3 911 (263 fichiers), types, ESLint et construction sans erreur. Les parcours Playwright n'ont pas été lancés à ce stade.

## Scénarios, avant travaux

**A. Ski de randonnée, Rosablanche depuis Verbier, 30/12/2026.** Trace, cotations, prévision, bulletin du SLF, refuge proche et récapitulatif : reçus et gardés. L'écran dit que le bulletin ne couvre pas le jour de la sortie. Manquent : météo en haut, pentes face au bulletin, horaire, DVA, matériel, expérience du groupe, contact gardé.

**B. Traversée des Dômes de Miage, 10/07/2027.** L'écran dit que la prévision commencera le 4 juillet et que l'absence de bulletin n'est pas une absence de danger. Manquent : glacier, crevasses, orage, chutes de pierres, neige de l'après-midi, encordement, matériel, horaire.

## Plan

Règles communes : tests écrits d'abord ; aucun verdict, score ni pourcentage ; source et date sur chaque donnée ; tout champ nouveau est facultatif et une ancienne sortie s'ouvre toujours ; code chargé seulement à l'étape qui s'en sert (budget de `/fr/preparer` : 560 Ko de JavaScript). Chaque lot est une branche et une PR.

| Lot | Priorité | Étape | Problème | Résultat attendu | Données | Dépend de | Tests |
|---|---|---|---|---|---|---|---|
| 64 Dangers à regarder | 1 | Lieu, Conditions, Relire | Seule l'avalanche est nommée | Activité demandée ; dangers de la pratique et de la saison, chacun avec les faits connus, la prévention, la conduite à tenir et sa source | Textes sourcés, avis de l'expert montagne | — | Choix par activité et saison, mots interdits, parcours A et B |
| 65 Le terrain de ta trace | 1 et 3 | Conditions, Relire | Pentes et glaciers absents du parcours | Portions raides (altitudes, orientations), glaciers traversés, face au bulletin du jour de la sortie | Relief, BD TOPO, GLAMOS, Haut-Adige | — | Calcul, source en panne, hors zone |
| 66 Météo au point haut | 2 | Météo, Conditions, Relire | Prévision lue trop bas ; bulletins italiens et d'Aran perdus | Étages de la trace, ressenti au vent, valeurs de la nuit, orage aux heures du modèle ; tous les bulletins gardés | Open-Meteo, déjà branché | — | Lecture d'une ancienne copie, source en panne |
| 67 Horaire et points de décision | 4 | Organisation, Repli | Heure de départ seule | Horaire estimé en fourchette, trajet, retour, heures limites par passage, jour et nuit | Calculs existants | 66 | Fuseau UTC, plusieurs jours, sans altitude |
| 68 Groupe et matériel | 5 | Organisation, Relire | Prénoms et liste vide | Expérience déclarée face aux exigences de la course, DVA par personne, rappel par activité, qui porte quoi, inventaire daté | Saisie facultative, sur l'appareil | 64, 65 | Rien d'intime dans un fichier donné |
| 69 Secours et décision | 1 et 4 | Organisation, Repli, Relire | Contact jamais gardé, pas de fiche | Proche à prévenir, moyens de communication, fiche d'urgence par pays, « maintenue » et « à adapter » | Numéros déjà sourcés | 67 | Hors ligne, impression |
| 70 Compte rendu | 7 | Mes sorties | Une date et une note | Heures réelles face au prévu, conditions, incident, décision, ce que je retiens ; repris à la sortie suivante | Saisie | 67 | Ancienne sortie, copie et reprise |
| 71 Tableau de bord | 8 | Mes sorties | Pas de tâches restantes | Étapes restantes, âge de la prévision et du bulletin, accès direct | Sortie gardée | 64 à 69 | Aucun pourcentage |
| 72 Communauté | 9 | — | Comptes fermés | Publication, signalement, qualification des sources | Comptes, modération | Décision de la personne | — |

L'interconnexion (priorité 6) n'est pas un lot à part : chaque lot lit ce que les autres ont gardé dans la sortie.

Trois vagues : 64, 65 et 66 ensemble ; puis 67, 68 et 69 ; puis 70 et 71. Les lots 64, 65, 66, 67 et 68 reprennent en partie les pistes 48, 51 et 55 de la recherche du 28/12/2026.

## Après travaux (29/12/2026)

Lots 64 à 71 faits sur `sortie/preparation-complete`. Le lot 72 (communauté) attend l'ouverture des comptes. Le sac et la checklist viennent de la PR 183. Les compléments des lots 67 à 69 sont sur `sortie/suite-67-69` : nombre de jours et repères du GPX dans Préparer, qui porte quoi, matériel daté, rappel de matériel par activité (avec les glaciers lus sous la trace), numéro du Liechtenstein.

**Contrôles.** Tests unitaires 4 216 réussis sur 4 216 ; types, ESLint et construction sans erreur. Suite Playwright complète : 1 428 réussis, 4 ignorés, 1 échec (styles de `/fr/preparer`, 36 Ko pour 35), corrigé ensuite ; les parcours touchés ont été rejoués, 105 sur 105. Aucun budget relevé.

**A. Ski, Rosablanche, 30/12/2026, rejoué avec les sources réelles.** Trois zones du SLF lues sous la trace ; celle du point haut (Arolla) publie des couches fragiles persistantes, absentes de la zone du lieu. Rafales à 62 km/h au point haut, 28 au lieu. 27 portions à 30° ou plus, deux glaciers, horaire en fourchette, point de demi-tour, groupe, fiche de secours, décision, puis compte rendu avec demi-tour. L'essai a révélé cinq défauts, corrigés : bulletin qui ne couvre pas le jour absent de « À vérifier » ; problèmes de zone et vent du point haut absents de la fiche « Avalanche de plaque » ; « aucune cotation » malgré celles de camptocamp ; « 0 m » de trace dans une zone ; « tu peux lire la prévision » pour une date à plus de 7 jours.

**B. Dômes de Miage, 10/07/2027.** Glaciers traversés, quatorze dangers, départ à 3 h, passages estimés, limite, nuit en refuge à réserver, numéros de France et d'Italie. Relu serveur éteint : la fiche de secours et les appels restent lisibles. La prévision n'existe pas encore pour cette date : la météo d'été, l'orage surtout, n'a été essayée qu'avec des données simulées.

**Pas essayé** : Safari, Firefox, vrai téléphone, vraie imprimante, vrais pratiquants, compte réel.

## Ce que le plan écarte

- **Score, note ou couleur de risque** : contraire à la demande et à `safety-policy.md`.
- **« Bon regel » ou « neige transformée »** : la prévision ne le dit pas. Les valeurs de la nuit sont montrées, sans conclusion.
- **Zones de départ et de dépôt calculées** : voir la matrice.
- **Données de santé des participants** : trop sensibles pour ce qu'elles apportent ici.
