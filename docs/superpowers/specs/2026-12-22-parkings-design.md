# Accès et parkings

Lot 9 du suivi du questionnaire (accès et parking, 71 %). Version étroite : des parkings, rien sur le trajet ni les routes.

## Ce qui est montré

- Onglet Trace, trace ouverte : ligne repliée « Parkings près du départ » (premier point du premier segment).
- Explorer, « Autour du centre de la carte » : ligne « Parkings », aussi quand aucune trace n'est ouverte.
- Rayon de 1,5 km à vol d'oiseau. Liste triée par distance, les 20 plus proches, avec le nombre total.
- Par parking : nom ou « Parking sans nom », distance, accès (public, clients, autorisation, non précisé, ou valeur recopiée), et seulement s'ils sont déclarés : payant, places, altitude, hauteur maximale. Jour de modification de l'objet, lien OpenStreetMap, « Voir sur la carte » (repère nommé, zoom 16). Attribution ODbL.

## Règles

- Rien ne part avant le clic. Seul le point cherché part chez Overpass, arrondi à environ 10 m.
- Accès gardés : `yes`, `public`, `permissive`, `customers`, `permit`, `destination` ou absent (une seule valeur ouverte suffit dans une liste). `motor_vehicle` ou `motorcar` en `no` ou `private` écartent le parking.
- Hauteur maximale : `default` et `none` ignorés, un nombre nu est en mètres.
- Le repère du parking est à part de celui des lieux ; il se retire et disparaît avec la trace. Au centre, une réponse est signalée périmée à plus de 500 m du lieu cherché.
- La requête ne limite pas le nombre de réponses : Overpass couperait par identifiant et pourrait perdre le plus proche.
- Une réponse 200 avec `remark` (délai dépassé) est dite « Overpass est occupé », sans liste partielle.
- Une liste vide ne prouve rien, et c'est écrit. Places libres, fermetures, accès hivernal et temps de route : dits inconnus ou non vérifiés.
- La section, le client et les textes (`src/i18n/fr-parkings.ts`) sont chargés à la demande.

## Écarté

- Temps d'accès et itinéraire routier : aucun service vérifié.
- Fermetures de routes : aucune source vérifiée.
- Repères de tous les parkings sur la carte : la liste suffit, un seul repère à la demande.

## Compléments du 22/12/2026 : horaires, routes proches, temps à pied

Toujours OpenStreetMap par Overpass, dans la même requête (une union : parkings, puis routes). Aucune nouvelle source.

- **Horaires et conditions du parking** : `opening_hours`, `fee:conditional`, `access:conditional`, `motor_vehicle:conditional` recopiés tels quels, étiquetés « déclaré dans OpenStreetMap ». Jamais interprétés en « ouvert maintenant ».
- **Routes proches** : `way["highway"]` à 1,5 km avec une valeur `no @ …` en `motor_vehicle`, `motorcar`, `vehicle` ou `access:conditional`. Dédupliquées par nom (sinon ref) et valeur, la modification la plus récente gardée. `seasonal` et `winter_road` ne sont pas repris : ils décrivent une route d'hiver ou saisonnière sans date lisible, et un « no » nu ne se distingue pas d'une route fermée toute l'année. Limites écrites dans la section : ni temps réel ni officiel, parfois ancien, une route sans restriction déclarée n'est pas ouverte pour autant, les panneaux et arrêtés font foi.
- **Temps à pied** : seulement avec l'origine « départ de la trace ». Distance à vol d'oiseau parking vers premier point, `walkingMinutes` avec `DEFAULT_PACE`, dénivelé seulement si `ele` du parking (nombre nu) et altitude du premier point sont connus ; sinon estimation à plat et le texte le dit. Toujours « au moins », le chemin réel est plus long.
