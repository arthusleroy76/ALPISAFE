# Sources météo de montagne : modèles, stations, radar, foudre (27/12/2026)

Recherche seule : rien n'est codé, et le registre `docs/sources-et-licences.md` n'est pas modifié. Toutes les pages et adresses ci-dessous ont été lues ou appelées le 27/12/2026 entre 10 h 40 et 11 h 00 UTC, en GET, sans clé ni compte. Ce qui n'a pas été lu est marqué « non lu ». MétéoSuisse (stations et prévision locale) est traité dans `2026-12-24-meteosuisse-donnees-ouvertes-proposition.md`.

## À retenir d'abord

1. **GeoSphere arrête des jeux de données.** La page d'INCA v1 annonce son arrêt « fin décembre ». La prévision AROME 2,5 km (`nwp-v1-1h-2500m`) n'a plus de calcul depuis le 04/11/2026, et Open-Meteo (`geosphere_arome_austria`) en est resté à la même date. Tout branchement doit viser les versions v2 à 1 km.
2. **Hors de son domaine, un assemblage « seamless » répond quand même** avec un autre modèle. Au Mont-Blanc, `metno_seamless`, `knmi_seamless`, `dmi_seamless` et `geosphere_seamless` renvoient des valeurs sans dire d'où elles viennent.
3. **Aux Pyrénées**, `icon_d2`, `meteoswiss_icon_ch1`, `ch2` et `italia_meteo_arpae_icon_2i` répondent « No data is available for this location ». Il reste AROME, ARPEGE, ICON-EU, IFS et UKMO.
4. **L'ensemble coûte cher en appels** : une demande de 4 variables a été comptée 16 à 20 appels.
5. **L'offre payante la moins chère d'Open-Meteo (Standard) n'inclut pas** les API Ensemble, Previous Runs, Historical ni Single Runs.

## 1. Open-Meteo

### Grille

| Question | Constat |
|---|---|
| Données | Modèles nationaux, ensembles, passés, réanalyses, altitude. JSON |
| Accès | API documentée, sans clé en gratuit |
| Licence | CC BY 4.0 pour les données ; serveur en AGPLv3 ([licence](https://open-meteo.com/en/licence)). La page cite UK Met Office en **CC BY-SA**, Météo-France, NOAA, CMC et JMA sous leur propre licence, et demande en plus de citer Copernicus pour le relief et les réanalyses |
| Reprise permise | Copie, modification et usage commercial des données avec attribution. L'**API gratuite**, elle, est réservée au non commercial : ni abonnement ni publicité, dons permis ([conditions](https://open-meteo.com/en/terms)) |
| Attribution | Lien « Weather data by Open-Meteo.com » à côté des données, lien vers CC BY 4.0, modifications signalées |
| Coût et quotas | Gratuit : 600/min, 5 000/h, 10 000/jour, 300 000/mois ([tarifs](https://open-meteo.com/en/pricing)). Plus de 10 variables ou de 2 semaines comptent pour plusieurs appels |
| Prix payant | La page officielle n'affiche pas les montants sans JavaScript. Le [billet de l'éditeur du 12/06/2023](https://openmeteo.substack.com/p/api-subscriptions-for-commercial) donne 29 $/mois (Standard, 1 million d'appels) et 99 $/mois (Professional, 5 millions). **À confirmer sur la page tarifs dans un navigateur.** Les API Ensemble, Previous Runs, Single Runs et Historical demandent Professional |
| Fraîcheur | La réponse ne porte pas l'heure du calcul. Elle se lit dans `api.open-meteo.com/data/<modèle>/static/meta.json` |
| Données personnelles | Le point demandé part vers le service |
| Fiabilité | Gratuit sans garantie ; 99,9 % visé en payant |

### Modèles : identifiants, maille, portée

Maille et portée lues sur les pages par modèle (`/en/docs/meteofrance-api`, `dwd-api`, `meteoswiss-api`, `italia-meteo-arpae-api`, `ukmo-api`, `ecmwf-api`). « Heures » = heures de température servies le 27/12 à 45,92 N 6,87 E, altitude 2 400 m, `forecast_days=16`, comptées depuis le 27/12 à 0 h UTC.

| `models=` | Maille | Portée annoncée | Heures servies | Dernier calcul lu (UTC) |
|---|---|---|---|---|
| `meteofrance_arome_france_hd` | 1,5 km | 2 jours | 55 | 27/12 03 h |
| `meteofrance_arome_france` | 2,5 km | 2 jours | 55 | `meta.json` : 404 sous ce nom |
| `meteofrance_arome_france_hd_15min` | 1,5 km, 15 min | 6 h | 17 | non lu |
| `meteofrance_arpege_europe` | 11 km | 4 jours | 109 | 27/12 06 h |
| `meteofrance_seamless` | mélange | 4 jours | 109 | par modèle |
| `meteoswiss_icon_ch1` | 1 km | 33 h | 40 | 27/12 06 h |
| `meteoswiss_icon_ch2` | 2 km | 120 h | 127 | 27/12 06 h |
| `icon_d2` | 2,1 km | 48 h | 58 | 27/12 09 h (`dwd_icon_d2_native`) |
| `icon_eu` | 6,5 km | 5 jours | 127 | 27/12 06 h |
| `icon_global` / `icon_seamless` | 13 km / mélange | 7,5 jours | 181 | par modèle |
| `italia_meteo_arpae_icon_2i` | 2 km | 3 jours | 73 | 27/12 00 h |
| `ecmwf_ifs` | 9 km | 15 jours | 361 | 27/12 00 h |
| `ecmwf_ifs025` | 25 km, pas de 3 h | 15 jours | 361 | 27/12 00 h |
| `gfs_seamless` | non lu | non lu | 384 | 27/12 00 h (`ncep_gfs013`) |
| `ukmo_seamless` | 10 km (UKV 2 km : îles Britanniques) | 7 jours | 169 | 27/12 00 h |
| `gem_seamless` | non lu | non lu | 241 | non lu |
| `jma_seamless` | non lu | non lu | 265 | non lu |
| `knmi_seamless`, `dmi_seamless`, `metno_seamless`, `geosphere_seamless` | repli probable au Mont-Blanc | non lu | 361 | `geosphere_arome_austria` figé au 04/11 |

### Modèle × variable (mesuré au Mont-Blanc, 2 400 m)

Nombre d'heures non vides ; « · » = aucune valeur.

| Variable | AROME HD | AROME 2,5 | ARPEGE Eu | ICON-CH1 | ICON-CH2 | ICON-D2 | ICON-EU | ICON seamless | ICON-2I | IFS 9 km | IFS 0,25° | GFS | UKMO |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `temperature_2m`, `wind_gusts_10m`, `cape` | 55 | 55 | 109 | 40 | 127 | 58 | 127 | 181 | 73 | 361 | 361 | 384 | 169 |
| `snowfall` | · | 55 | 109 | 40 | 127 | 58 | 127 | 181 | 73 | 361 | 361 | 384 | 169 |
| `snow_depth` | · | · | · | 40 | 127 | 58 | 127 | 181 | 73 | 361 | 361 | 384 | · |
| `freezing_level_height` | · | · | · | 40 | 127 | 58 | 127 | 181 | 73 | · | · | 384 | 61 |
| `snowfall_height` | · | · | · | 40 | 127 | 58 | 127 | 127 | 73 | · | · | · | · |
| `precipitation_probability` | · | · | · | 40 | 127 | 55 | 127 | 181 | · | 349 | 349 | 384 | 247 |
| `wind_speed_850/700/500hPa`, `temperature_850hPa` | · | 55 | 109 | · | · | 58 | 127 | 181 | 73 | · | 361 | 384 | 169 |
| `cloud_cover_low/mid/high` | 55 | 55 | 109 | 40 | 127 | 58 | 127 | 181 | 73 | 361 | 361 | 384 | 169 |
| `visibility` | · | · | · | · | · | · | · | · | · | 361 | · | 384 | 169 |
| `uv_index` | · | · | · | · | · | · | · | · | · | · | · | 384 | 61 |
| `shortwave_radiation`, `sunshine_duration` | · | 55 | 109 | 40 | 127 | 58 | 127 | 181 | 73 | 361 | 361 | 384 | 61 |

`is_day` est servi 384 h partout : il est calculé, pas prévu par le modèle. La probabilité de précipitations d'un modèle déterministe vient d'un ensemble (dit sur la page MétéoSuisse), ce qu'il faut écrire à l'écran.

Pour le comparateur : l'isotherme 0 °C se compare entre ICON-CH, ICON et GFS, pas avec Météo-France ni l'ECMWF. Le vent à 700 hPa ne se compare pas avec ICON-CH.

### Altitude et appels testés

`elevation=` fixe l'altitude de la correction statistique ; `elevation=nan` la désactive (`/en/docs`). Sans lui, un modèle de terrain à 90 m est utilisé.

```
curl -sS -m 20 "https://api.open-meteo.com/v1/forecast?latitude=45.92&longitude=6.87&elevation=2400&hourly=temperature_2m&forecast_hours=2"
{"latitude":45.90935,"longitude":6.9148893,…,"elevation":2400.0,
 "hourly":{"time":["2026-12-27T10:00","2026-12-27T11:00"],"temperature_2m":[-5.2,-6.0]}}
```

En-têtes reçus : `X-RateLimit-Cost: 1.0`, `X-RateLimit-Limit: 600.0`, `X-RateLimit-Window: 60` ; pas de `Cache-Control`. La demande actuelle du comparateur (4 modèles, 4 variables, 7 jours) est comptée **1,6 appel**.

### API sœurs

| API et adresse | Essai du 27/12 | Coût compté | Utilité |
|---|---|---|---|
| Previous Runs : `previous-runs-api.open-meteo.com/v1/forecast?…&hourly=temperature_2m,temperature_2m_previous_day1,temperature_2m_previous_day3&models=icon_seamless` | HTTP 200, champs `_previous_day1` à `_previous_day7` servis | 1 (8 variables, 7 jours) | Dire « la prévision d'hier annonçait X » sans rien stocker |
| Ensemble : `ensemble-api.open-meteo.com/v1/ensemble?…&models=icon_eu` | HTTP 200, un champ par membre | 2 (1 variable, 1 jour), 16 (4 variables, 5 jours, ICON-EU), 20,4 (IFS, 7 jours) | Fourchette entre membres |
| Historical : `archive-api.open-meteo.com/v1/archive?…&start_date=2026-12-18&end_date=2026-12-26&daily=temperature_2m_max,snowfall_sum` | HTTP 200 : neige du 19/12 = 11,76 cm, maximum du 26/12 = 5,5 °C | 1 | Jours précédents et même date l'an passé |
| Historical Forecast : `historical-forecast-api.open-meteo.com/v1/forecast` | HTTP 200 | 1 | Prévisions passées d'un modèle |
| Single Runs : `single-runs-api.open-meteo.com/v1/forecast?…&run=2026-12-26T00:00` | HTTP 200 | 1 | Un calcul précis |
| Elevation : `api.open-meteo.com/v1/elevation?latitude=45.8326,45.92,42.79&longitude=6.8652,6.87,0.14` | HTTP 200 `{"elevation":[4792.0,1034.0,2246.0]}` | 1 par point | Copernicus DEM GLO-90 |

Membres reçus et écart de température à la 36e heure au point d'essai :

| `models=` | Membres | Température mini à maxi (°C) |
|---|---|---|
| `meteoswiss_icon_ch1` (33 h annoncées, valeur reçue) | 11 | −2,3 à −0,4 |
| `meteoswiss_icon_ch2` | 21 | −1,6 à −0,2 |
| `icon_d2` (48 h) | 20 | −2,4 à −1,1 |
| `icon_eu` (5 jours) | 40 | −3,4 à −1,2 |
| `ecmwf_ifs025` (15 jours) | 51 | −2,1 à −0,3 |
| `gfs025` | 31 | −5,2 à −3,3 |
| `ukmo_global_ensemble_20km` | 18 | −4,9 à −2,8 |

L'archive commence en 1940 (ERA5, 25 km, retard de 5 jours), 1950 (ERA5-Land, 11 km) et 2017 (IFS, 9 km, sans retard) ([page](https://open-meteo.com/en/docs/historical-weather-api)). Une dispersion entre membres n'est pas une probabilité vérifiée : l'écrire comme « écart entre les scénarios du modèle ».

**Mode retenu : reprendre**, comme aujourd'hui, avec attribution. Ajouter d'abord AROME HD, ICON-CH1/CH2 et ICON-2I au choix du modèle, puis Previous Runs. L'ensemble au clic seulement, avec une ou deux variables.

**Dépend de la personne** : prendre l'offre payante avant toute ouverture publique, et choisir Standard (sans les API sœurs) ou Professional.

## 2. Météo-France, portail des API

Le portail (`portail-api.meteofrance.fr`) ne sert qu'une page vide sans JavaScript. Les constats viennent des fiches `https://www.data.gouv.fr/api/1/dataservices/<nom>/`. Appels directs à `public-api.meteofrance.fr` sans clé : HTTP 401 « Missing Credentials ».

| API (fiche data.gouv.fr) | Contenu et format | Licence affichée | Quota |
|---|---|---|---|
| `api-modele-arome` | AROME, GRIB2, GeoTIFF ou PNG | Licence Ouverte 2.0 | 100/min |
| `api-modele-arome-prevision-immediate` | AROME-PI, très courte échéance | Licence Ouverte 2.0 | 100/min |
| `api-modele-arpege` | ARPEGE, GRIB2, GeoTIFF ou PNG | Licence Ouverte 2.0 | 100/min |
| `api-package-arome-1` | AROME par paquets | non affichée | 100/min |
| Données Radar (`DonneesPubliquesRadar`) | Mosaïques et radars, toutes les 5 min | Licence Ouverte 2.0 | 850 par 5 min |
| Package Radar | Idem, par paquets | Licence Ouverte 2.0 | 100/min |
| `api-bulletin-vigilance` | JSON et vignettes PNG, par département | Licence Ouverte 2.0 | 60/min |
| `api-package-observations` | Plus de 2 000 stations, 6 min ou horaire, 24 h | Licence Ouverte 2.0 | 100/min |
| `api-donnees-climatologiques` | CSV par station | Licence Ouverte 2.0 | 100/min |

Il existe aussi des ensembles AROME (900/min) et ARPEGE (400/min), sans licence affichée sur leur fiche.

Attribution : « Météo-France » et la date de mise à jour. La position de la personne ne part pas si le site passe par son relais. Aucune disponibilité garantie (déjà noté au registre).

Pour souscrire (parcours **non vérifié** à l'écran) : se connecter avec le compte existant sur `portail-api.meteofrance.fr`, ouvrir la fiche de l'API, s'abonner, puis générer une clé. Ne coller la clé que dans la configuration du serveur, jamais dans le chat.

**Mode retenu** : Vigilance et Observations en **reprendre** (JSON, petit volume). Radar en **reprendre** plus tard (il faut dessiner la mosaïque côté serveur). AROME et ARPEGE : **relier à Open-Meteo**, qui les sert déjà ; traiter le GRIB2 nous-mêmes n'apporte rien au stade actuel.

**Dépend de la personne** : s'abonner aux API Vigilance, Observations et Radar.

## 3. GeoSphere Austria, Dataset API

| Question | Constat |
|---|---|
| Données | Stations TAWES 10 min, synop horaire, climat quotidien, INCA 1 km, nowcast 15 min, AROME 1 km, ensemble 1 km (p10, p50, p90), neige modélisée `snowgrid_cl` 1 km |
| Accès | `https://dataset.api.hub.geosphere.at/v1/`, sans clé, `access-control-allow-origin: *` |
| Licence | CC BY 4.0 (pages des jeux [TAWES](https://data.hub.geosphere.at/dataset/tawes-v1-10min) et [INCA](https://data.hub.geosphere.at/dataset/inca-v1-1h-1km)) |
| Attribution | « GeoSphere Austria », lien et CC BY 4.0 ; libellé exact à lire avant de coder ; DOI propre à chaque jeu |
| Quotas | 5/s et 240/h, 1 million de valeurs par demande ([limites](https://dataset.api.hub.geosphere.at/v1/docs/user-guide/request-limit.html)) |
| Fraîcheur | Heure de la mesure ou `reference_time` dans la réponse |
| Couverture | Autriche et abords : le nowcast répond « outside of dataset bounds » au Mont-Blanc |

Essais (HTTP 200) :

```
/station/current/tawes-v1-10min?parameters=TL,FF,FFX,SCHNEE&station_ids=11316,11126,11310,11127  (1 657 o)
"timestamps":["2026-12-27T10:40+00:00"] … "TL":{"data":[-4.4]}, "FF":{"data":[6.8]} (m/s), "SCHNEE":{"data":[null]} (cm)

/timeseries/forecast/nwp-v2-1h-1km?parameters=2t,sf,snowlmt,10fg&lat_lon=47.07,11.38  (3 155 o)
"reference_time":"2026-12-27T06:00+00:00"

/timeseries/forecast/nowcast-v1-15min-1km?parameters=t2m,rr,pt,fx&lat_lon=47.07,11.38  (1 085 o)
"reference_time":"2026-12-27T10:30+00:00"
```

TAWES : 288 fiches de station ; à 9 h UTC, 117 stations sur 282 actives donnaient une hauteur de neige. La station 11316 (Pitztaler Gletscher) : 119 cm. La valeur « courante » peut être vide : relire la dernière heure.

**Mode retenu : reprendre** les stations (même principe que MétéoSuisse), puis l'ensemble v2 si le besoin se confirme. Le quota de 240/h impose un relais avec cache.

**Dépend de la personne** : rien.

## 4. Italie : stations des Alpes

| Source | Licence | Accès testé | Neige au sol | Fraîcheur constatée |
|---|---|---|---|---|
| Haut-Adige (Province de Bolzano) | CC0 ([fiche](https://data.civis.bz.it/it/dataset/misure-meteo-e-idrografiche), mise à jour le 03/09/2026) | `geoservices.buergernetz.bz.it/services/meteo/v1/stations` (95 ko) et `/sensors` (184 ko), JSON, CORS ouvert | 26 capteurs `HS` en cm | 11 h 30 CET le 27/12 |
| Trentin (Meteotrentino) | CC BY 4.0 (fiches `dati.trentino.it`) | `dati.meteotrentino.it/service.asmx/getListOfMeteoStations` et `getLastDataOfMeteoStation?codice=T0360`, XML | `snow_depth_list`, présente à T0360 (61 cm), vide ou absente sur les 9 autres codes essayés | 11 h 45 CET |
| Piémont (ARPA) | CC BY 4.0 (« salvo ove diversamente indicato », [notes légales](https://www.arpa.piemonte.it/note-legali)) | `utility.arpa.piemonte.it/api_realtime/pie_neve`, `pie_anag`, `/data_pie` (3 jours), JSON sans clé ; description `openapi.json` | `validated_snow_height`, quotidienne à 8 h (station S5612, Sommeiller, 2 977 m : 78 cm le 26/12) | veille ou jour même |
| Vénétie (ARPAV) | CC BY 4.0 Italie (« salvo diversamente specificato ») | `api.arpa.veneto.it/REST/v1/…` : essais en 400, 500 ou liste vide ; aucune documentation trouvée | non obtenue | — |
| Vallée d'Aoste (Centro funzionale) | CC BY 4.0 (fenêtre de licence du téléchargement) | Formulaire `presidi2.regione.vda.it/str_dataview_download` avec cases à cocher ; aucune API trouvée | nivomètres horaires, non validés | — |

Le Haut-Adige publie aussi `api-weather.services.siag.it/api/v2/station?categoryId=1&format=json` (CC0, HTTP 200, `Cache-Control: max-age=600`). Piémont et Trentin : quotas et disponibilité non lus. Piémont : CORS non constaté (HEAD refusé en 405), prévoir un relais.

**Mode retenu** : Bolzano et Piémont en **reprendre** ; Trentin en **reprendre** après repérage des stations à neige ; Vénétie et Vallée d'Aoste en **relier**.

**Dépend de la personne** : rien pour les trois premières. Une demande à ARPAV ou au Centro funzionale seulement si leur reprise devient utile.

## 5. Espagne et Andorre

**AEMET OpenData.** Données d'observation et de prévision, API REST avec clé gratuite obtenue par courriel (page d'accueil d'`opendata.aemet.es`). [Note légale](https://www.aemet.es/es/nota_legal) : réutilisation commerciale ou non autorisée, mention « Fuente: AEMET » (ou « Información elaborada utilizando, entre otras, la obtenida de la Agencia Estatal de Meteorología »), date de mise à jour conservée, aucun soutien suggéré. Un appel sans clé à `/opendata/api/observacion/convencional/todas` rend HTTP 200 sans contenu utile. Quotas et durée de la clé : **non lus** (la FAQ est en PDF, texte non extrait). Stations des Pyrénées et hauteur de neige : **à vérifier avec une clé**.

Mode retenu : **reprendre**, après essai. Dépend de la personne : demander la clé.

**Andorre.** `https://www.meteo.ad/` répond (103 ko). Aucune API, aucun jeu ouvert et aucune licence de réutilisation trouvés sur la page d'accueil ; `/legal` ne traite que des données personnelles. Mode retenu : **relier**.

## 6. ECMWF, Copernicus, Meteostat

- **ECMWF Open Data** ([page](https://www.ecmwf.int/en/forecasts/datasets/open-data)) : CC BY 4.0, usage commercial permis, GRIB2 en 0,25° et désormais 0,1°, 12 derniers calculs seulement. Il faudrait décoder du GRIB : **recalculer n'apporte rien**, Open-Meteo sert déjà l'IFS.
- **Copernicus CDS, ERA5** : la fiche `reanalysis-era5-single-levels` est en CC BY 4.0, clé gratuite. Fichiers lourds à traiter ; l'API Historical d'Open-Meteo rend le même service en JSON. **Non branché.**
- **Meteostat** ([licence](https://meteostat.net/docs/license)) : données redistribuées par Meteostat en **CC BY 4.0** (et non CC BY-NC comme supposé), avec réserve pour les données lues directement chez un service national. Agrégateur sans apport pour la neige face aux sources directes : **non retenu**.

## 7. Radar et foudre hors de France

- **DWD radar** (`maps.dwd.de/geoserver/dwd/wms`, conditions déjà au registre) : couche `dwd:Niederschlagsradar` (produit RV, 1 km, 5 min, mm/h, observation puis prévision d'environ 2 h). GetMap testé sur 44–49 N, 5–13 E : HTTP 200, PNG 12 ko. Emprise annoncée 45,7–56,2 N, 1,5–18,7 E : le sud des Alpes et les Pyrénées sont hors champ. Une demande GetCapabilities (981 ko) a échoué une fois en 502, puis réussi. Mode : **reprendre**, en distinguant image observée et image prévue selon l'heure.
- **DWD foudre** : le même service publie `dwd:Blitzdichte` (densité d'éclairs des 15 dernières minutes, mise à jour toutes les 5 min, unités génériques). Couverture des Alpes **non vérifiée** et aucune image demandée. À examiner avant Blitzortung.
- **MétéoSuisse radar** ([page](https://opendatadocs.meteoswiss.ch/d-radar-data/d1-precipitation-radar-products)) : précipitations (PRECIP, CombiPrecip) toutes les 5 min en HDF5, ouvertes sous les conditions MétéoSuisse déjà au registre ; produits de réflectivité annoncés pour fin février 2027. Demande un traitement côté serveur : **plus tard**.
- **GeoSphere INCA / nowcast** : voir section 3, Autriche seulement.
- **Blitzortung** ([contact](https://www.blitzortung.org/en/contact.php)) : données montrées « only for private and entertainment purposes », interdites pour l'alerte orage ; usage des données brutes réservé aux propriétaires de station, à des fins non commerciales ; une mention parle de CC BY-SA 4.0 pour les applications des contributeurs, qui doivent servir depuis leur propre serveur. Contradictoire : **non branché**, au plus un lien.

## Tableau récapitulatif, par utilité pour un outil gratuit

| Source | Licence lue (27/12/2026) | Coût / quota | Mode retenu | Ce qui dépend de la personne |
|---|---|---|---|---|
| Open-Meteo, modèles supplémentaires | CC BY 4.0 (UKMO : CC BY-SA) | Gratuit non commercial, 10 000/jour | Reprendre | Offre payante avant ouverture |
| Open-Meteo, Previous Runs et Ensemble | idem | idem ; ensemble 16 à 20 appels ; hors offre Standard | Reprendre, au clic | Choisir Standard ou Professional |
| GeoSphere Austria | CC BY 4.0 | Gratuit, 240/h | Reprendre (relais, v2) | — |
| Bolzano, stations et neige | CC0 | Gratuit, quota non lu | Reprendre | — |
| ARPA Piémont, neige | CC BY 4.0 | Gratuit, quota non lu | Reprendre | — |
| Météo-France Vigilance et Observations | Licence Ouverte 2.0 | Gratuit, 60 et 100/min | Reprendre | S'abonner sur le portail |
| Meteotrentino | CC BY 4.0 | Gratuit, quota non lu | Reprendre | — |
| DWD radar et foudre | CC BY 4.0 (lue le 14/12) | Gratuit, quota non publié | Reprendre (foudre : à vérifier) | — |
| AEMET OpenData | Réutilisation permise avec « Fuente: AEMET » | Clé gratuite, quota non lu | Reprendre après essai | Demander la clé |
| Météo-France radar | Licence Ouverte 2.0 | Gratuit, 850 par 5 min | Reprendre, plus tard | S'abonner |
| MétéoSuisse radar | Conditions MétéoSuisse (registre) | Gratuit | Plus tard | — |
| Vénétie, Vallée d'Aoste | CC BY 4.0 | Gratuit, pas d'accès simple | Relier | — |
| ECMWF Open Data, ERA5 (CDS) | CC BY 4.0 | Gratuit, traitement lourd | Non branché (déjà via Open-Meteo) | — |
| Meteostat | CC BY 4.0 | Gratuit à la source, service payant possible | Non retenu | — |
| Andorre (meteo.ad) | Aucune licence trouvée | — | Relier | — |
| Blitzortung | Usage privé, contradictoire | — | Non branché | — |
