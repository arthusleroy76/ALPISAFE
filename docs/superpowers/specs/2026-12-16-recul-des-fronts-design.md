# Recul des fronts des glaciers dans « Ce qui a changé » (16/12/2026)

## Pourquoi
Les surfaces 1973 et 2023 disent qu'un glacier a fondu, pas de combien sa langue a reculé ni si ça continue. Les mesures annuelles du front, faites par GLAMOS sur 156 glaciers suisses, donnent ces deux réponses en mètres : utile pour savoir qu'un accès décrit dans un vieux topo peut ne plus exister.

## Ce que la personne voit
Dans la fiche de sortie et le Briefing, chaque glacier proche de la trace qui a une série de mesures reçoit une phrase de plus :

> Front : −3 059 m mesurés de 1878 à 2024, dont −53 m la dernière année mesurée (2023-2024).

- Si la série a des années sans mesure : « (années sans mesure : total incomplet) ».
- Si le glacier n'a pas de série : rien de plus (pas de phrase « pas de mesure »).
- La phrase vaut aussi pour un glacier « redécoupé » : la série suit le front, pas la surface.
- La source est ajoutée sous la liste : « Fronts : GLAMOS, Swiss Glacier Length Change, release 2025, doi:10.18750/lengthchange.2025.r2025. »

## Données
- Source : `https://doi.glamos.ch/data/lengthchange/lengthchange.csv` (10 861 mesures, 156 glaciers, release 2025).
- Préparées à l'avance en un petit JSON `public/data/climat/suisse-fronts.json`, indexé par identifiant SGI : première année, dernière date, somme des variations, dernière variation et son intervalle, présence de trous (fin d'un intervalle ≠ début du suivant).
- Lu en même temps que les contours, seulement quand la trace touche le rectangle suisse.

## Licence : contradiction non résolue
La page DOI du jeu de données indique CC BY 4.0 ; l'en-tête du fichier CSV dit « scientific and non-commercial use ». Utilisé pour l'instant dans le prototype privé, sans revenu. **À faire confirmer par GLAMOS avant toute ouverture publique** (aucune lettre envoyée sans accord).

## Approches écartées
- Afficher la courbe de chaque glacier : plus lourd, et l'information utile pour préparer une sortie tient en une phrase.
- Lire le CSV dans le navigateur : 725 ko pour quelques glaciers ; le JSON préparé pèse quelques ko.

## Hors champ
Glaciers hors de Suisse, bilans de masse, classement « avance / stationnaire / recul ».
