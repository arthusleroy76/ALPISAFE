# Accès sans voiture : arrêts près du départ

Lot 25 du suivi du questionnaire. 72 % des répondants cherchent l'accès et le parking à chaque sortie ; des réponses libres citent l'accès à pied et la route. Le bloc des parkings ne disait rien des transports en commun.

## Ce qui est montré

- Dans le bloc des parkings (« Parkings près du départ » avec une trace, « Parkings » autour du centre de la carte), une partie « Transports en commun » avec son propre bouton « Chercher les arrêts ». Rien ne part avant.
- Types : gare, halte ferroviaire, gare routière, gare de remontée mécanique, arrêt de bus.
- Par arrêt : nom ou « Arrêt sans nom », type, distance à vol d'oiseau, lignes déclarées (ou « Aucune ligne déclarée »), réseau, exploitant, site déclaré, date de l'objet, lien « Voir ou corriger dans OpenStreetMap ».
- Tri par distance, les 20 plus proches, avec le nombre total. Date de la demande, attribution ODbL commune au bloc.
- Limites écrites sous la liste : pas d'horaires, navette saisonnière ou bus des neiges possiblement absent, remontée possiblement fermée, distance qui ne suit pas le chemin.
- Liste vide : « Aucun arrêt déclaré dans OpenStreetMap à moins de 1,5 km du départ » (ou du centre cherché). Panne ou service occupé : message et bouton « Réessayer », les parkings restent affichés.

## Requête

- Rayon de 1,5 km et point arrondi à environ 10 m, comme les parkings ; même relais (`/api/osm?kind=stops`), même garde de 15 min, une seule requête par demande, délai Overpass de 25 s.
- Étiquettes : `highway=bus_stop` (nœuds), `public_transport=platform` avec `bus=yes`, `amenity=bus_station`, `railway=station|halt`, `aerialway=station`. `access=private|no` et `station=miniature` sont écartés.
- Lignes : `route_ref` de l'arrêt, et relations `type=route` avec `route=bus|trolleybus|share_taxi|train|light_rail|tram|funicular|ferry` (`ref`, sinon `name`). La période `opening_hours` d'une ligne, quand elle est déclarée, est recopiée à côté de son numéro. Les sentiers balisés qui passent par une gare ne sont pas lus.
- Forme de la requête : arrêts, puis pour chaque ligne ses étiquettes et les identifiants des arrêts trouvés qu'elle dessert. Essais du 28/12/2026 autour de Chamonix sur l'instance `ovp.dresel.systems` : une recherche de lignes arrêt par arrêt dépassait les 25 s ; les membres entiers des lignes pesaient 2,2 Mo ; la forme retenue pèse 113 Ko et répond en 7 s.
- Deux points de même type et de même nom à moins de 200 m sont réunis (les deux côtés de la route) ; un point sans nom à moins de 30 m d'un arrêt du même type aussi.

## Limites connues

- La recherche part du même rayon que les parkings : un arrêt de fond de vallée à plus de 1,5 km n'apparaît pas.
- Une ligne dont la relation ne référence ni le point ni le chemin de l'arrêt (seulement un autre point voisin) n'est pas rattachée.
- Les trams urbains déclarés en `railway=tram_stop` et les débarcadères ne sont pas cherchés.

## Écarté

- Horaires et temps de trajet : aucun horaire n'est branché dans ce lot.
- Repères des arrêts sur la carte.
