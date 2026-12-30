# Cotation et filtre des itinéraires dans « Préparer » (30/12/2026)

## Besoin

Dans `/fr/preparer`, étape Lieu et date, la liste « Itinéraires de la zone » écrit la cotation de la source et se filtre (cotation d'abord, puis activité, dénivelé, altitude, longueur). L'ancienne carte `/fr/carte/outils` ne change pas.

## Choix

- Chaque ligne écrit toutes les cotations, sous le nom de leur échelle et mot pour mot, ou « sans cotation dans la source ».
- Le filtre passe sur tous les itinéraires reçus, puis la liste est ramenée à 12.
- Une seule échelle est filtrée à la fois. Aucune conversion entre échelles, aucune cotation déduite, aucune couleur de danger.
- Les échelles qui ne sont pas une difficulté (engagement, risques objectifs, équipement en place, expositions) sont rangées à part dans le choix.
- Une valeur hors de la liste d'une échelle (ABO, « K2 » dans l'échelle OpenStreetMap) n'a pas de rang : elle compte comme non cotée.
- L'ordre propre à Préparer passe par le paramètre `order` de `applyFilters` et `filterOptions`. Sans lui, l'ancienne carte lit comme avant.
- Code chargé avec la recherche seulement : `ZoneList.tsx`, `ZoneFilters.tsx`, `zone.css`, `itineraires/logique/scale-order.ts`, `shared/i18n/fr-filtres.ts`.

## Sources lues

Lues par `mountain-expert` le 30/12/2026 :

- camptocamp, articles d'aide 188413, 106871, 133323, 107675, 106859, 922056, 925306, 239491 et 131454 ;
- wiki OpenStreetMap, `Key:piste:difficulty` et `Key:via_ferrata_scale` ;
- Chemins des Parcs, <https://admin.cheminsdesparcs.fr/api/v2/trek_difficulty/?language=fr&format=json> (quatre niveaux, sans définition de chacun dans cette donnée).

## Limites

- Un itinéraire non reçu (liste coupée par la source ou par le plafond de 50 par source) n'est pas filtré.
- L'ancienne carte garde l'ordre faux (ED4 à ED7 avant F, « Difficile » avant « Facile »).
