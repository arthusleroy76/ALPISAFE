# Mesures des stations et des postes d'observation (conception du 24/12/2026)

Suite de `2026-12-21-hauteur-de-neige-design.md`. Le questionnaire cite Météo-France / BERA, White Risk et Data-avalanche ; le contenu des deux derniers ne se reprend pas. Des données ouvertes officielles donnent une partie de ce qu'on y cherche : ce que les stations mesurent et ce que les observateurs voient.

## Sources (conditions dans `sources-et-licences.md`)

| Source | Repris | Fraîcheur |
|---|---|---|
| Météo-France, réseau nivo-météorologique (`nivo_<année>.csv.gz`) | hauteur de neige, neige fraîche, air, vent, surface de la neige, chasse-neige vu, avalanche notée | environ un jour de retard |
| SLF, stations IMIS de neige | hauteur de neige, air, vent moyen, rafale sur 30 min | demi-horaire |
| SLF, stations IMIS de vent | air, vent moyen, rafale | demi-horaire |
| SLF, sites de mesure à la main (`study-plot`) | hauteur de neige, neige des 24 h (`HN_1D`, mesurée) | une fois par jour |

`/imis/daily-snow` reste écarté : valeurs de modèle.

## Champs écartés

- `aval_risque` : degré estimé par l'observateur, se confondrait avec le bulletin officiel. La colonne n'est pas lue.
- `ht_neige_alti`, `neige_fraiche`, `ff_alti`, `dd_alti` : valeurs « en altitude » sans altitude donnée.
- `etat_neige`, `phenspe*`, temps présent et nuages : tables de codes de l'OMM non reprises dans le descriptif.
- Grains, masse volumique, teneur en eau, sonde : profil de neige, lecture de spécialiste.
- `perssfrai` : valeurs `-99` et `-50` dont le sens n'est pas établi ; l'écran dit que la durée du cumul n'est pas indiquée.
- SLF : humidité, températures dans le manteau, rayonnement, écart de direction, capteurs `FLOWCAPT`, précipitations.

## Avalanches observées : colonnes vides

Comptage du 24/12/2026 sur les fichiers publics : `aval_genre`, `aval_descr`, `aval_depart`, `aval_expo` sont vides sur 2020, 2023, 2024, 2025 et 2026 ; deux valeurs en 2016. L'écran écrit « non fournies dans ces relevés » et qu'une absence ne dit rien du danger. Le code affiche genre, altitude de départ et versant si la colonne se remplit.

## Choix

- Relais sans aucune coordonnée : `/api/neige/fr` (tous les postes dont le dernier relevé a moins de 72 h, fichier gardé 1 h), `/api/neige/ch/releves` (tous les sites à la main, 10 min), `/api/neige/ch` inchangé (5 codes au plus : 3 stations de neige, 2 de vent). Le navigateur choisit les plus proches dans un rayon de 40 km.
- Affichage : un seul bloc replié « Neige au sol et mesures de stations » ; modèle et mesures restent séparés. Valeur absente : « non fourni ». Heures du point. Aucune couleur, aucun seuil de danger.
- Début janvier, l'année précédente est lue aussi.
- Seuils d'AlpiSafe : relevé français écarté après 72 h, relevé à la main et mesure automatique après 48 h.
- Au 24/12/2026, six massifs n'avaient aucun poste avec un relevé récent : Chartreuse, Thabor, Aspe-Ossau, Cerdagne-Canigou, Cinto-Rotondo et Renoso-Incudine. L'écran ne les nomme pas, car la liste change en cours de saison.
- Coupe-circuits : `NEXT_PUBLIC_MF_NIVO_URL=off`, `NEXT_PUBLIC_SLF_SNOW_URL=off`.

## Reste

Stations automatiques de Météo-France heure par heure (abonnement gratuit à cliquer par la personne). Mesures dans la synthèse de la sortie et la fiche imprimable.
