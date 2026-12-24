# Nuages, orage et vent en altitude (24/12/2026)

## Pourquoi
Les pratiquants citent Météo-France (21), meteoblue (21), Meteociel (3), MétéoSuisse (2) et Windy (2) (`docs/centralisation-sources.md`). Leurs contenus ne se recopient pas. Les valeurs qui manquaient à AlpiSafe existent en données ouvertes chez Open-Meteo, déjà branché.

## Ce qui est affiché
Un bloc replié de « À approfondir », entre « Par étages d’altitude » et « Comparer les modèles », et le même sur la page `/fr/meteo`, sous « heure par heure ». Rien ne part avant le clic. Tableau heure par heure du jour choisi :

| Colonne | Valeurs |
|---|---|
| Nuages | bas, moyens, hauts (%) |
| Pluie, neige | probabilité de précipitations (%), limite pluie-neige (m) |
| Soleil, orage | minutes de soleil sur l’heure, CAPE (J/kg) |
| Vent libre | direction et vitesse à 700 hPa, altitude de ce niveau arrondie à 100 m |

## Demande
Un point, 10 variables (au-delà, la demande compterait pour plusieurs appels), `dwd_icon_seamless`, 7 jours. Variables, couverture mesurée et variables écartées : `docs/sources-et-licences.md`, section Open-Meteo. Définitions lues le 24/12/2026 sur https://open-meteo.com/en/docs/dwd-api ; unités vérifiées sur une réponse réelle le même jour.

## Choix du modèle (ajouté le 24/12/2026)
Trois modèles au choix : allemand (DWD, par défaut), Météo-France, MétéoSuisse. Un seul est demandé et affiché à la fois : mêler deux modèles dans un tableau donnerait des heures incohérentes. Changer de modèle ne demande rien, il faut cliquer ; une réponse déjà reçue se réaffiche sans nouvelle demande. Chaque modèle ne reçoit que les variables qu’il sert, le reste s’écrit « n. f. », et une phrase dit ce qui manque. Un lieu hors du modèle suisse est annoncé comme tel, pas comme une panne.

## Limites dites à l’écran
- Le vent libre n’est pas celui d’une crête ; si le terrain dépasse l’altitude indiquée, il ne représente rien sur place.
- Le CAPE n’est pas une probabilité d’orage ; zéro ne veut pas dire « pas d’orage ».
- La limite pluie-neige s’arrête vers 5 jours et demi.
- Une valeur absente, une colonne de mauvaise longueur ou dans une autre unité s’écrit « n. f. », jamais zéro.

Aucun seuil, aucun code couleur, aucun verdict.

## Code
`src/domain/weather/aloft.ts` (demande et lecture), `fetchAloft` dans `src/lib/weather.ts`, `src/components/map/AloftSection.tsx`, `src/i18n/fr-aloft.ts`. Tests : `tests/unit/weather-aloft.test.ts`, `tests/e2e/meteo-altitude-libre.spec.ts`.
