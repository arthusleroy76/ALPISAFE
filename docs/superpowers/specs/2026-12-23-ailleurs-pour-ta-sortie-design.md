# Ailleurs pour ta sortie (23/12/2026)

## Besoin

Demande de la personne : « il faut bien réunir toutes les applications et sites pour que alpisafe centralise tout ». Les sites cités dans le questionnaire dont AlpiSafe ne peut pas reprendre les données (mode « relier » de `docs/sources-et-licences.md`) sont réunis par besoin dans la préparation d'une sortie.

## Choix

- Étape « Conditions » de l'onglet Préparer, sous la météo et le bulletin. Bloc replié (`details`).
- Besoins : météo, avalanche et neige, récits et itinéraires, cartes, refuges. Aucun ordre de qualité, aucune note, aucun verdict.
- Point utilisé : le premier point de la trace, arrondi à 0,01°. Rien ne part avant le clic ; les liens qui portent la position sont marqués « avec ta position ».
- Zones : France et Suisse d'après les contours esquissés de `coverageOf` ; massif du Mont-Blanc par une boîte 6,7 à 7,1° E et 45,75 à 46,05° N. Hors de France et de Suisse (Italie, Autriche), seuls les liens généraux et, au besoin, ceux du Mont-Blanc sont montrés. Ajout du 23/12 : les Vosges, le Jura français et le Massif central, hors des contours de bulletin, reçoivent les liens France sauf celui du bulletin Météo-France (aucun bulletin n'y est publié) ; Les Topos Pyrénées n'apparaissent que dans une boîte de -2 à 3,3° E et 42,3 à 43,4° N.
- Liens construits par `src/domain/outing/elsewhere.ts` (fonction pure), textes dans `src/i18n/fr-elsewhere.ts`.

## Formats d'adresse avec position, vus le 23/12/2026

Ouverts dans un navigateur sans écran, page centrée sur le point demandé.

| Site | Format |
|---|---|
| meteoblue | `/fr/meteo/semaine/45.20N6.00E` ; à l'ouest `42.90N-0.14E` (la forme `0.14W` renvoie vers un autre lieu) |
| cartes.gouv.fr | `/explorer-les-cartes/?c=<lon>,<lat>&z=13` |
| map.geo.admin.ch | `/#/map?lang=fr&swisssearch=<lon>,<lat>` ([paramètres publiés](https://docs.geo.admin.ch/map-viewer/url-parameters.html)) |
| refuges.info | `/nav#map=12/<lon>/<lat>` |
| camptocamp (vu le 24/12/2026) | `/outings?bbox=<ouest>,<sud>,<est>,<nord>`, en mètres EPSG:3857 : un carré de 20 km autour du point arrondi, sorties les plus récentes d’abord |

Les autres liens vont à l'accueil ou à la rubrique du site.

## Écartés

Strava (OAuth de son propre compte, plus tard), Soulane (application ; Iphigénie est reliée depuis le 24/12), meteo-alpes.fr et Metaskirando (certificat HTTPS invalide), Randomarche (introuvable), Descente-canyon (canyon hors périmètre).

## À faire

- White Risk et Yeti n'ont pas de ligne dans le registre des sources : liens simples vers leurs pages publiques, conditions non lues.
- Openrunner répond 403 aux lectures automatiques : page d'accueil non vue.
- Un lien peut changer chez l'éditeur : à revérifier à la relecture du registre.
