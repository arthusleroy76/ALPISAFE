# Parkings et transports dans Préparer, étape Organisation

29 décembre 2026. La recherche n'existait que dans l'ancienne carte (`/fr/carte/outils`), sortie du menu. La personne a validé son ajout dans Préparer.

## Ce qui est montré

Sous le champ « Accès », qui reste, un bloc replié « Parkings et transports ». Son code se charge à la première ouverture. Il n'existe que si `providers.routes.osm.enabled`. Le contenu reprend `ParkingsSection` et `StopsSection` : mêmes limites, mêmes crédits, mêmes départs (date de la sortie proposée).

## D'où part la recherche

`src/features/parkings/logique/search-point.ts`.

| Cas | Point |
|---|---|
| Trace jointe lisible | son premier point (origine « start ») |
| Trace jointe pas encore lue | aucune recherche proposée, le bloc dit qu'il lit la trace |
| Trace illisible ou sans point | le lieu de la sortie ; l'illisible est dit |
| Pas de trace | le lieu de la sortie (origine « place », textes et distances propres) |
| Massif sans trace | son centre approximatif, avec l'avertissement et un lien vers la page Lieu |

Rien ne part sans clic. Un autre lieu ou un autre point remonte le composant : les réponses disparaissent, et une réponse tardive n'a plus où s'afficher.

## Repère sur la petite carte

« Voir sur la carte » (parkings, et arrêts dans Préparer seulement) pose un repère sur la petite carte, l'ouvre si elle est masquée, la recadre dessus et l'amène à l'écran. « Retirer le repère » est dans la barre de la carte. Le repère ne suit pas un changement de lieu ou de trace et n'est pas enregistré avec la sortie. À partir de 900 px de large et 700 px de haut, la petite carte de cette étape reste à l'écran pendant qu'on fait défiler la liste.

## Hors périmètre

Aucune donnée nouvelle ni source nouvelle. Pas de temps de route, pas de place libre, aucun avis sur le parking à choisir. Les réponses ne sont pas reprises sur « Relire ».
