# Stations automatiques de MétéoSuisse (conception du 25/12/2026)

Lot 1 de `2026-12-24-meteosuisse-donnees-ouvertes-proposition.md`. Suite de `2026-12-24-mesures-neige-stations-design.md` : même bloc, mêmes seuils, même façon d'écrire.

## Source
Collection `ch.meteoschweiz.ogd-smn`. Un fichier par station : `…/ogd-smn/<code>/ogd-smn_<code>_t_now.csv`. Conditions dans `sources-et-licences.md`.

| Colonne | Sens (`ogd-smn_meta_parameters.csv`) | À l'écran |
|---|---|---|
| `reference_timestamp` | UTC, fin de l'intervalle | heure du point et ancienneté |
| `tre200s0` | air à 2 m, °C, instantané | visible |
| `fu3010z0`, `dkl010z0` | vent moyen sur 10 min, km/h ; direction, degrés | visible |
| `fu3010z1` | rafale d'une seconde, maximum sur 10 min, km/h | visible |
| `htoauts0` | hauteur de neige automatique, cm | visible, pour les stations qui la mesurent |
| `ure200s0` | humidité à 2 m, % | replié |
| `rre150z0` | précipitations sur 10 min, mm | replié |
| `sre000z0` | soleil sur 10 min, minutes | replié |

Non repris : rayonnement, pression, températures du sol, point de rosée, température « chill », indice de foehn (`wcc006s0`, dont le codage n'a pas été lu).

## Choix
- Lecture directe par le navigateur (CORS `*`), au clic seulement, sans relais : environ 9 Ko par station.
- Liste figée (`meteosuisse-stations.json`, script `scripts/meteosuisse-stations.mjs`) : les stations qui mesurent encore l'air ou le vent. Chargée au clic.
- Deux stations les plus proches, 40 km au plus ; signalée loin après 15 km, ancienne après 3 h ; valeurs retirées après 48 h. Seuils d'AlpiSafe.
- La dernière ligne qui porte une mesure ; toutes ses valeurs sont de la même heure. Vide : « non fourni ».
- Colonnes retrouvées par leur nom. Fichier illisible ou en panne : la source est nommée, le reste s'affiche.
- Fichier du jour sans mesure (juste après minuit UTC, station muette) : dit tel quel, sans aller chercher la veille.
- Coupe-circuit : `NEXT_PUBLIC_METEOSWISS_SMN_URL=off`.
