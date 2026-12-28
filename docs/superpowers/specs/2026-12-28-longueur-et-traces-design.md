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

- Au clic seulement, dans la fiche d’un itinéraire et sur une trace importée, quand le tracé entre en Suisse ou au Liechtenstein, ou passe à moins de 4 km, segments compris. Contour propre à cet usage, tiré de Natural Earth (domaine public, `scripts/contour-suisse.mjs`, 180 points, écart maximal 1,44 km, environ 0,8 Ko compressé). Le proposer à tort est le moindre mal : chaque réponse dit que la partie hors des deux pays n’est pas couverte. Enclaves étrangères non retirées. Testés dedans : les vallées frontalières et quatre signalements réels que le contour du fond de carte laissait dehors ; dehors : Chamonix, Les Contamines, Annecy, Aoste, Innsbruck, Pontarlier.
- Rectangle du tracé élargi d’au moins 0,002°, pages de 200, 5 au plus, lues d’un bloc ; au-delà la liste est dite coupée.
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
- Copie de camptocamp (`source=c2c`) masquée seulement si la réponse de camptocamp est entière (le relais transmet `cut` quand son total dépasse les documents rendus) et porte un itinéraire de la même activité ; le nombre masqué est dit, dans l’Explorer et dans « Préparer ». La correspondance itinéraire par itinéraire reste impossible : la balise ne donne pas de numéro.
- Chemins triés par distance avant la coupe à 50 ; la coupe, ou le plafond de 100 de la requête, est dite à l’écran.
- Limite connue : une via ferrata découpée en plusieurs chemins apparaît en plusieurs lignes.

## Envoi et poids

- Le rectangle part chez geo.admin.ch dès qu’il touche le rectangle large de la Suisse, France comprise : l’Explorer, « Préparer » et la page Sources le disent.
- Le client des itinéraires est chargé à la première recherche ou fiche (`donnees/routes-lazy.ts`), et le GPX d’un itinéraire vit dans `logique/route-gpx.ts`. `/fr/preparer` : 573 756 octets de JavaScript avant la première relecture ; la mesure finale est dans le rapport du lot.
- Module non chargé : « La recherche n’a pas pu se charger, rien n’a été envoyé. », avec « Réessayer ». Les lecteurs des sources sont chargés avant tout envoi.
- Ligne de liste : cotation OpenStreetMap sans sa correspondance, « pour ce seul chemin » ; la fiche et le comparateur disent le reste.
