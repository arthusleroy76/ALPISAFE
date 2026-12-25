# Catalogue des refuges et abris : rapport d'import du 2026-12-25

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7754 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » demande une balise explicite (`shelter_type=bivouac`) : un « bivacco » ou « Biwak » balisé cabane ou refuge le reste. 660 noms en portent le mot.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1397 | 111 | 75 | 0 | 1583 |
| CH | 628 | 226 | 45 | 0 | 899 |
| DE | 143 | 61 | 57 | 0 | 261 |
| ES | 110 | 263 | 48 | 0 | 421 |
| FR | 511 | 793 | 540 | 0 | 1844 |
| IT | 1320 | 820 | 309 | 0 | 2449 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 209 | 26 | 33 | 0 | 268 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4319 | 2329 | 1106 | 0 | 7754 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 595 | 7754 |
| Altitude | 2916 | 7754 |
| Région | 318 | 7754 |
| Massif (France seulement) | 426 | 1844 |
| Période habituelle | 7132 | 7754 |
| Capacité | 5874 | 7754 |
| Espace hiver (oui ou non) | 7537 | 7754 |
| Exploitant reconnu | 6618 | 7754 |
| Site | 5482 | 7754 |
| Numéro refuges.info | 606 | 1844 |
| check_date (aucune information confirmée) | 7557 | 7754 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 50 |
| même référence | 1 |

Paires à relire (`a-relire.json`) : 273. Structures écartées du catalogue : 159. Paires publiées toutes les deux : 114.

| Motif | Nombre |
|---|---|
| à moins de 50 m, deux noms différents (les deux publiées) | 114 |
| à moins de 50 m, nom manquant ou identique (une écartée) | 94 |
| nom proche (une écartée) | 65 |

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |

## Depuis l'import précédent

Premier import : rien à comparer.


## Poids

48 fichiers de cases, 4594 Ko au total ; la plus grosse, N45E006, 273 Ko.
