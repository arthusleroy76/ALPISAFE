# Catalogue des refuges et abris : rapport d'import du 2026-12-25

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23, lues à partir du 2026-12-25.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7826 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1395 | 113 | 50 | 29 | 1587 |
| CH | 629 | 217 | 36 | 22 | 904 |
| DE | 143 | 62 | 53 | 4 | 262 |
| ES | 109 | 264 | 50 | 0 | 423 |
| FR | 513 | 803 | 550 | 7 | 1873 |
| IT | 1321 | 476 | 112 | 569 | 2478 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 211 | 17 | 11 | 31 | 270 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4322 | 1981 | 863 | 660 | 7826 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 610 | 7826 |
| Altitude | 2958 | 7826 |
| Région | 320 | 7826 |
| Massif (France seulement) | 429 | 1873 |
| Période habituelle | 7200 | 7826 |
| Capacité | 5922 | 7826 |
| Espace hiver (oui ou non) | 7606 | 7826 |
| Exploitant reconnu | 6681 | 7826 |
| Service « douche » (oui ou non) | 7248 | 7826 |
| Service « toilettes » (oui ou non) | 7463 | 7826 |
| Service « chauffage » (oui ou non) | 6750 | 7826 |
| Service « matelas » (oui ou non) | 7570 | 7826 |
| Service « repas » (oui ou non) | 7599 | 7826 |
| Service « electricite » (oui ou non) | 7577 | 7826 |
| Service « fauteuil » (oui ou non) | 7501 | 7826 |
| Site | 5548 | 7826 |
| Numéro refuges.info | 621 | 1873 |
| check_date (aucune information confirmée) | 7608 | 7826 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 52 |
| décision relue | 44 |
| même référence | 1 |

Hors décisions relues à la main (ci-dessous), une structure n'est écartée que si l'autre de la paire est de même nature, sans local d'hiver d'un seul côté, et de même nom (300 m au plus) ou, à moins de 50 m, avec un nom manquant. La fiche déjà publiée reste.

Paires à relire (`a-relire.json`) : 9. Structures écartées du catalogue : 0. Paires publiées toutes les deux : 9.

| Motif | Nombre |
|---|---|
| à moins de 50 m (les deux publiées) | 6 |
| nom proche (les deux publiées) | 3 |

## Décisions relues à la main

`decisions-doublons.json` : 267 décisions. « meme » fusionne sur la base de `garder`, « annexe » laisse `autre` hors du catalogue, « distincts » publie les deux sans doute entre elles. « meme » et « annexe » restent sans effet quand les deux objets sont à plus de 500 m.

| Décision | Au fichier | Appliquées | Objets à plus de 500 m | Sans objet |
|---|---|---|---|---|
| meme | 44 | 44 | 0 | 0 |
| annexe | 41 | 41 | 0 | 0 |
| distincts | 182 | 182 | 0 | 0 |


## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |

## Depuis l'import précédent

Ajouts : 4. Disparues de la source : 0. Revenues : 0. Fondues ou écartées : 22.

Fondues ou écartées : r473bb6c4eb07, rbb19c8f74efa, r7d33771eb38d, r8408d39c75d4, r373da61ba53f, r0b20b7a35845, r455cadba02de, r23269c2945f9, r7039c1b07a5c, r72aa2cf47f82, r6520205976d2, rad44787ed94a, r0a227204594b, r20acbd68e6be, rb36f9f1d454b, rf20ece3dd661, r2ee6ae7f492c, r491e7c9c65d6, rba0d993824fd, rb047cf44a094, r3b159147c5c1, re305c66cbbe5.

## Poids

48 fichiers de cases, 5161 Ko au total ; la plus grosse, N45E006, 304 Ko.
`points.json` (carte et recherche) : 599 Ko, 190 Ko compressé (gzip).
