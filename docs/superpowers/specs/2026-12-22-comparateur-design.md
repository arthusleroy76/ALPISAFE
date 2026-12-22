# Comparateur de 2 à 4 itinéraires (lot 10, 22/12/2026)

Besoin caché de l'enquête : choisir le bon itinéraire. Le comparateur met les faits côte à côte et ne choisit pas.

## Point d'entrée

La liste des itinéraires en ligne (camptocamp, OpenStreetMap) avec les filtres du lot 8, dans le bloc « Chercher un itinéraire » de la carte (onglet Trace ; la demande parlait d'Explorer, la liste n'y est pas). Les sorties gardées et la recherche par nom ne sont pas des points d'entrée.

## Règles

- Une case par ligne, 2 à 4 cochées. Au-delà de 4 les autres cases sont désactivées et c'est écrit.
- Colonnes dans l'ordre des choix. Aucun tri, score, couleur de préférence, conseil ni verdict.
- Un itinéraire coché puis masqué par un filtre reste coché : il a son bouton « Décocher » au-dessus de la liste.
- Une nouvelle recherche décoche tout.
- Valeur absente : « non fourni ». Fiche non arrivée : « fiche non reçue » (les deux ne disent pas la même chose).

## Lignes et origine

| Ligne | Origine |
|---|---|
| Source, activité, cotation dans son échelle (jamais convertie), D+, altitude maximale | contributeurs de la source |
| Distance | `route_length` de camptocamp ; sinon calculée d'après le tracé reçu, dit tel quel, et « incomplet » s'il est coupé ou troué |
| Orientation | `orientations` de camptocamp ; OpenStreetMap n'en donne pas |
| Fiche modifiée | date de la source, « ancienne » au-delà du seuil commun |
| Point haut, température, rafales, précipitations, neige fraîche, isotherme 0 °C, neige au sol à 12 h | relief puis Open-Meteo (DWD ICON), pour la date choisie parmi sept jours |
| Liens | page de la source ; sorties camptocamp et page des sorties Skitour (ski) |

`route_length` et `orientations` sont lus sur la fiche (vérifiés le 22/12/2026 sur l'API). Aucune nouvelle source, aucun nouveau domaine CSP.

## Appels

- À l'ouverture : une fiche par itinéraire, l'une après l'autre (Overpass refuse les demandes simultanées), gardées par le client existant. « Redemander les fiches manquantes » ne relance que les échecs.
- Au clic sur « Demander la météo au point haut » : altitude du relief sur le tracé de chaque itinéraire, puis **une seule** demande Open-Meteo pour tous les points hauts. Sept jours reviennent : changer de date ne redemande rien.
- Un itinéraire sans tracé ou sans relief le dit dans sa colonne, sans gêner les autres. La page Sources dit que les points hauts partent chez Open-Meteo.

## Après relecture

- Tracé coupé à la zone ou troué : point haut « partiel », réserve écrite sur chaque ligne météo et neige de la colonne.
- Redemander des fiches efface la météo reçue ou en vol, à redemander.
- « sur n h » compte les heures qui portent la valeur de la ligne.
- Météo coupée (`providers.weather`) : ni date, ni bouton, ni tuiles de relief.
- Fiches en file d'une demande à la fois, partagée entre deux ouvertures ; tableau refermé, plus rien n'est demandé.

## Limites (écrites à l'écran)

- Faits des contributeurs non vérifiés par AlpiSafe.
- Météo d'un modèle à la maille du point haut, pas une mesure ; rien sur l'avalanche.
- Tracé OpenStreetMap limité à la zone cherchée : distance et point haut partiels, voire absents.
- Pas de neige mesurée (stations SLF) : mesures du moment, pas pour une date choisie.

## Écran

Vrai tableau (`th scope="row"` et `scope="col"`, légende), seul élément qui défile de côté, intitulés de ligne fixes. Composant chargé à l'ouverture seulement (`next/dynamic`). Textes : `src/i18n/fr-comparateur.ts`.

Code : `src/domain/outing/route-compare.ts`, `src/lib/route-weather.ts`, `src/components/map/RouteComparator.tsx`.

Non vérifié : vrai téléphone, vrai service Overpass et Open-Meteo depuis le comparateur (parcours avec réponses simulées).
