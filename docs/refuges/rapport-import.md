# Catalogue des refuges et abris : rapport d'import du 2027-01-02

Écrit par `scripts/refuges-catalogue.mjs`. Source : OpenStreetMap (ODbL), données du 2026-12-31, lues à partir du 2027-01-02.

## Zones

49 cases lues sur 49. Cases non lues (leur contenu n'est pas connu) : aucune.
Les cases sont des rectangles : elles prennent aussi du relief hors des deux massifs (Jura, Forêt-Noire, Préalpes, plaines voisines).

## Comptes

7810 structures, dont 2 marquées absentes de la source. Une structure frontalière compte dans chacun de ses pays.
« bivouac » vient de la balise `shelter_type=bivouac` ou du nom (« Bivacco », « Biwak ») d'une cabane ou d'un abri. Une balise de refuge n'est jamais contredite par le nom.

| Pays | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| AD | 5 | 29 | 1 | 0 | 35 |
| AT | 1382 | 113 | 50 | 29 | 1574 |
| CH | 629 | 217 | 36 | 22 | 904 |
| DE | 143 | 62 | 53 | 4 | 262 |
| ES | 108 | 266 | 51 | 0 | 425 |
| FR | 510 | 802 | 550 | 7 | 1869 |
| IT | 1322 | 474 | 112 | 569 | 2477 |
| LI | 2 | 1 | 0 | 0 | 3 |
| SI | 211 | 17 | 11 | 31 | 270 |

|  | refuge | cabane | abri | bivouac | total |
|---|---|---|---|---|---|
| Toutes | 4306 | 1980 | 864 | 660 | 7810 |

## Champs manquants

| Champ | Manquant | Sur |
|---|---|---|
| Nom | 606 | 7810 |
| Altitude | 2942 | 7810 |
| Région | 320 | 7810 |
| Massif (France seulement) | 429 | 1869 |
| Période habituelle | 7184 | 7810 |
| Capacité | 5909 | 7810 |
| Espace hiver (oui ou non) | 7590 | 7810 |
| Exploitant reconnu | 6665 | 7810 |
| Service « douche » (oui ou non) | 7232 | 7810 |
| Service « toilettes » (oui ou non) | 7447 | 7810 |
| Service « chauffage » (oui ou non) | 6733 | 7810 |
| Service « matelas » (oui ou non) | 7554 | 7810 |
| Service « repas » (oui ou non) | 7572 | 7810 |
| Service « electricite » (oui ou non) | 7560 | 7810 |
| Service « fauteuil » (oui ou non) | 7485 | 7810 |
| Site | 5532 | 7810 |
| Numéro refuges.info | 617 | 1869 |
| check_date (aucune information confirmée) | 7572 | 7810 |

## Valeurs lues

Fiches publiées portant chaque valeur. `cuisine`, `nuitee=gratuite` et `fermeACle=non` ne sont gardées que pour les cabanes, abris et bivouacs.

| Champ | Valeur | Fiches |
|---|---|---|
| lits | un nombre | 592 |
| capaciteHiver | un nombre | 255 |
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
| nuitee | gratuite | 460 |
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

## Téléphones et e-mails des refuges

Publiés : numéros fixes et adresses au nom d'une fonction ou du lieu, sur les seules fiches « refuge ». Retenus : tout le reste (mobile, indicatif absent ou inconnu, adresse nominative), compté sur les objets lus, jamais recopié.

| Contact | Publiés | Retenus |
|---|---|---|
| Téléphone | 1169 | 968 |
| E-mail | 975 | 291 |

## Nombres retenus pour vérification

Quand une capacité du local d'hiver lue dans OpenStreetMap dépasse la capacité lue dans OpenStreetMap pour la même fiche, aucun des deux nombres n'est publié : la source se contredit et rien ne dit lequel est faux. Le reste de la fiche est gardé.

| Fiche | Objet OpenStreetMap | Capacité | Capacité du local d'hiver |
|---|---|---|---|
| r6f2688077e4e Rifugio Marco e Rosa | way/151620600 | 48 | 50 |
| r71ae37c59483 Rifugio Tomeo | node/939635834, way/333540675 | 20 | 27 |
| rc604c9a00a21 Rifugio Capanna Giovanni Gnifetti | way/149862628 | 4 | 176 |

Fiches de nature « refuge » dont la capacité du local d'hiver égale la capacité : 52. Rien n'est retiré. Une telle égalité est plausible pour une cabane ouverte toute l'année sans gardien, à vérifier à la source pour un refuge gardé en saison.

| Nom | Objet OpenStreetMap | Nombre |
|---|---|---|
| Alp di Fora | node/1455771718 | 16 |
| Ammertenhütte | node/11061456405 | 8 |
| Bivouac du Dolent | way/346317094 | 12 |
| Cabane Barraud | way/117172849 | 32 |
| Cabane CAS du Mont d'Or | way/235994316 | 24 |
| Cabane Chalet-Neuf | way/236150624 | 32 |
| Cabane de la Videmanette | way/117199563 | 18 |
| Capanna Albagno | node/1444601155, way/333351702 | 28 |
| Capanna Alpe Arena | node/3264446971 | 30 |
| Capanna Alpe di Lèis | way/333481247 | 14 |
| Capanna Alpe Saléi | node/2602026874 | 30 |
| Capanna Cava | node/2323746001 | 50 |
| Capanna Dötra | node/456418356 | 34 |
| Capanna Garzonera | node/3405828416 | 20 |
| Capanna Leit | node/929432254 | 64 |
| Capanna Mognone | node/1444317646 | 12 |
| Capanna Orino | node/1444373827 | 12 |
| Capanna Osola | way/415784209 | 18 |
| Capanna Prodör | way/397752598 | 42 |
| Capanna Ribia | node/2470070886 | 12 |
| Capanna Soveltra | node/2949459124 | 28 |
| CAS Chalet Lacombe | way/98328700 | 22 |
| Chamonas d'Ela CAS | way/329985499 | 26 |
| Col de la Dent Blanche CAS Bivouac | node/502559811 | 15 |
| Dammahütte SAC | node/502559776 | 20 |
| Eiger-Ostegghütte | node/505804029 | 12 |
| Engelhornhütte | node/502925545 | 50 |
| Fergenhütte | way/328299240 | 21 |
| Gitschenhörelihütte | way/117573688 | 15 |
| Gruebenhütte | node/3335142697 | 16 |
| Guggihütte | node/502559863 | 24 |
| Heftihütte | way/467632579 | 12 |
| Hospice du Grand Saint-Bernard | way/87386060 | 104 |
| Jurahaus | way/368509808 | 35 |
| L'Aiguillette à la Singla CAS Bivouac | node/502559966 | 12 |
| Lohnerhütte SAC | way/387157494 | 18 |
| Nuova Capanna Gesero in località Biscia m.2003 | node/7827681685 | 32 |
| Ramozhütte | way/293444439 | 23 |
| Refuge de Chalin | node/4411036267 | 8 |
| Refuge de Pierredar | node/458393162 | 22 |
| Refuge Durier | way/303225740 | 12 |
| Refuge Igloo des Pantalons Blancs | node/458867305 | 15 |
| Rifugio Bosio-Galli | way/151537260 | 50 |
| Rifugio Föisc | node/765901189 | 8 |
| Rifugio Gerli Porro | way/128816019 | 60 |
| Rifugio Jean-Antoine Carrel | way/254529621 | 60 |
| Rifugio Walter Bonatti | way/147536904 | 7 |
| Rottalhütte SAC | way/222981226 | 28 |
| Schalijochbiwak | way/442266686 | 8 |
| Schmadrihütte | way/222982916 | 8 |
| Silberhornhütte SAC | way/548515389 | 10 |
| Treschhütte SAC | node/6685270348 | 32 |

## Doublons

| Fusions automatiques | Nombre |
|---|---|
| même nom, même nature, 150 m au plus | 53 |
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

28 identifiants retirés mènent à la fiche qui les réunit (`moved` dans `index.json`). À chaque import, un identifiant retiré dont une référence OpenStreetMap est portée par une autre fiche y entre ; il en sort si cette fiche n'existe plus ou s'il est republié. Sans fiche qui porte sa référence (objet écarté ou annexe), aucune entrée.

## Rejets

| Motif | Nombre |
|---|---|
| accès privé ou interdit | 250 |
| hors des pays de la zone | 88 |
| écarté à la main | 13 |

## Depuis l'import précédent

Ajouts : 4. Disparues de la source : 2. Revenues : 0. Fondues ou écartées : 0.

Disparues : r732115d99979, rc92d7d728a7e.

## Changements enregistrés

Aucun.

## Poids

48 fichiers de cases, 5960 Ko au total ; la plus grosse, N45E006, 355 Ko.
`points.json` (carte et recherche) : 596 Ko, 190 Ko compressé (gzip).
