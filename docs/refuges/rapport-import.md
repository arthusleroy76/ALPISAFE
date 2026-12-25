# Catalogue des refuges et abris : rapport d'import du 2026-12-25

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23, lues à partir du 2026-12-25.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7844 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1397 | 114 | 50 | 29 | 1590 |
| CH | 631 | 218 | 37 | 22 | 908 |
| DE | 143 | 62 | 53 | 4 | 262 |
| ES | 110 | 263 | 51 | 0 | 424 |
| FR | 515 | 804 | 550 | 7 | 1876 |
| IT | 1325 | 479 | 112 | 569 | 2485 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 211 | 17 | 11 | 31 | 270 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4333 | 1986 | 865 | 660 | 7844 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 622 | 7844 |
| Altitude | 2973 | 7844 |
| Région | 320 | 7844 |
| Massif (France seulement) | 429 | 1876 |
| Période habituelle | 7219 | 7844 |
| Capacité | 5941 | 7844 |
| Espace hiver (oui ou non) | 7624 | 7844 |
| Exploitant reconnu | 6698 | 7844 |
| Service « douche » (oui ou non) | 7266 | 7844 |
| Service « toilettes » (oui ou non) | 7481 | 7844 |
| Service « chauffage » (oui ou non) | 6769 | 7844 |
| Service « matelas » (oui ou non) | 7589 | 7844 |
| Service « repas » (oui ou non) | 7617 | 7844 |
| Service « electricite » (oui ou non) | 7595 | 7844 |
| Service « fauteuil » (oui ou non) | 7519 | 7844 |
| Site | 5563 | 7844 |
| Numéro refuges.info | 624 | 1876 |
| check_date (aucune information confirmée) | 7626 | 7844 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 52 |
| même référence | 1 |

Une structure n'est écartée que si l'autre de la paire est de même nature, sans local d'hiver d'un seul côté, et de même nom (300 m au plus) ou, à moins de 50 m, avec un nom manquant. La fiche déjà publiée reste.

Paires à relire (`a-relire.json`) : 276. Structures écartées du catalogue : 67. Paires publiées toutes les deux : 209.

| Motif | Nombre |
|---|---|
| à moins de 50 m (les deux publiées) | 145 |
| à moins de 50 m, nom manquant (une écartée) | 65 |
| nom proche (les deux publiées) | 64 |
| même nom (une écartée) | 2 |

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |

## Depuis l'import précédent

Ajouts : 0. Disparues de la source : 0. Revenues : 0. Fondues ou écartées : 0.


## Poids

48 fichiers de cases, 5159 Ko au total ; la plus grosse, N45E006, 304 Ko.
`points.json` (carte et recherche) : 600 Ko, 190 Ko compressé (gzip).
