# Comparaison des modèles météo (conception, 14/12/2026)

Demande (14/12/2026) : continuer le prompt maître, §6 Météo, « comparaison de modèles ». Réponse à la proposition : « Oui, lance-le ».

## Ce que la personne voit
Dans l'onglet Météo, sous la prévision d'un point (section « Prévision du point »), une section **« Comparer les modèles »** :
- un texte : les modèles diffèrent, l'écart entre eux montre une incertitude ; aucun n'est désigné comme le bon, rien n'est moyenné ni classé ; une fenêtre météo n'est pas un feu vert ;
- un bouton **« Comparer les modèles »** : rien ne part avant le clic ; la demande porte sur le même point arrondi que la prévision affichée ;
- après réponse : un choix de **valeur** (Température, Rafales, Précipitations, Neige) et le **jour** déjà choisi dans la prévision ; un tableau heure par heure, une colonne par modèle ;
- sous le tableau, pour chaque modèle : nom, producteur, maille, portée, heure du dernier calcul (ou « heure inconnue »), et jusqu'à quand il donne des valeurs à ce point ;
- une case sans valeur affiche « n. f. » (non fourni), jamais une valeur prise à un autre modèle.

## Modèles (identifiants vérifiés par une demande réelle le 14/12/2026, point de Chamonix)
| Assemblage demandé | Producteur | Maille, portée (pages Open-Meteo lues le 14/12) | `meta.json` lu pour l'heure du calcul |
|---|---|---|---|
| `dwd_icon_seamless` | Deutscher Wetterdienst | ICON-D2 2,1 km 48 h, ICON-EU 6,5 km 5 j, mondial 13 km 7,5 j | `dwd_icon_d2_native` (grille la plus fine) |
| `meteofrance_seamless` | Météo-France | AROME France HD 1,5 km 2 j (France et alentours), sinon ARPEGE 11 km Europe, 4 j | `meteofrance_arome_france_hd` |
| `meteoswiss_icon_seamless` | MétéoSuisse | ICON-CH1 1 km 33 h, ICON-CH2 2 km 5 j, Europe centrale | `meteoswiss_icon_ch1` |
| `ecmwf_ifs` | ECMWF | IFS HRES 9 km, 15 j demandés sur 7 | `ecmwf_ifs` |

Observé le 14/12 à Chamonix, sur 168 heures : DWD et ECMWF 168 valeurs, MétéoSuisse 128, Météo-France 104. Les `meta.json` des assemblages (`*_seamless`) répondent 404 : on lit celui de la grille nommée.

## Valeurs comparées
`temperature_2m`, `wind_gusts_10m`, `precipitation`, `snowfall` : 4 valeurs × 4 modèles = 16 variables en une demande. Au-delà de 10 variables, Open-Meteo compte la demande pour plus d'un appel (règle déjà notée dans `sources-et-licences.md`) : environ 2 appels par comparaison, seulement au clic.
Non comparés : isotherme 0 °C (absent chez Météo-France et l'ECMWF), visibilité (absente de presque tous).
Signalé à l'écran : rafales de l'ECMWF = maximum des 3 heures précédentes (1 heure ailleurs) ; neige de l'ECMWF estimée par Open-Meteo à partir des précipitations et de la température.

## Lecture de la réponse
Clés `<variable>_<modèle>` (ex. `temperature_2m_meteofrance_seamless`), unités dans `hourly_units` sous la même clé. Une colonne absente, d'une autre longueur, ou dont l'unité n'est pas l'unité attendue (Open-Meteo écrit `undefined` quand le modèle ne fournit pas la valeur) reste vide. Même garde que `parseForecast`.

## Licences
Open-Meteo : CC BY 4.0, « Weather data by Open-Meteo.com » déjà affiché. Producteurs (page licence d'Open-Meteo, lue le 14/12) : DWD, ECMWF et MétéoSuisse sous CC BY ; Météo-France sous sa licence de données publiques (Licence Ouverte 2.0, déjà notée pour le bulletin). Chaque producteur est nommé à côté de ses valeurs.

## Hors lot
Cartes animées, radar (sources nouvelles à vérifier), comparaison sur les heures de passage, ensembles (probabilités), mémorisation.
