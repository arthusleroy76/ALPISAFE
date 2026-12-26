# Catalogue des refuges et abris : rapport d'import du 2026-12-26

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-23, lues à partir du 2026-12-25.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7813 structures, dont 0 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1382 | 113 | 50 | 29 | 1574 |
| CH | 629 | 217 | 36 | 22 | 904 |
| DE | 143 | 62 | 53 | 4 | 262 |
| ES | 109 | 264 | 50 | 0 | 423 |
| FR | 513 | 803 | 550 | 7 | 1873 |
| IT | 1321 | 476 | 112 | 569 | 2478 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 211 | 17 | 11 | 31 | 270 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4309 | 1981 | 863 | 660 | 7813 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 610 | 7813 |
| Altitude | 2945 | 7813 |
| Région | 320 | 7813 |
| Massif (France seulement) | 429 | 1873 |
| Période habituelle | 7187 | 7813 |
| Capacité | 5909 | 7813 |
| Espace hiver (oui ou non) | 7593 | 7813 |
| Exploitant reconnu | 6668 | 7813 |
| Service « douche » (oui ou non) | 7235 | 7813 |
| Service « toilettes » (oui ou non) | 7450 | 7813 |
| Service « chauffage » (oui ou non) | 6737 | 7813 |
| Service « matelas » (oui ou non) | 7557 | 7813 |
| Service « repas » (oui ou non) | 7586 | 7813 |
| Service « electricite » (oui ou non) | 7564 | 7813 |
| Service « fauteuil » (oui ou non) | 7488 | 7813 |
| Site | 5538 | 7813 |
| Numéro refuges.info | 621 | 1873 |
| check_date (aucune information confirmée) | 7595 | 7813 |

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

`decisions-doublons.json` : 240 décisions. « meme » fusionne sur la base de `garder`, « annexe » laisse `autre` hors du catalogue, « distincts » publie les deux sans doute entre elles. « meme » et « annexe » restent sans effet quand les deux objets sont à plus de 500 m.

| Décision | Au fichier | Appliquées | Objets à plus de 500 m | Sans objet |
|---|---|---|---|---|
| meme | 44 | 44 | 0 | 0 |
| annexe | 41 | 41 | 0 | 0 |
| distincts | 155 | 155 | 0 | 0 |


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

22 identifiants retirés mènent à la fiche qui les réunit (`moved` dans `index.json`). À chaque import, un identifiant retiré dont une référence OpenStreetMap est portée par une autre fiche y entre ; il en sort si cette fiche n'existe plus ou s'il est republié. Sans fiche qui porte sa référence (objet écarté ou annexe), aucune entrée.

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |
| écarté à la main | 13 |

## Depuis l'import précédent

Ajouts : 0. Disparues de la source : 0. Revenues : 0. Fondues ou écartées : 13.

Fondues ou écartées : r27e367f64cc6, r2ee913bc588b, r31e5b64b5ec9, r32e91a08648b, r35e5bc975ac9, r35eb5d58638d, r36e5be2a57c9, r36eb5eeb648d, r37eb607e618d, ra3f087b0d588, ra6ee4dd2d086, ra7f08dfcd988, racde2927d9cc.

## Poids

48 fichiers de cases, 5155 Ko au total ; la plus grosse, N45E006, 304 Ko.
`points.json` (carte et recherche) : 598 Ko, 190 Ko compressé (gzip).
