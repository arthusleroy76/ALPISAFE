# Accès sans voiture : arrêts près du départ

Lot 25 du suivi du questionnaire. 72 % des répondants cherchent l'accès et le parking à chaque sortie ; des réponses libres citent l'accès à pied et la route. Le bloc des parkings ne disait rien des transports en commun.

## Ce qui est montré

- Dans le bloc des parkings (« Parkings et transports près du départ » avec une trace ; autour du centre de la carte le titre reste « Parkings »), une partie « Transports en commun » avec son propre bouton « Chercher les arrêts ». Rien ne part avant.
- Types : gare, halte ferroviaire, gare routière, gare de remontée mécanique, arrêt de tram, embarcadère, arrêt de bus.
- Par arrêt : nom ou « Arrêt sans nom », type, distance à vol d'oiseau, lignes rattachées, réseau, exploitant, site déclaré, date de l'objet, lien « Voir ou corriger dans OpenStreetMap ». Liens d'au moins 44 px de haut.
- Sans ligne rattachée : un arrêt de bus, de tram ou une gare routière le dit (« Aucune ligne rattachée à cet arrêt dans OpenStreetMap ») ; une gare, une halte, une remontée ou un embarcadère ne dit rien, car les relations référencent souvent d'autres points (quais, points d'arrêt) et une remontée n'est pas une ligne au sens d'OpenStreetMap.
- Tri par distance, 20 arrêts au plus, avec le nombre total. Gares, haltes et gares routières passent toujours, les arrêts les plus proches complètent. Date de la demande, attribution ODbL commune au bloc.
- Limites écrites sous la liste : pas d'horaires, navette saisonnière ou bus des neiges possiblement absent, remontée possiblement fermée, lignes de train souvent pas rattachées à la gare, distance qui ne suit pas le chemin.
- Liste vide : « Aucun arrêt de bus ou de tram, gare, halte, gare routière, gare de remontée ni embarcadère déclaré dans OpenStreetMap à moins de 1,5 km du départ » (ou du centre cherché). Panne ou service occupé : message et bouton « Réessayer », les parkings restent affichés.

## Requête

- Rayon de 1,5 km et point arrondi à environ 10 m, comme les parkings ; même relais (`/api/osm?kind=stops`), même garde de 15 min, une seule requête par demande, délai Overpass de 25 s.
- Étiquettes : `highway=bus_stop` (nœuds), `public_transport=platform` avec `bus=yes`, `amenity=bus_station`, `railway=station|halt`, `aerialway=station`, `railway=tram_stop`, `amenity=ferry_terminal`. `access=private|no` et `station=miniature` sont écartés.
- Lignes : `route_ref` de l'arrêt, et relations `type=route` avec `route=bus|trolleybus|share_taxi|train|light_rail|tram|funicular|ferry` (`ref`, sinon `name`). Les lignes sont dédoublonnées par référence. `opening_hours` d'une ligne n'est pas repris : la clé porte souvent des heures de passage, et le lot n'affiche aucun horaire.
- Site : `operator:website`, `network:website`, `website`, `contact:website` ; les valeurs multiples sont découpées sur « ; », la première adresse http(s) est gardée. Les sentiers balisés qui passent par une gare ne sont pas lus.
- Forme de la requête : arrêts, puis pour chaque ligne ses étiquettes et les identifiants des arrêts trouvés qu'elle dessert. Essais du 28/12/2026 autour de Chamonix sur l'instance `ovp.dresel.systems` : une recherche de lignes arrêt par arrêt dépassait les 25 s ; les membres entiers des lignes pesaient 2,2 Mo ; la forme retenue (avant l'ajout des trams et embarcadères) pesait 113 Ko et répondait en 7 s.
- Deux points de même type et de même nom à moins de 200 m sont réunis (les deux côtés de la route) ; un point sans nom à moins de 30 m d'un arrêt du même type aussi.

## Limites connues

- La recherche part du même rayon que les parkings : un arrêt de fond de vallée à plus de 1,5 km n'apparaît pas.
- Une ligne dont la relation ne référence ni le point ni le chemin de l'arrêt (seulement un autre point voisin) n'est pas rattachée.
- En ville, les arrêts de bus et de tram rempliraient la liste : à Grenoble, la gare est 44e sur 97, à 873 m. D'où la règle ci-dessus.

## Ce qui part et ce qui est gardé

Le point arrondi part chez Overpass par le relais. Le relais resert la réponse à la même demande pendant 15 minutes (mémoire du serveur et cache `s-maxage=900`, plus 60 s de `stale-while-revalidate`) ; la page l'oublie à sa fermeture. La phrase à l'écran le dit pour les parkings et les arrêts.

## Essais réels et ce qui n'est pas vérifié

Centre de Grenoble, requête complète, le 28/12/2026 :

| Instance | Réponse | Poids | Durée |
|---|---|---|---|
| `ovp.dresel.systems` | 200 | 409 Ko | 18,1 s |
| `overpass.private.coffee` | 504 | | |
| `overpass-api.de` | 200 | 418 Ko | 0,4 s |

Le parseur lit la première réponse : 97 arrêts après fusion (67 bus, 23 tram, 5 remontées, 1 gare, 1 gare routière). Le relais abandonne un essai après 18 s : sur la première instance, une ville dense peut donc passer à la suivante ou être dite occupée.

Non vérifié : la demande à travers le relais en ligne, Innsbruck ou toute ville hors de France, un secteur avec embarcadère, les réponses 504 répétées de `overpass.private.coffee` (et un 504 de `overpass-api.de` avec une première forme de la requête).

## Écarté

- Horaires et temps de trajet : aucun horaire n'est branché dans ce lot.
- Repères des arrêts sur la carte.
