# Longueur, tracés officiels et fermetures (lot 29)

Sources et licences lues le 28/12/2026 : `docs/sources-et-licences.md`. Requêtes réelles du même jour : liste, fiche et légendes de `ch.astra.wanderland`, signalements autour d’Adelboden, Overpass (ovp.dresel.systems) autour de Chamonix, liste camptocamp.

## Longueur

- Liste : `lengthM` et `lengthFrom` (`source` : annoncée ; `trace` : calculée). Elle n’existe que pour les chemins OpenStreetMap (géométrie entière dans la réponse) et les relations qui portent `distance`. La liste camptocamp n’a pas `route_length`, la liste officielle n’a pas de géométrie : ces itinéraires sont comptés « sans longueur ».
- Fiche et comparateur (`lengthOf`) : tracé reçu s’il est entier, sinon valeur annoncée, sinon tracé partiel dit comme tel. La valeur annoncée reste écrite à côté de la valeur calculée.
- Filtre en km, au dixième, sur la liste chargée.

## La Suisse à pied

- `identify` sans géométrie sur le rectangle de la recherche, activité « randonnée » ou « toutes », seulement si le rectangle touche le rectangle large de la Suisse (sinon la source n’est pas citée parmi les sources demandées). Numéro AlpiSafe : itinéraire × 100 + étape.
- Fiche : géométrie de l’objet choisi et date d’état de la couche. Avertissement propre (tracé officiel, non vérifié par AlpiSafe), jamais celui des contributeurs.
- Module chargé à la demande : `/fr/preparer` est près de son plafond de poids.

## Fermetures et déviations

- Au clic seulement, dans la fiche d’un itinéraire qui touche la Suisse et sur une trace importée (ligne repliable, absente hors de Suisse).
- Rectangle du tracé, pages de 200, 5 au plus ; au-delà la liste est dite coupée.
- À moins de 100 m du tracé : listés ; le reste du rectangle : compté et dépliable. Le seuil de 100 m est un choix d’affichage à confirmer.
- Texte français entier, allemand à portée, lien officiel, date de lecture, réserve de l’éditeur. Une liste vide dit seulement que rien n’a été signalé à Suisse Rando.

## Via ferrata et ski de randonnée

- Chemins seuls (`osm-way`), 100 au plus par demande, avec géométrie ; 50 gardés dans la liste, à part du plafond des sentiers balisés.
- Cotation brute avec le nom de la balise. Aucune traduction, aucune conversion.
- Copie de camptocamp (`source=c2c`) écartée quand camptocamp a répondu, et le nombre écarté est dit.
- Limite connue : une via ferrata découpée en plusieurs chemins apparaît en plusieurs lignes.

## À faire relire par `mountain-expert`

Textes des fermetures, seuil de 100 m, avertissement du tracé officiel, affichage des valeurs `piste:difficulty` et `via_ferrata_scale`.
