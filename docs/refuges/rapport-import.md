# Catalogue des refuges et abris : rapport d'import du 2026-12-27

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23, lues à partir du 2026-12-25.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7807 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1382 | 113 | 50 | 29 | 1574 |
| CH | 629 | 217 | 36 | 22 | 904 |
| DE | 143 | 62 | 53 | 4 | 262 |
| ES | 109 | 264 | 50 | 0 | 423 |
| FR | 511 | 802 | 550 | 7 | 1870 |
| IT | 1320 | 474 | 112 | 569 | 2475 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 211 | 17 | 11 | 31 | 270 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4306 | 1978 | 863 | 660 | 7807 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 607 | 7807 |
| Altitude | 2940 | 7807 |
| Région | 320 | 7807 |
| Massif (France seulement) | 429 | 1870 |
| Période habituelle | 7181 | 7807 |
| Capacité | 5903 | 7807 |
| Espace hiver (oui ou non) | 7587 | 7807 |
| Exploitant reconnu | 6662 | 7807 |
| Service « douche » (oui ou non) | 7229 | 7807 |
| Service « toilettes » (oui ou non) | 7444 | 7807 |
| Service « chauffage » (oui ou non) | 6731 | 7807 |
| Service « matelas » (oui ou non) | 7551 | 7807 |
| Service « repas » (oui ou non) | 7570 | 7807 |
| Service « electricite » (oui ou non) | 7558 | 7807 |
| Service « fauteuil » (oui ou non) | 7482 | 7807 |
| Site | 5533 | 7807 |
| Numéro refuges.info | 618 | 1870 |
| check_date (aucune information confirmée) | 7573 | 7807 |

## Valeurs lues

Fiches publiées portant chaque valeur. `cuisine`, `nuitee=gratuite` et `fermeACle=non` ne sont gardées que pour les cabanes, abris et bivouacs.

| Champ | Valeur | Fiches |
|---|---|---|
| lits | un nombre | 592 |
| capaciteHiver | un nombre | 258 |
| cuisine | oui | 49 |
| cuisine | non | 27 |
| chiens | sur-demande | 114 |
| chiens | non-admis | 7 |
| chiens | admis | 5 |
| chiens | laisse | 1 |
| especes | acceptees | 211 |
| especes | uniquement | 15 |
| carte | oui | 169 |
| carte | non | 59 |
| nuitee | gratuite | 459 |
| nuitee | payante | 347 |
| fermeACle | non | 76 |
| fermeACle | oui | 42 |
| reservationPossible | non | 163 |
| reservationPossible | oui | 85 |
| reservationPossible | membres | 29 |

Un champ qui porte deux valeurs différentes est compté dans chacune ; la fiche dit alors que la source se contredit.

| Champ à deux valeurs | Fiches |
|---|---|
| lits | 1 |
| cuisine | 1 |
| carte | 1 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 52 |
| décision relue | 49 |
| même référence | 1 |

Hors décisions relues à la main (ci-dessous), une structure n'est écartée que si l'autre de la paire est de même nature, sans local d'hiver d'un seul côté, et de même nom (300 m au plus) ou, à moins de 50 m, avec un nom manquant. La fiche déjà publiée reste.

Paires à relire (`a-relire.json`) : 0. Structures écartées du catalogue : 0. Paires publiées toutes les deux : 0.

| Motif | Nombre |
|---|---|

## Décisions relues à la main

`decisions-doublons.json` : 249 décisions. « meme » fusionne sur la base de `garder`, « annexe » laisse `autre` hors du catalogue, « distincts » publie les deux sans doute entre elles. « meme » et « annexe » restent sans effet quand les deux objets sont à plus de 500 m.

| Décision | Au fichier | Appliquées | Objets à plus de 500 m | Sans objet |
|---|---|---|---|---|
| meme | 49 | 49 | 0 | 0 |
| annexe | 42 | 42 | 0 | 0 |
| distincts | 158 | 158 | 0 | 0 |


## Exclusions relues à la main

`decisions-exclusions.json` : 13 objets OpenStreetMap gardés hors du catalogue, chacun avec sa raison et sa preuve (écrites dans le fichier). Un objet écarté est rejeté avant les doublons ; sa fiche déjà publiée est retirée, pas marquée absente de la source. Pour en ajouter un, écrire une ligne `ref`, `nom`, `raison`, `preuve`, puis relancer les deux imports ; une référence citée aussi dans `decisions-doublons.json` arrête l'import.

Écartés (13) :

| Objet | Nom | Raison |
|---|---|---|
| node/13727172219 | Taurer Hüttenzauber / Milena-Hütte | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/13727172220 | Pyrbaumer Hütt'n | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/13727172223 | Haus Ma-Rai | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/13727172224 | Zirbelhütte | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/13727172238 | Wohlfühlhütte Weber | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189904 | Haus Alpenblick | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189911 | Ferienhaus Messner | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189915 | Chalet Montagna | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189924 | Bergliebe | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189928 | Löwenangerhütte | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189935 | Stamperlhütt'n | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189936 | Wuidarahüttn | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |
| node/8040189937 | Chalet Chocolat | maison de vacances à louer du village « Feriendorf TauernGast » (Hohentauern, Autriche), pas un refuge de montagne |

## Anciennes adresses

27 identifiants retirés mènent à la fiche qui les réunit (`moved` dans `index.json`). À chaque import, un identifiant retiré dont une référence OpenStreetMap est portée par une autre fiche y entre ; il en sort si cette fiche n'existe plus ou s'il est republié. Sans fiche qui porte sa référence (objet écarté ou annexe), aucune entrée.

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |
| écarté à la main | 13 |

## Depuis l'import précédent

Ajouts : 0. Disparues de la source : 0. Revenues : 0. Fondues ou écartées : 0.


## Poids

48 fichiers de cases, 5568 Ko au total ; la plus grosse, N45E006, 332 Ko.
`points.json` (carte et recherche) : 596 Ko, 190 Ko compressé (gzip).
