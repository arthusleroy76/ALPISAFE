# Organismes publics et catalogue des refuges : rapport d'import

Écrit par `scripts/refuges-officiels.mjs`. Le catalogue OpenStreetMap n'est pas modifié : ces données forment une base à part, dans `public/data/refuges-officiels/`, reliée par identifiant.

## Par source

| Source | Licence | Données du | Téléchargé le | Lues | Dans nos cases | Reliées | À relire | Nommées sans structure à 300 m (dans nos cases) | Sans nom (dans nos cases) |
|---|---|---|---|---|---|---|---|---|---|
| IGN, BD TOPO | Licence Ouverte 2.0 | 2026-11-12 | 2026-12-25 | 2571 | 1859 | 951 | 29 | 495 | 379 |
| Province autonome de Trente, refuges et bivouacs | CC0 1.0 | 2021-01-01 | 2026-12-25 | 191 | 191 | 161 | 4 | 20 | 0 |
| Région de Vénétie, bivouacs et casere de montagne | IODL 2.0 | 2019-01-02 | 2026-12-25 | 79 | 79 | 64 | 6 | 9 | 0 |
| swisstopo et Club Alpin Suisse, hébergements d’hiver | Opendata BY | 2026-11-10 | 2026-12-25 | 503 | 501 | 354 | 7 | 137 | 0 |

## Règle

Reliée si une seule structure convient et n'est réclamée que par une fiche de la même source : même nom distinctif à 150 m au plus, ou nom inclus dans l'autre (un mot commun de 4 lettres au moins) à 50 m au plus ; jamais entre un bivouac et un refuge, un refuge gardé et un abri, un local d'hiver ou une annexe et le refuge. Une fiche sans nom n'est jamais reliée par la règle. Une décision relue à la main passe avant elle.

## Décisions relues à la main

`decisions-officiel.json` : 183 décisions. Une structure désignée est reliée malgré le nom ou la nature, à 300 m au plus, et aucune autre fiche de la même source ne peut la réclamer ; « jamais reliée » retire la fiche de la liste à relire.

| Source | Au fichier | Reliées par décision | Jamais reliées | Sans objet |
|---|---|---|---|---|
| IGN, BD TOPO | 108 | 103 | 5 | 0 |
| Province autonome de Trente, refuges et bivouacs | 20 | 14 | 6 | 0 |
| Région de Vénétie, bivouacs et casere de montagne | 16 | 16 | 0 | 0 |
| swisstopo et Club Alpin Suisse, hébergements d’hiver | 39 | 36 | 3 | 0 |

## À relire (`officiel-a-relire.json`)

| Motif | Nombre |
|---|---|
| nom différent | 38 |
| nom inclus, à plus de 50 m ou autre sorte de lieu | 6 |
| plusieurs candidats | 2 |

## Altitudes qui diffèrent de plus de 50 m (13)

Aucune n'est corrigée : la fiche montre les deux.

| Source | Nom de la source | Altitude | Nom au catalogue | Altitude | Identifiant |
|---|---|---|---|---|---|
| trente | VALLACCIA | 2195 | Rifugio Vallaccia | 2275 | r5bb289531725 |
| trente | LATEMAR - "A. SIEFF" | 2365 | Bivacco Latemar Attilio Sieff | 2306 | r6e80b87181cb |
| trente | BAITA VANESI | 900 | Baito Vanesi | 828 | r8ce19765cfd8 |
| trente | LA MONTANARA | 1512 | Rifugio La Montanara | 1575 | r90b6f442989b |
| trente | CARLO MINAZIO | 2230 | Bivacco Carlo Minazio | 2294 | rae31100e5d5d |
| trente | VAL DI FUMO | 1910 | Rifugio Val Di Fumo | 1997 | rb09056e72e9a |
| trente | RENATO REALI | 2595 | Bivacco Renato Reali | 2650 | rbe35dc83b07b |
| trente | CUNELLA - "C.B. COVA" | 2150 | Bivacco Cunella | 2245 | rd6a425f222df |
| venetie | PIANEZZA | 1725 | Baita Pianezza | 1656 | r2663c625a385 |
| venetie | COL MONT | 1954 | Baita Colmont | 1854 | r8e9c68f38d8c |
| venetie | CAMPIGAT | 1880 | Malga Casera Campigàt | 1801 | rb4a59d5c2664 |
| venetie | COZZOLINO Enzo | 1398 | Bivacco Enzo Cozzolino | 1545 | rdd59d0b64438 |
| venetie | VOLTOLINA Leo e Gino | 2082 | Bivacco Voltolina | 2165 | rea3f03214cdd |

## Poids

30 fichiers de cases, 359.9 Ko au total ; la plus grosse, 55.9 Ko. `index.json` : 1.7 Ko. Une fiche ouverte charge l'index et au plus une case.
