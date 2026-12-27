# Neige vue du satellite (27/12/2026)

Couche de « Météo animée » sur la carte existante, éteinte par défaut, une seule couche météo à la fois. Source, licence et palette : `docs/sources-et-licences.md`, section NASA GIBS.

## Comportement

- Indice de neige NDSI journalier VIIRS, satellite NOAA-20, tuiles WMTS de GIBS demandées par le navigateur, niveau 8 au plus, opacité 0,7.
- Six jours, de J-5 à J (jours UTC). La couche s'ouvre sur la veille : le 27/12 à midi, l'image du jour était encore vide.
- La barre de temps donne le jour, sans heure. Une ligne toujours visible dit : « Sans couleur : aucune neige vue, ou rien de lisible (nuages, nuit, eau, donnée manquante). La part cachée par les nuages n’est pas connue. » Les limites (fausse neige des ombres et des bords de nuage, forêt, pixel d'environ 375 m, épaisseur, neige mince, image du jour absente) sont dans « Légende », qui s'ouvre au clavier, et en clair sur `/fr/sources` (textes de l'expert montagne du 27/12).
- La palette rend les nuages, la nuit, l'eau et les données manquantes transparents, comme un sol sans neige : le texte ne prétend pas les distinguer.
- Sur téléphone, la barre de cette couche monte jusque sous le zoom. Avec une trace chargée ou en 3D, la pile de commandes a une troisième rangée et descend plus bas : la barre garde alors sa hauteur ordinaire et défile (à 360 x 640, « Légende » et le crédit sont sous le bord, le crédit restant sur la carte).
- Palette d'origine du service : du jaune pâle (indice faible) au rouge (indice 100). Jaune, orange et rouge sont réservés au degré d'un bulletin (`docs/safety-policy.md`, règles 4 et 5). La carte décale donc la teinte de cette seule couche à l'affichage : `raster-hue-rotate` 200, `raster-contrast` 0,3, `raster-brightness-max` 0,85. Résultat : mauve pâle pour l'indice faible, bleu pour l'indice fort, bleu profond à 100. La légende dit que ce n'est ni une hauteur ni un danger.
- Les tuiles ne sont ni modifiées ni copiées : seul l'affichage change. La mention NASA reste.
- Valeur choisie sur une vraie tuile : à 220, l'indice faible vire au rose violacé ; à 180 à 195, l'indice fort vire au turquoise.
- `NEXT_PUBLIC_GIBS_WMTS_URL=off` retire la couche, sa ligne de la page Sources et l'origine de la CSP.

## Non fait

- Couche de secours `VIIRS_NOAA21_NDSI_Snow_Cover` : une image vide répond 200, le navigateur ne peut pas le savoir sans lire les pixels.
- `VIIRS_SNPP` et `MODIS_Terra` écartées (dernières dates anciennes).
- Page restée ouverte après minuit UTC : les jours se recalculent au prochain choix de la couche.

## Sources des limites

Lues par l'expert montagne le 27/12/2026, pas par l'auteur du lot.

- Guide d'utilisation NASA VIIRS neige, collection 2, version 3 (16/03/2023) : `https://viirsland.gsfc.nasa.gov/PDF/VIIRS%20C2%20Snow%20Cover%20Product%20User%20Guide%20v3.pdf` (fausses neiges dues aux ombres et aux nuages).
- Document d'algorithme VIIRS de 2015 : `https://modis-snow-ice.gsfc.nasa.gov/uploads/VIIRS_snow_cover_ATBD_2015.pdf` (indice abaissé sous la végétation).
