# Stations de mesure du Tyrol (27/12/2026)

Ajout au bloc « Neige au sol et mesures de stations », à côté du SLF, de MétéoSuisse et de Météo-France. Pas de nouvel écran.

## Source

- Fichier `https://wiski.tirol.gv.at/lawine/produkte/ogd.geojson` (184 Ko, 223 stations le 27/12/2026).
- Fiche https://www.data.gv.at/katalog/datasets/bb43170b-30fb-48aa-893f-51c60d27056f, lue le 27/12/2026 par son interface `api/hub/search/datasets/<id>` : « Wetterstationsdaten Tirol », Land Tirol, CC BY 4.0, mise à jour annoncée toutes les heures. L'adresse de téléchargement qu'elle donne (`lawine.tirol.gv.at/data/produkte/ogd.geojson`) redirige vers le fichier ci-dessus.
- Unités de la fiche : vent et rafales (`WG`, `WG_BOE`) en **km/h**, direction en degrés, neige et différences en cm, air en °C. Aucune conversion.

## Choix

- Seul `operator` = « LWD Tirol » (140 stations) est repris. « HD Tirol » (78) et les exploitations partagées (5) restent hors de l'écran : la page « Open Data » d'avalanche.report exclut des exploitants tiers, rien n'est confirmé pour eux.
- Relais `/api/neige/at` : fichier entier lu au plus une fois par 10 minutes (1 minute après un échec), liste compacte arrondie au dixième (34 Ko, environ 9 Ko compressés), sans paramètre. Le navigateur choisit les stations : aucune coordonnée ne part.
- Comme pour le SLF, deux groupes : les 2 stations les plus proches qui mesurent la neige, puis les 2 de vent sans neige les plus proches ; 40 km au plus. Loin au-delà de 15 km, ancienne au-delà de 3 h, valeurs retirées au-delà de 48 h.
- La neige fraîche calculée (`N24`, `N72`) n’est pas reprise : trois stations seulement la donnaient le 27/12, dont Axamer Lizum avec 64,7 cm en 24 h alors que sa hauteur n’avait pas bougé, et la fiche ne définit pas le calcul. Valeur absente : « non fourni », jamais zéro ; hauteur négative écartée. Hauteur négative, ou absente alors que sa variation est donnée : la variation n’est pas affichée, la station sort du groupe neige et dit « Hauteur de neige : non fournie » si elle reste pour le vent. Une station muette depuis plus de 48 h passe après les stations à jour.
- Aucune interpolation, aucune déduction de danger.
- Coupure : `NEXT_PUBLIC_TYROL_STATIONS_URL=off`.

## Limites

- Le fichier ne dit pas la qualité des mesures : un capteur givré peut donner un vent nul.
