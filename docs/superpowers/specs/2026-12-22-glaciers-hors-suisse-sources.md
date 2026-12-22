# Glaciers hors de Suisse : sources de contours (recherche du 22/12/2026)

Lot de recherche, aucun code, aucune donnée dans le dépôt. Méthode de `.claude/skills/verifier-une-source/SKILL.md`. Demande : trouver, hors de Suisse, des contours datés à au moins deux dates comparables, pour un avant/après comme GLAMOS 1973/2023. Toutes les pages ci-dessous ont été lues le 22/12/2026, sauf mention contraire. Aucun compte créé, aucun fichier de données téléchargé, personne contactée.

## Résultat par source

| Source | Années | Licence lue | Utilisable pour un avant/après |
|---|---|---|---|
| Haut-Adige, inventaires homogénéisés (Zenodo 7615565) | 1997, 2005, 2017 | CC BY 4.0 | Oui |
| Haut-Adige, catasto dei ghiacciai (services WMS/WFS) | 1997, 2005, 2016/17, 2023 | CC0 1.0 | Oui, en passant par un service en ligne |
| Autriche GI 1, GI 2, GI 3 (PANGAEA 844988) | 1969, 1998, 2006 | CC BY 3.0 | Oui |
| Autriche GI 5 (PANGAEA 991106) | 2021-2023 | CC BY 4.0 | Oui avec GI 1 ou GI 3, format à vérifier |
| Alpes entières depuis Sentinel-2 (PANGAEA 909133) | 2015 (2016 en partie) | CC BY 4.0 | Non seul : une date. Utile comme seconde date |
| France, Gardent et al. 2014 | 1967-71, 1985-86, 2003, 2006-09 | Introuvable | À confirmer (pas de téléchargement trouvé) |
| GLIMS (NSIDC-0272) | variables | Aucune nommée | À confirmer |
| RGI 7.0 | vers 2000 | Aucune nommée (lu le 16/12/2026) | Non, rien de nouveau |
| Lombardie, Vallée d'Aoste, Trentin | inconnues | Non lue | À confirmer |
| Nouveau catasto italien 2015 | 2005-2011 | Introuvable | Non |

## Ce qui est certain, ce qui ne l'est pas

France, première demande : rien n'est utilisable aujourd'hui. L'inventaire de référence (Gardent et al. 2014, quatre dates entre 1967 et 2009) existe, mais je n'ai trouvé ni lien de téléchargement ni licence : la page HAL est protégée par un anti-robot (rien contourné), data.gouv.fr ne renvoie aucun jeu de contours (requêtes « glacier » et « glaciers »), et l'enregistrement Zenodo 3925378 ne contient que la liste CSV des glaciers de 2003, sans géométrie. La seule donnée française à contours ouverte lue est l'inventaire Sentinel-2 de 2015 : 227,1 km² pour la France d'après l'article (ESSD 12, 1805), une seule date. Rien ne permet donc, pour le Mont-Blanc, les Écrins ou la Vanoise, d'afficher un avant/après sans une seconde source.

Les pages d'inventaire italien (Smiraglia et Diolaiuti 2015) et des régions Lombardie et Vallée d'Aoste n'ont donné ni fichier ni licence de contours. La fiche INSPIRE de la Lombardie n'a pas pu être ouverte (adresse injoignable depuis ici). Le géoportail lombard cite deux licences, CC BY 4.0 et CC BY-NC-ND 4.0 : la seconde interdit l'usage commercial et la version modifiée, donc la licence de ce jeu doit être lue avant tout.

Le seul massif hors Suisse où je trouve ensemble plusieurs dates, une licence ouverte nommée et un fichier de petit poids est le Haut-Adige, puis l'Autriche.

## Recommandation (à valider par la personne, demande 4.12)

1. **Haut-Adige d'abord** (Zenodo 7615565, CC BY 4.0) : 1997, 2005 et 2017, même méthode (« homogénéisée »), codes WGMS/CGI par glacier. Poids annoncé : 1,8 Mo + 2,6 Mo + 2,8 Mo en zip (7,7 Mo avec readme et tableur), avant simplification. Massifs couverts : Ortles/Cevedale côté haut-adigeois, Ötztal et Zillertal côté sud, une petite part des Dolomites. L'Ortles côté Lombardie et Trentin n'est pas couvert.
2. **Autriche ensuite** : GI 1 (1969) ou GI 3 (2006) avec GI 5 (2021-2023) pour Ötztal, Stubai, Zillertal, Hohe Tauern. GI 1 à GI 3 est en CC BY 3.0 (attribution), GI 5 en CC BY 4.0. Poids : GI 3 seul 11,1 Mo ; GI 5 et GI 1 non annoncés.
3. **France** : seulement après réponse de l'IGE ou de GLIMS (demande 4.13). En attendant, l'inventaire Sentinel-2 de 2015 pourrait servir de date récente si une date ancienne ouverte se trouve : rien ne le permet encore.

Ce qui bloque : (a) l'appariement. Chez GLAMOS, le code SGI relie un contour à ses séries ; ici les codes diffèrent d'une source à l'autre (WGMS/CGI au Haut-Adige, identifiants propres en Autriche), donc l'appariement 2 dates doit être refait par source, sans garantie de comparabilité ; (b) la comparabilité des dates : 1997, 2005 et 2017 sont calculés par la même méthode, mais GI 1 (1969, cartes et orthophotos) et GI 5 (2021-2023, lidar et imagerie) ne le sont pas, à dire à l'écran comme pour GLAMOS ; (c) aucune série de longueur de front équivalente à GLAMOS n'a été cherchée ici : sans elle, les lignes « recul des fronts » n'existeraient pas hors Suisse ; (d) la carte de la fiche dit encore que les glaciers français et italiens ne sont pas lus : à garder tant que la France n'est pas couverte.

## Ce que je n'ai pas pu lire

- HAL, notice de Gardent et al. 2014 : accès refusé par un anti-robot (Anubis), rien contourné.
- Fiches INSPIRE de la Lombardie et de la Vallée d'Aoste (inspire-geoportal.ec.europa.eu) : adresse injoignable depuis cet environnement, vues seulement par résultats de recherche.
- Page GLIMS d'accueil renvoie vers NSIDC ; la politique de données de NSIDC n'indique aucune licence, la page « Data Policies » liée n'a pas été lue.
- Page du guide RGI, région 11 (rgidata.org) : redirigée, non relue (déjà lue le 16/12/2026).
- Pages des services WMS/WFS de la province de Bolzano : seule la fiche de métadonnées a été lue, aucun appel fait.
- Le fichier de l'article Galos et al. 2022 (Geografia Fisica e Dinamica Quaternaria) et le readme du Zenodo n'ont pas été ouverts : méthode et limites à lire avant tout calcul.
- Autre Autriche : un « GI 4 » (Buckel et Otto, 2018, contours de 2015) n'a été vu que dans un preprint ; hébergement et licence non vérifiés.

## Étapes suivantes si la personne dit oui

Lire le readme et le rapport technique du Zenodo Haut-Adige, noter le format et les codes, écrire le script de préparation (simplification à 25 m comme GLAMOS, 4 décimales), puis un lot de code séparé pour la carte et la fiche. Aucune de ces étapes n'est commencée.
