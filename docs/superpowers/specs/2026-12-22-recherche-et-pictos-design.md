# Recherche en tête de l'onglet Trace, pictogrammes et rose des orientations

Date : 22/12/2026. Aucune nouvelle source : camptocamp (déjà branché, recherche par nom par le relais), IGN ou Photon (recherche de lieux), Overpass (itinéraires autour d'un lieu). Rien n'a été relu chez les sources ce jour : licences et quotas inchangés (`docs/sources-et-licences.md`).

## Barre de recherche

- Composant `TraceSearch`, premier bloc de l'onglet Trace (après le suivi GPS épinglé, quand un suivi tourne). Libellé visible « Chercher un endroit ou un itinéraire », champ `type="search"` de 44 px au moins, bouton « Chercher ». Elle partage l'état de `usePlaceSearch` avec la recherche de l'onglet Explorer.
- Aucune requête avant Entrée ou le bouton. Un envoi part vers le service de lieux et, si camptocamp est branché, vers le relais (`q=`).
- Résultats en deux groupes titrés : « Lieux » et « Itinéraires ». Choisir un lieu recentre la carte et pose le repère, puis propose « Itinéraires autour de … » : la recherche autour (10 km, sources branchées) ne part qu'à ce clic.
- camptocamp coupé : le groupe « Itinéraires » le dit et renvoie vers « lieu, puis itinéraires autour ».
- Le pli « Chercher un itinéraire » reste : il porte l'activité, les filtres, les crédits et la recherche autour du centre sans nom. La barre ouvre ce pli pour montrer la liste.

## Pictogrammes

Dessinés pour AlpiSafe (`src/components/ui/Icon.tsx`, noms ajoutés seulement, trait 1,5, `currentColor`) : ski de randonnée, alpinisme, randonnée, escalade, cascade de glace, raquettes, VTT, via ferrata, repli générique ; altitude max, dénivelé positif, dénivelé négatif, cotation ; sommet, refuge, départ. Choix de l'activité : la plus spécifique (`activity-icon.ts`). Toujours à côté de leur texte, SVG en `aria-hidden`. Non utilisés encore : dénivelé négatif, sommet, refuge, départ (prêts pour les points de passage).

## Rose des orientations

`orientations.ts` lit le champ `orientations` de camptocamp (N, NE, E, SE, S, SW, W, NW), sans rien calculer. `OrientationRose` surligne les secteurs écrits et dit « Orientations : … » ; sans valeur : « Orientations non données par la source », pas de rose. OpenStreetMap n'en donne pas.

## Limites

- Pas de durée : la durée de camptocamp (`durations`, `calculated_duration`) n'a pas été vérifiée comme fiable.
- La barre ne trouve pas : itinéraires OpenStreetMap par nom, refuges par nom (refuges.info se cherche autour), noms hors du couvert des services de lieux.
- Aucune couleur de verdict ; la cotation est celle de la source avec son échelle.
