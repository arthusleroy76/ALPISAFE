# Massif du bulletin français d'après le lieu (24/12/2026)

## Demande

Avoir le bulletin d'avalanche « partout en France » : sur `/fr/meteo/avalanche`, la liste « Ou un massif » n'avait que 4 massifs français, et après la recherche d'un lieu il fallait encore choisir le massif à la main. Constat dans `docs/avalanche-france-couverture.md`.

## Données

Contours publiés par Météo-France (liste des massifs 2026, Licence Ouverte 2.0, lue le 24/12/2026), copiés par `scripts/bra-massifs.mjs`. Les voisins partagent leurs sommets : les coordonnées sont arrondies à 4 décimales sans simplification, et les allers-retours sans surface créés par l'arrondi sont retirés. Un test vérifie que de chaque côté d'une limite partagée se trouve un seul massif.

## Règles

- Le massif proposé est celui dont le contour contient le point. Hors contour, rien n'est proposé, et c'est dit. Sur un point commun à deux contours, rien non plus. Jamais de massif « le plus proche ».
- Un lieu « massif » n'est qu'un point de vue approximatif : seul son nom compte. « Écrins », qui couvre plusieurs massifs du bulletin, ne présélectionne rien.
- La recherche se fait sur l'appareil. Le fichier des contours n'est chargé que quand la source France est montrée, ou quand « Rassembler les infos » doit retrouver le massif du départ de la trace.
- Le bulletin reste demandé sur un geste, et seul le numéro du massif part.
- Proposition, choix à la main et réponse ne valent que pour le lieu où ils ont été faits. Exception : « Rassembler les infos » emporte le massif choisi à la main vers le départ de la trace, avec le sélecteur sous les yeux.
- Si les contours ne se chargent pas, le massif se choisit à la main.

## Ce qui change ailleurs

- La liste « Ou un massif » donne les 35 massifs par zone, puis les autres massifs des Alpes, sans doublon. Chaque choix se place au centre publié du massif, sauf le Mont-Blanc et la Vanoise, qui gardent leur point des autres listes (dans leur contour) pour que Météo et « Préparer » désignent le même lieu. Le point « Mercantour » de ces autres listes est hors du contour : la liste Météo prend le centre publié, « Préparer » s'en remet au nom.
- L'Andorre (71) est retirée : l'API ne la publie plus.
- Les esquisses de `coverage.ts`, qui proposent la source, laissaient hors de France une partie des massifs (sud des Pyrénées et de la Corse, abords des frontières suisse et italienne). Elles sont élargies, et un test vérifie que tout sommet de contour propose Météo-France. Conséquence : un point d'Espagne ou d'Italie proche de la frontière peut proposer Météo-France ; l'écran dit alors qu'il n'est dans aucun massif.

## Limites

Le degré vaut pour tout le massif, jamais pour le point. Près d'une limite, l'arrondi des contours (environ 10 m) et la position du lieu peuvent faire proposer le voisin : le choix reste modifiable.
