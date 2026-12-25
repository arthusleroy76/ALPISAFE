# Configurateur de sortie sur `/fr/carte` (22/12/2026)

Demande : §23 du prompt maître (« Refonte de /fr/carte en configurateur de sorties »). Lot 1, fonctionnel. Domaine : `design`. Branche : `design/configurateur-carte`. **Disposition, rail et casse des noms : provisoires, à montrer à la personne.**

## Ce qui ne changeait pas assez avant

Capture « avant » à 1440×900 et 360×800 (build local, réponses des services simulées par les parcours) : quatre onglets de même poids (Trace, Préparer, Explorer, Météo) ; trois entrées de recherche (nom, pli « Chercher un itinéraire » autour du centre, import) ; le choix IGN ou OpenStreetMap avant toute recherche, sans dire qu'il ne change que les lieux ; champs étirés sur 1 400 px ; carte en fenêtre de 30 % × 45 % en bas à droite ; fiche ouverte sous le filtre d'activité et le bouton de recherche ; « Sans tracé » sous l'avertissement « Tracé de contributeurs… ».

## Décisions

### Disposition
- Ordinateur (≥ 768 px) : panneau de travail à gauche, `clamp(360px, 40 %, 600px)`, carte à droite, tous deux sous l'en-tête. Un trait à l'encre les sépare. La fenêtre flottante (`useFloatWindow`, `float-window.ts`, champ `float` des préférences) est retirée.
- États de carte gardés : à côté, agrandie (le panneau s'efface, « Revenir à la sortie » le rend), masquée (onglets de lecture). Le cadrage ne bouge pas au retour (vérifié par `expectSameFraming`).
- Téléphone : une colonne ; le panneau s'ouvre en grand ; « Voir la carte » existe dans toutes les vues et ramène au même état.

### Parcours
- Rail `SortieRail` (sémantique d'onglets, flèches) : **Sortie** (onglet `trace`), **Conditions** (`meteo`), **Organisation** (`sortie`, étapes Objectif à Équipe), **Récapitulatif** (`sortie`, étape Fiche). Chaque case écrit son état (`railStates`, `src/domain/map/rail.ts`) : ce qui est fait ou reste à voir, jamais un score, jamais « prêt ». Aucun état ne reprend le nom d'une autre case (test unitaire).
- « Explorer » sort du parcours : « Lieux et couches », bouton de la carte (ordinateur) et lien en bas de Sortie (téléphone, ou carte masquée ; masqué sur ordinateur quand le bouton de la carte est là, pour ne pas le doubler). Les adresses `?onglet=explorer|couches|lieux|sortie|meteo` restent valables (liens du menu du haut, pages massifs).

### Recherche
- Trace chargée : la barre de recherche passe dans « Changer », avec la liste de la zone. La vue Sortie montre alors la trace, ses chiffres et une seule action principale, « Voir les conditions ».
- Premier écran sans trace : la recherche, la dernière préparation enregistrée (« Reprendre ma préparation ») s'il y en a une, les massifs disponibles en puces, puis « Tu as déjà une trace ? » (import, tracé à la main). Plafond de mots du panneau tenu (`panneau.spec.ts`).
- Une entrée : « Rechercher un sommet, un lieu ou un itinéraire » (lieux IGN ou Photon, itinéraires camptocamp par nom ; c'est ce qui est réellement indexé). Bouton « Chercher » en noir plein, seule action principale du premier écran.
- Itinéraires d'abord, puis lieux. Ligne d'itinéraire : nom, source, activité, « avec tracé » ou « fiche sans tracé », D+, point haut (seulement ce que la source donne). Le massif n'est pas dans la réponse de liste de camptocamp : pas affiché.
- IGN ou OpenStreetMap : réglé dans le bloc « Lieux » (« Lieux cherchés dans »), avec la phrase « ce choix change seulement les lieux proposés ». Changer relance la recherche.
- Erreur de source : `role="alert"`, style « à vérifier » ; aucun résultat : phrase d'état. Jamais l'un pour l'autre (parcours 2).
- Suggestions pendant la frappe : **non faites**. La règle « rien ne part avant Entrée » (22/12) l'interdit pour les services externes ; des suggestions locales (massifs, recherches récentes) restent possibles dans un lot suivant.
- « Rechercher dans cette zone » : bouton de la carte, visible seulement quand le cadrage a bougé d'au moins 1 km ou d'un demi-cran de zoom depuis l'arrivée ou la dernière recherche de zone (`framingChanged`, `src/domain/map/zone.ts`).
- Filtre d'activité : près de la liste de zone ; le changer relance la même zone ; « Liste limitée à : … » et « Voir toutes les activités » quand il est posé. Masqué pendant qu'une fiche est ouverte (le filtre « Alpinisme » ne coiffe plus une fiche de randonnée).

### Fiche
- Elle prend la place des résultats ; la barre garde la requête. « Revenir aux résultats » (recherche par nom) ou « Revenir à la liste » (zone) rend la liste et place le clavier sur la ligne ouverte.
- Deux états, un message chacun (`data-trace` sur l'article) :
  - tracé de contributeurs : l'avertissement `ROUTES_WARNING`, la date de modification de la fiche, « Ouvrir cet itinéraire » (principal) et « Voir sur la carte » ;
  - aucun tracé fourni : « Aucun tracé fourni… Rien n'est dessiné sur la carte », ce qui reste possible (horaire, passages et demi-tour avec ton GPX ; météo d'un point sans tracé), « Voir la fiche source » (principal) et « Importer un GPX ». Aucune géométrie inventée.
- La date affichée est celle de la modification de la fiche chez sa source ; les retours de sortie restent en liens, sans date ; la fraîcheur des conditions est dans Conditions.

### Après une trace chargée
- L'action principale devient « Voir les conditions » (case suivante du rail) ; « Recentrer sur la trace » reste à côté.

## Benchmark (lu le 22/12/2026, sans navigateur)
- Ferrari, Lamborghini : **non consultés** (pas de navigateur). Décision tenue quand même : aperçu persistant (la carte reste visible à droite) et choix découpés en quatre cases.
- Porsche : le configurateur redirige vers une page de modèles, non lisible sans navigateur ; Apple Store non consulté. Décision : chaque case du rail se rouvre sans tout recommencer ; Organisation ramène à la dernière étape ouverte.
- Airbnb : aide « search by neighborhood » (article 421) lue ; la carte révèle d'autres annonces quand on la bouge. Décision : « Rechercher dans cette zone », séparée de la recherche par nom, seulement après un mouvement.
- AllTrails : aide « Getting started » (via recherche) : page dédiée avec carte, distance, dénivelé. Komoot : page d'aide sans le parcours. Décision : la fiche donne d'abord nom, chiffres de la source et état du tracé, puis l'action.
- Linear : non consulté. Décision : des lignes et des traits, pas de cartes dans des cartes (grammaire Glacier déjà en place).

## Revue anti AI slop (page `/fr/carte`)
- Retirés : petites capitales des onglets sur ordinateur (le rail est en casse normale ; sur téléphone, la barre du bas validée le 1er/12 garde ses capitales pour l'intitulé, l'état reste en casse normale) ; titres de rubrique vagues dans Sortie (« D'où vient ta trace ? » devient « Tu as déjà une trace ? » sous la recherche ; « Itinéraires en ligne » devient « Itinéraires en ligne dans la zone ») ; message contradictoire « sans tracé » sous l'avertissement de tracé ; fenêtre flottante et sa barre à poignée.
- Gardés, avec la raison : étiquettes de blocs en capitales dans Organisation et Conditions (grammaire Glacier validée le 8/12, domaine `sortie` ; à reposer à la personne) ; numéros 01 à 05 de la barre d'étapes de Préparer (un ordre réel, validé avec Glacier) ; bordure gauche des avis (`.notice`) : couleur « à vérifier » réservée à l'information, toujours avec le texte ; pilules de source (« CAMPTOCAMP », « calculée ») : statut écrit, pas une décoration. Aucun halo, dégradé, émoji, étincelle, confetti ni chiffre inventé trouvé.

## Tests
- Unitaires : `tests/unit/rail.test.ts`, `tests/unit/zone.test.ts`, `tests/unit/preferences.test.ts` (fenêtre oubliée).
- Parcours : `tests/e2e/configurateur.spec.ts` (les sept tests de la demande) ; parcours existants adaptés (noms des cases, « Lieux et couches », `searchZone`). Plafonds de mots (`panneau.spec.ts`) : Sortie 120 tenu ; Organisation 140 et Lieux et couches 64, relevés pour les états écrits du rail et le titre de la vue.
- Vérifié à la main (Chromium émulé, 1440 × 900) : animations réduites, aucune transition ni animation active dans le panneau, le rail et les commandes de la carte ; contraste forcé, la case ouverte du rail perdait son fond noir et ne se distinguait plus : elle prend désormais `Highlight`/`HighlightText`.
- « Tour du Mont Blanc » avec et sans tiret, services réels le 22/12/2026 (relais `/api/itineraires/c2c` du build local, IGN et Photon appelés comme le fait le navigateur) : camptocamp rend exactement les mêmes 10 itinéraires (sur 58) dans les deux cas ; le premier, « Tour du Mont Blanc : Tour "classique" et variante optionnelle », est une **fiche sans tracé** (D+ 8 000 m) ; 4 des 10 seulement parlent du TMB, les autres contiennent « Tour » (Aiguille du Tour, Col du Passon…). L'IGN ne renvoie que des lieux « … du Tour » de Chamonix (glacier, cols, aiguille), aucun itinéraire ; Photon renvoie des panneaux d'information, un chemin « Tour du Mont Blanc (TMB) » et un arrêt de bus. Le tiret ne change rien chez les trois sources.

## Laissé de côté
- Suggestions pendant la frappe (voir plus haut), massif dans la ligne de résultat, boutons « copier » des coordonnées et de l'itinéraire, récapitulatif retravaillé (la Fiche existante s'imprime et s'exporte déjà), étapes Conditions et Fiche de Préparer qui doublent le rail (domaine `sortie`).
