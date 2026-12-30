# Routes, zones protégées et fermetures suisses dans Préparer, étape Organisation

30 décembre 2026. Ces trois recherches n'existaient que dans l'ancienne carte (`/fr/carte/outils`) et la synthèse qu'elle ouvre. Plan validé par la personne le 30/12/2026, textes relus par `mountain-expert` le même jour.

## Ce qui est montré

Sous « Accès », après « Parkings et transports », trois replis fermés. Le code d'un bloc se charge à sa première ouverture, la demande part au clic du bouton du bloc. Replier garde la réponse. Un code introuvable affiche un message propre au bloc, sans faire tomber l'étape.

| Bloc | Présent | Recherche |
|---|---|---|
| Routes et cols | toujours | premier point de la trace, sinon le lieu (textes « du lieu ») |
| Zones protégées | toujours | le long de la trace ; sans trace lisible, le bloc le dit et renvoie à la page Lieu |
| Fermetures et déviations (Suisse) | si la trace entre en Suisse ou passe à ses abords ; sans trace lisible, si le lieu y est | le long de la trace ; sans trace lisible, comme les zones |

Les blocs sont ceux de l'ancienne carte (`RoutesSection`, `ZonesSection`, `SwissClosures`), avec leurs limites, leurs crédits et leurs liens. `RoutesSection` reçoit l'origine du point ; « start », la valeur par défaut, garde les textes d'avant. Les interrupteurs sont ceux de chaque fonctionnalité : routes et zones ne dépendent pas d'OpenStreetMap.

## Durée de vie d'une réponse

Elle tient à la trace (zones, chemins) ou au point (routes) : un autre lieu ou une autre trace remonte le bloc, et une réponse tardive n'a plus où s'afficher. Une relecture de la même trace ne l'efface pas. Rien n'est enregistré avec la sortie.

Le bouton de recherche garde le focus pendant la demande (`aria-disabled`), dans l'ancienne carte aussi.

Le contour de la Suisse (`logique/parcours/swiss-access.ts`) est chargé après l'étape. S'il ne charge pas, le bloc est montré plutôt que caché.

« Voir sur la carte », dans les zones, pose le repère de la petite carte comme pour les parkings.

## Hors périmètre

Aucune source, aucun seuil, aucun avis ajouté. Domaines skiables, reprise dans « Relire », trace coupée non dite par le bloc des zones, ancienne carte.
