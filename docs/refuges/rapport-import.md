# Catalogue des refuges et abris : rapport d'import du 2026-12-25

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7821 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1397 | 113 | 50 | 29 | 1589 |
| CH | 628 | 216 | 37 | 22 | 903 |
| DE | 143 | 61 | 53 | 4 | 261 |
| ES | 110 | 263 | 51 | 0 | 424 |
| FR | 513 | 801 | 548 | 7 | 1869 |
| IT | 1320 | 479 | 112 | 567 | 2478 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 209 | 17 | 11 | 31 | 268 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4321 | 1979 | 863 | 658 | 7821 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 622 | 7821 |
| Altitude | 2962 | 7821 |
| Région | 318 | 7821 |
| Massif (France seulement) | 427 | 1869 |
| Période habituelle | 7196 | 7821 |
| Capacité | 5922 | 7821 |
| Espace hiver (oui ou non) | 7601 | 7821 |
| Exploitant reconnu | 6677 | 7821 |
| Site | 5543 | 7821 |
| Numéro refuges.info | 620 | 1869 |
| check_date (aucune information confirmée) | 7623 | 7821 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 51 |
| même référence | 1 |

Paires à relire (`a-relire.json`) : 273. Structures écartées du catalogue : 91. Paires publiées toutes les deux : 182.

| Motif | Nombre |
|---|---|
| à moins de 50 m, deux noms ou deux natures (les deux publiées) | 144 |
| à moins de 50 m, même nature, nom manquant ou identique (une écartée) | 65 |
| nom proche (les deux publiées) | 38 |
| nom proche (une écartée) | 26 |

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |

## Depuis l'import précédent

Premier import : rien à comparer.


## Poids

48 fichiers de cases, 4632 Ko au total ; la plus grosse, N45E006, 277 Ko.
