# Glaciers du Haut-Adige dans « Ce qui a changé » (22/12/2026)

## Ce que ça fait

Une trace à 2 km ou moins d'un glacier du Haut-Adige voit, dans le Briefing et la fiche : « Langenferner / Vedretta Lunga : 1997 X km², 2017 Y km² (−Z %) », puis la source et la licence. Pas de couche sur la carte dans ce lot.

## Source (lue le 22/12/2026)

Galos, S. P., Klug, C., Dinale, R. (2023), The homogenized glacier inventories for South Tirol 1997-2005-2017, Zenodo, doi:10.5281/zenodo.7615565, CC BY 4.0 (API Zenodo). Readme : shapefiles ETRS89 / UTM 32N, identifiant `HOM_ID` commun aux trois inventaires, surfaces `AREA_XX` par morceau, aucune formule de citation imposée. Le readme renvoie au rapport technique (zenodo 7614949), non relu ici.

## Données

- 1997 et 2017 seulement, le plus grand écart. Fabrication : `scripts/climat/haut-adige.py`.
- 1997 : 325 morceaux, 234 glaciers, 269 ko. 2017 : 547 morceaux, 204 glaciers, 266 ko (2 morceaux minuscules écartés, écrasés par l'arrondi, moins de 0,0001 km² chacun).
- Lues seulement si la trace touche le rectangle 10,38-12,28 °E / 46,41-47,11 °N.

## Choix

- Chaque inventaire porte ses années et son rectangle (`Inventory`). Les deux rectangles se chevauchent à la frontière : les deux sont alors lus, et si l'un manque la réponse est « non lu ».
- Appariement par `HOM_ID`, morceaux réunis, surfaces publiées additionnées (jamais recalculées depuis le contour simplifié).
- Nom : celui du plus grand morceau nommé, allemand et italien. Sans nom : « Glacier sans nom (n° X de l'inventaire) ».
- Même détection des contours redécoupés que pour la Suisse.
- Sources citées sous la liste : seulement celles des inventaires qui y ont une ligne.

## Limites

- Les relevés dits « 2017 » datent du 29/09/2016 et du 29/08/2017 ; les relevés 1997 n'ont pas de date de jour dans le jeu.
- Un glacier coupé à la limite de la province ou d'un bassin versant (`BOUND_FLG` 1 ou 2) ne compte que pour sa part inventoriée.
- 30 identifiants de 1997 n'ont pas de contour en 2017.
- Les très petits glaciers s'affichent « 0,0 km² » (un seul chiffre après la virgule, comme en Suisse).
- Pas de série de recul des fronts hors de Suisse.
- Rayon de 2 km : convention non validée.
