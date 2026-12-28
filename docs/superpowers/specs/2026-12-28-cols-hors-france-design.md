# Cols et routes hors de France (lot 31, 28/12/2026)

## Besoin

Le bloc « Routes et cols » ne lisait que la France et la province de Bolzano. Ailleurs, il ne disait rien.

## Sources

Voir `sources-et-licences.md`, « Cols et routes hors de France ».

- OpenStreetMap, restrictions saisonnières déclarées sur les cols et les routes, par le relais `/api/osm` (type `cols`).
- Gobierno de Navarra, incidents routiers, par le relais `/api/routes/navarre`.

## Règles

- Secteur OpenStreetMap : le rayon de 30 km déborde du contour IGN. Les réponses situées seulement en France (limites Natural Earth, marge de 2 km) sont écartées, la BD TOPO les couvre. Si les limites ne chargent pas, tout est gardé.
- Secteur Navarre : rectangle de la région élargi d'environ 30 km.
- Saisonnier : valeur conditionnelle qui cite un mois, une saison ou la neige ; `*:winter` différent de `yes` ; `seasonal` différent de `no`. Une condition d'horaire ou de poids est ignorée.
- Traduites : `no @ (mois-mois)` avec ou sans jour, `no @ winter`, `*:winter=no`, `seasonal=yes`. Toute autre forme : « Forme non interprétée ». La valeur brute est toujours affichée.
- Un col est un nœud `mountain_pass` posé sur une route ; il reprend les tronçons déclarés à moins de 1,5 km. Les autres tronçons sont réunis par numéro ou nom de route. Distance d'une route : au centre de son tronçon le plus proche.
- Navarre : une ligne du fichier, un incident. Heure sans fuseau, affichée telle quelle.
- Synthèse : ni la Navarre ni OpenStreetMap ne couvrent un pays ; la rubrique reste « partielle » hors des territoires couverts et nomme ce qui a été lu.
- Jamais « ouvert », jamais de date de réouverture.

## Poids

Tout se charge après l'appui sur le bouton. L'adresse de la Navarre reste côté serveur, hors de `providers`.
