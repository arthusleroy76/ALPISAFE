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

- Chargé après l'appui sur le bouton, dès que le cercle de 30 km touche un carreau et déborde de la France, quelle que soit la zone du départ : depuis Chamonix, Modane ou Briançon, les restrictions italiennes et suisses voisines sont cherchées. Le côté français est retiré du fichier à la préparation, et l'écran renvoie à l'IGN.
- Si une partie du cercle, hors de France, sort des carreaux (16 points regardés), l'écran dit qu'elle n'a pas été cherchée et la rubrique reste partielle.
- Saisonnier : valeur conditionnelle dont une règle cite un mois, une saison ou la neige et revient chaque année ; `*:winter` différent de `yes` ; `seasonal` différent de `no` ; `winter_service=no` et `snowplowing=no`. Est écartée une règle qui porte une année (travaux, fermeture ponctuelle, passée ou non), des horaires autres que `00:00-24:00` ou des jours de la semaine autres que `Mo-Su` (école, livraison, nuit). Au fichier du 28/12/2026 : 145 mentions retirées (dont 100 datées), 570 entrées ramenées à 428.
- Traduites : `no @ (mois-mois)` avec ou sans jour, `no @ winter`, `*:winter=no`, `seasonal=yes`, route non déneigée. Toute autre forme, dont un jour d'un seul côté ou un jour impossible : « Forme non interprétée ». La valeur brute est toujours affichée ; deux valeurs qui se lisent pareil partagent une phrase.
- À l'écran, les tronçons de même numéro et mêmes étiquettes distants de moins de 5 km ne font qu'une ligne, au plus proche, avec tous leurs noms. Les tronçons sans nom ni numéro qui portent exactement les mêmes étiquettes, de proche en proche à moins de 5 km, font aussi une seule ligne qui dit leur nombre (le résumé compte les lignes) ; les cols et les routes nommées sans numéro ne sont jamais réunis.
- Un col est un nœud `mountain_pass` posé sur une route ; il reprend les tronçons déclarés à moins de 1,5 km. Sans mention propre, l'écran dit qu'elle vient d'une route voisine. Les autres tronçons sont réunis par numéro ou nom, mêmes étiquettes, à moins de 4 km : deux points au plus par groupe.
- La date de la base est affichée ; au-delà de 12 mois, le fichier est dit ancien.
- Navarre : une ligne du fichier, un incident. Une ligne sans position lisible est comptée et dite à l'écran, et la rubrique reste partielle. Un incident daté du jour n'est jamais « Prévu ». Heure sans fuseau, affichée telle quelle ; au-delà d'un jour, « fichier ancien ».
- Synthèse : ni la Navarre ni OpenStreetMap ne couvrent un pays ; la rubrique reste « partielle » hors des territoires couverts et nomme ce qui a été lu.
- La phrase de synthèse sur les routes dit où les restrictions d’OpenStreetMap sont cherchées, que ce n’est pas l’état du jour, et hors de quels secteurs aucune source n’est lue ; elle ne promet rien pour un secteur dont la source serait coupée.
- Jamais « ouvert », jamais de date de réouverture.
- Textes : avis `mountain-expert` du 28/12/2026.

## Poids

Tout se charge après l'appui sur le bouton. L'adresse de la Navarre reste côté serveur, hors de `providers`.
