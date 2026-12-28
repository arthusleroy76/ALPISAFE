# Longueur, tracés officiels et fermetures (lot 29)

Sources et licences lues le 28/12/2026 : `docs/sources-et-licences.md`. Requêtes réelles du même jour : liste, fiche et légendes de `ch.astra.wanderland`, signalements autour d’Adelboden, Overpass (ovp.dresel.systems) autour de Chamonix, liste camptocamp.

## Longueur

- Liste : `lengthM` et `lengthFrom` (`source` : annoncée ; `trace` : calculée). Elle n’existe que pour les chemins OpenStreetMap (géométrie entière dans la réponse) et les relations qui portent `distance`. La liste camptocamp n’a pas `route_length`, la liste officielle n’a pas de géométrie : ces itinéraires sont comptés « sans longueur ».
- Fiche et comparateur (`lengthOf`) : la valeur annoncée d’abord, quelle que soit la source ; la valeur calculée à côté, dite comme telle. Sans annonce, la valeur calculée est principale. Ses réserves (calcul à plat, lacets simplifiés, aller simple ou aller-retour non précisé, tracé qui peut ne couvrir que la montée) sont écrites une fois par bloc. Chemin seul OpenStreetMap : « longueur de ce seul chemin, pas de la course entière ».
- Filtre en km, au dixième, sur la liste chargée ; les itinéraires sans longueur dans la liste reçue sont comptés à part, et le filtre dit que les longueurs ne se comparent pas toujours.

## La Suisse à pied

- `identify` sans géométrie sur le rectangle de la recherche, activité « randonnée » ou « toutes », seulement si le rectangle touche le rectangle large de la Suisse (sinon la source n’est pas citée parmi les sources demandées). Numéro AlpiSafe : itinéraire × 100 + étape.
- Fiche : géométrie de l’objet choisi et date d’état de la couche. Avertissement propre (tracé officiel, non vérifié par AlpiSafe), jamais celui des contributeurs.
- Module chargé à la demande : `/fr/preparer` est près de son plafond de poids.

## Fermetures et déviations

- Au clic seulement, dans la fiche d’un itinéraire et sur une trace importée, quand le tracé entre en Suisse ou au Liechtenstein. Contour : celui, très simplifié, qui choisit le fond de carte (`carte/logique/basemap.ts`), précis à quelques kilomètres, plus un rectangle sur le Liechtenstein. Un tracé très près de la frontière peut donc être mal classé. Chamonix et le Jura français sont testés hors zone ; chaque réponse dit que la partie hors des deux pays n’est pas couverte.
- Rectangle du tracé élargi d’au moins 0,002°, pages de 200, 5 au plus ; au-delà la liste est dite coupée.
- Comparaison segment à segment. À moins de 100 m de la ligne du tracé : listés ; le reste du rectangle : compté et dépliable. Seuil confirmé par l’avis montagne (distance à la ligne, pas au terrain).
- `properties.label` : `closed_way` (tronçon fermé) et `detour` (déviation) portent le même texte et sont réunis. Proche par la seule déviation : c’est dit.
- `state_validate_fr` montré quand il n’est pas « validé ».
- `duration_fr` est un texte libre : la période est toujours recopiée. « Terminée » ou « pas encore commencée » seulement quand le champ est « jj.mm.aaaa – jj.mm.aaaa » ; les autres formes (« jusqu’au printemps ») ne permettent rien de dire.
- Tracé partiel (découpé ou discontinu) : « Seule la partie chargée de ce tracé a été comparée. »
- Texte français entier, allemand à portée, lien officiel, date de lecture, réserve de l’éditeur. La réponse est gardée tant que la page vit, bloc replié ou onglet changé.

Sur les 230 itinéraires officiels lus en trois rectangles le 28/12/2026, aucun n’avait une géométrie en plusieurs parties. Le cas est traité et testé sur une fixture coupée à la main : deux parties dont les bouts sont à moins de 10 m ne font pas un tracé discontinu.

## Via ferrata et ski de randonnée

- Chemins seuls (`osm-way`), 100 au plus par demande, avec géométrie ; 50 gardés dans la liste, à part du plafond des sentiers balisés.
- `piste:difficulty` : ordre du wiki (novice à extreme) dans le filtre ; affichée avec le rapprochement à l’échelle à ski du CAS que fait le wiki (F, PD, AD, D, TD, ED, EX). Une valeur hors liste est montrée brute, « échelle non identifiée », et compte comme non cotée dans un filtre borné. Sources, lues par l’avis montagne le 28/12/2026 : https://wiki.openstreetmap.org/wiki/Key:piste:difficulty ; https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Schwierigkeitsskala/echelle-pour-courses-a-ski.pdf.
- `via_ferrata_scale` : « n, échelle OpenStreetMap de 0 à 6 » pour un nombre de 0 à 6, brute sinon. https://wiki.openstreetmap.org/wiki/Key:via_ferrata_scale ; https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Schwierigkeitsskala/Cotation-des-via-ferrata.pdf.
- Copie de camptocamp (`source=c2c`) masquée seulement si la liste camptocamp est entière (moins de 50) et porte un itinéraire de la même activité ; le nombre masqué est dit. La correspondance itinéraire par itinéraire reste impossible : la balise ne donne pas de numéro.
- Chemins triés par distance avant la coupe à 50 ; la coupe, ou le plafond de 100 de la requête, est dite à l’écran.
- Limite connue : une via ferrata découpée en plusieurs chemins apparaît en plusieurs lignes.

## Envoi et poids

- Le rectangle part chez geo.admin.ch dès qu’il touche le rectangle large de la Suisse, France comprise : l’Explorer, « Préparer » et la page Sources le disent.
- Le client des itinéraires est chargé à la première recherche ou fiche (`donnees/routes-lazy.ts`), et le GPX d’un itinéraire vit dans `logique/route-gpx.ts`. `/fr/preparer` : 573 756 octets de JavaScript avant, 570 130 après.
