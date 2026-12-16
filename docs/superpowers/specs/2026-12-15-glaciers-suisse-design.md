# Contours des glaciers : de tout le Valais à toute la Suisse (15/12/2026)

## Intention
Les contours GLAMOS de 1973 et 2023 ne servaient que pour le Valais. GLAMOS couvre toute la Suisse : la carte, le Briefing et la fiche doivent en profiter pour les Alpes bernoises, uranaises, glaronaises, grisonnes et tessinoises.

## Décidé avec la personne
- Toute la Suisse remplace le Valais, dans les deux couches de la carte, le Briefing et la fiche.
- La zone lue reste un rectangle. Ce rectangle déborde sur la France et l'Italie (Chamonix, vallées d'Aoste et de Valtellina), où GLAMOS n'a aucun glacier : les messages le disent franchement, « glaciers suisses seulement ».

## Approches envisagées
1. **Rectangle et message honnête (retenue)** : aucune donnée de plus ; le texte évite de faire croire qu'il n'y a pas de glacier côté français ou italien.
2. Frontière suisse exacte : plus précis, mais un fichier de plus et une licence à vérifier.

## Données
- Même traitement que pour le Valais (shapefiles GLAMOS SGI 1973 release 1976 et SGI 2023 release 2026, CC BY 4.0 ; LV95 vers WGS 84, simplification à 25 m, 4 décimales), sans découpe.
- `public/data/climat/suisse-1973.geojson` : 3 051 contours, 1,40 Mo (287 ko compressé). `suisse-2023.geojson` : 1 291 contours, 1,16 Mo (281 ko). Les fichiers `valais-*` disparaissent.
- Étendue des contours : 6,81 à 10,45 °E, 45,86 à 47,25 °N. Rectangle lu : 6,78 à 10,48 °E, 45,83 à 47,28 °N.

## Hors champ
Glaciers français et italiens (autres sources, autres licences), frontière exacte, rayon de 2 km (toujours à faire valider).

## Correction après le rendu (16/12)

Le rendu près du glacier de Morteratsch a montré deux erreurs d'appariement, qui existaient déjà avec les fichiers du Valais :

- **Morceaux multiples.** 211 identifiants ont plusieurs entités en 1973 (1 en 2023). Seule la première était lue, d'où Vadret Prievlus à « +52 % ». Les morceaux d'un même identifiant sont maintenant réunis, et leurs surfaces additionnées.
- **Glaciers redécoupés.** En 1973, Vadret Pers (E22-16) était compté dans Vadret da Morteratsch (E22-03) : l'écran affichait « +239513 % » pour Pers et un recul exagéré pour Morteratsch. Un glacier dont au moins 25 % des sommets tombent dans le contour d'un autre identifiant à l'autre date (`RESHUFFLE_VERTEX_SHARE`) est dit « contour redécoupé depuis 1973 […], surfaces non comparables : à vérifier », sans chiffre.
- **Calibrage sur toute la Suisse.** Sur 1 291 glaciers de 2023, ce test en marque 357 à 10 %, 307 à 25 % et 251 à 50 %. Le seuil de 25 % reste un choix d'ingénierie, non validé.
