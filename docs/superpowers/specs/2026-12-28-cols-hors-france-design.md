# Cols et routes hors de France (lot 31, 28/12/2026)

## Besoin

Le bloc « Routes et cols » ne lisait que la France et la province de Bolzano. Ailleurs, il ne disait rien.

## Sources

Voir `sources-et-licences.md`, « Cols et routes hors de France ».

- OpenStreetMap, restrictions saisonnières déclarées sur les cols et les routes : fichier préparé `public/data/cols/cols-osm.json`.
- Gobierno de Navarra, incidents routiers, par le relais `/api/routes/navarre`.

## Pourquoi un fichier préparé

Une recherche Overpass autour d'un départ prenait 24 à 45 s dans les Alpes le 28/12/2026, pour 40 s accordées au relais. Le fichier se charge en une fois, sans appel à un tiers, et la recherche se fait sur l'appareil. En échange, les déclarations datent de la préparation.

## Préparation

`scripts/cols-osm.mjs` interroge 13 carreaux (`COLS_TILES`), une requête à la fois, et n'écrit rien si un carreau manque après trois essais ou si le fichier atteint 300 Ko. La logique est dans `logique/cols-build.ts`, non envoyée au navigateur. À relancer chaque automne : `node scripts/cols-osm.mjs --cache=<dossier vide>`.

## Règles

- Chargé après l'appui sur le bouton, seulement si le départ est dans l'emprise du fichier et n'est pas situé seulement en France (limites Natural Earth).
- Saisonnier : valeur conditionnelle qui cite un mois, une saison ou la neige ; `*:winter` différent de `yes` ; `seasonal` différent de `no` ; `winter_service=no` et `snowplowing=no`. Une condition d'horaire ou de poids est ignorée.
- Traduites : `no @ (mois-mois)` avec ou sans jour, `no @ winter`, `*:winter=no`, `seasonal=yes`, route non déneigée. Toute autre forme : « Forme non interprétée ». La valeur brute est toujours affichée.
- Un col est un nœud `mountain_pass` posé sur une route ; il reprend les tronçons déclarés à moins de 1,5 km. Sans mention propre, l'écran dit qu'elle vient d'une route voisine. Les autres tronçons sont réunis par numéro ou nom, mêmes étiquettes, à moins de 4 km : deux points au plus par groupe.
- La date de la base est affichée ; au-delà de 12 mois, le fichier est dit ancien.
- Navarre : une ligne du fichier, un incident. Heure sans fuseau, affichée telle quelle ; au-delà d'un jour, « fichier ancien ».
- Synthèse : ni la Navarre ni OpenStreetMap ne couvrent un pays ; la rubrique reste « partielle » hors des territoires couverts et nomme ce qui a été lu.
- Jamais « ouvert », jamais de date de réouverture.
- Textes : avis `mountain-expert` du 28/12/2026.

## Poids

Tout se charge après l'appui sur le bouton. L'adresse de la Navarre reste côté serveur, hors de `providers`.
