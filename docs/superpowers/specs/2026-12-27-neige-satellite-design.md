# Neige vue du satellite (27/12/2026)

Couche de « Météo animée » sur la carte existante, éteinte par défaut, une seule couche météo à la fois. Source, licence et palette : `docs/sources-et-licences.md`, section NASA GIBS.

## Comportement

- Indice de neige NDSI journalier VIIRS, satellite NOAA-20, tuiles WMTS de GIBS demandées par le navigateur, niveau 8 au plus, opacité 0,7.
- Six jours, de J-5 à J (jours UTC). La couche s'ouvre sur la veille : le 27/12 à midi, l'image du jour était encore vide.
- La barre de temps donne le jour, sans heure. Une ligne toujours visible dit : « Sans couleur : rien vu, ou on ne sait pas. » Le reste des limites est dans « Légende » (texte de l'expert montagne du 27/12).
- La palette rend les nuages, la nuit, l'eau et les données manquantes transparents, comme un sol sans neige : le texte ne prétend pas les distinguer.
- Les couleurs vont du jaune pâle au rouge : la légende dit que ce n'est ni une hauteur ni un danger. On ne recolore pas les tuiles.
- `NEXT_PUBLIC_GIBS_WMTS_URL=off` retire la couche, sa ligne de la page Sources et l'origine de la CSP.

## Non fait

- Couche de secours `VIIRS_NOAA21_NDSI_Snow_Cover` : une image vide répond 200, le navigateur ne peut pas le savoir sans lire les pixels.
- `VIIRS_SNPP` et `MODIS_Terra` écartées (dernières dates anciennes).
- Page restée ouverte après minuit UTC : les jours se recalculent au prochain choix de la couche.
