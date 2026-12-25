# Recherche : nuages sur la carte (18/12/2026)

Recherche seulement, aucun code. Les essais ont été faits le 18/12/2026 vers 10 h 30 UTC, sans clé ni compte, avec `curl -m 20`. Chaque ligne dit si elle est **lue** (page officielle), **constatée** (essai réel) ou **supposée**.

## Recommandation

**Satellite Meteosat (MTG) par EUMETView, en observation passée.** C'est la seule source trouvée qui répond à toutes les conditions de la carte : WMS en EPSG:3857, dimension temps, sans clé, CORS ouvert, licence CC BY 4.0 usage commercial compris, redistribution permise.

Elle montre ce que les nuages ont fait pendant les dernières heures, jamais ce qu'ils vont faire. Aucune source de **prévision** de nuages en tuiles n'a été trouvée : aucune source utilisable en l'état pour une couche de prévision de nébulosité. Les pistes de prévision sont à la fin.

## Source retenue : EUMETSAT EUMETView (Meteosat MTG et MSG)

| Point | Constat | Preuve |
|---|---|---|
| Service | `https://view.eumetsat.int/geoserver/wms`, WMS 1.3.0 | Constaté : GetCapabilities 200, 282 kB, 2,5 s |
| Projections | EPSG:3857 et EPSG:4326 | Constaté (liste des CRS de la capacité) |
| Couche conseillée | `mtg_fd:rgb_geocolour` (Geo Colour RGB, MTG-I, disque entier) | Constaté : 200, PNG |
| Autres couches utiles | `mtg_fd:ir105_hrfi` (infrarouge 10,5 µm, nuit comprise), `mtg_fd:rgb_fog` (brouillard et nuages bas), `msg_fes:ir108` (MSG, repli), `mtg_fd:rgb_cloudtype`, `msg_fes:cth` (hauteur du sommet, MSG) | Constaté : noms présents dans GetCapabilities ; tuiles essayées pour ir105_hrfi, rgb_geocolour, rgb_fog, msg_fes:ir108 seulement |
| Temps | Dimension `time`, `nearestValue=1`. MTG : un pas de 10 min (`PT10M`), du 23/09/2024 à l'heure courante. MSG : 15 min (`PT15M`), depuis 09/2020 | Constaté (GetCapabilities). Défaut au 18/12 à 10:28 : 10:10, soit environ 18 min de retard |
| Horizon | Passé seulement (observation). Pas de futur | Nature du produit |
| Résolution | MTG FCI : 1 km au nadir (`hrfi`), plus grossier sur les Alpes à cause de l'angle de vue. MSG : 3 km au nadir | Lu : résumé de la couche ; sur les Alpes **supposé** de l'ordre de 1,5 à 2 km (MTG) et 4 à 5 km (MSG) |
| Tuile essayée | 256x256, EPSG:3857, tuile z6 x33 y22 (Alpes) : voir plus bas | Constaté |
| Délais | 0,18 à 0,70 s (MTG), 0,26 et 1,5 s (MSG) | Constaté, 8 requêtes |
| CORS | `access-control-allow-origin: *`, `GET, OPTIONS` | Constaté |
| Cache | `cache-control: max-age=604800` (7 jours) | Constaté |
| Limites | En-têtes `x-rate-limit-limit: 20` (fenêtre d'environ une seconde d'après `x-rate-limit-reset`, supposé), action « Delay excess requests 1000ms » ; `x-concurrent-limit-user: 8` | Constaté : en-têtes ; le service **retarde** au-delà, il ne refuse pas (dit par l'en-tête). Par IP ou par session : **non vérifié** |
| Coût, clé | Capacités : `<Fees>none</Fees>`, `<AccessConstraints>none</AccessConstraints>`. Aucune clé demandée | Constaté |
| Transparence | **Opaque** : les images RGB (geocolour, fog, MSG IR) sont du RGB 8 bits sans canal alpha ; `ir105_hrfi` est en palette avec `tRNS`, avec une image qui paraît opaque dans les Alpes. Les nuages **ne laissent pas voir la carte** : la couche couvre la carte, il faut une opacité réglée (ou un mode de fusion) pour laisser voir le relief dessous | Constaté (`file`, octets tRNS) et vu avec Read |
| Aucune couche « nuages seulement avec alpha » | Les couches `clm` (masque de nuages) et `cth` existent pour MSG seulement (`msg_fes:clm`, `msg_fes:cth`) ; leur transparence n'a **pas** été essayée | Constaté (noms) ; **non essayé** |

### Licence (lue)

- Texte : EUMETSAT Data Policy, « Last amended on 25 November 2025 », <https://www-cdn.eumetsat.int/files/2026-01/45173%20-%20Data_Policy.pdf>, lue le 18/12/2026.
- Article 4 : les « Advanced Image Products » de SEVIRI et FCI, donc les images RGB et les canaux en WMS (définition : « visualisations of individual channels (e.g. used in Web Map Services) »), sont « Core ».
- Article 5.1 : « Access to Core Data and Products is granted to all users world-wide on a Free and Unrestricted basis under a CC-BY-4.0 licence ». Définition de « Free and Unrestricted » : « available Without Charge for any kind of use, re-use and sharing, including redistribution, and with no conditions on use ».
- Article 6.1 : « Users may redistribute all Core Data and Products. »
- Article 6.3, attribution imposée : « [Contains modified] EUMETSAT [Meteosat/Metop] [data/product] [Year of publication or distribution] ». Pour AlpiSafe, à adapter : « Contient des données Meteosat modifiées d'EUMETSAT, 2026 » (formule exacte à valider avec la personne ; l'article dit « adapted as appropriate »).
- Article 7.2 : les droits sur une image générée à partir des données sont ceux du fournisseur du service, ici EUMETSAT.
- Usage public et commercial : permis par ces articles. **Non lu** : des conditions propres au service EUMETView (le guide <https://user.eumetsat.int/resources/user-guides/eumetview-guide> ne s'affiche pas sans JavaScript ; la recherche n'a trouvé aucun texte séparé). Rien n'a donc été lu qui interdise l'appel direct depuis un navigateur, mais l'absence de règle n'est pas une preuve : à confirmer en écrivant à EUMETSAT si la personne le souhaite (je n'en envoie aucune).

### Requêtes de tuile qui marchent (constatées)

Tuile z6, x33, y22 (Alpes), `bbox=626172.136,5635549.221,1252344.271,6261721.357` :

```
https://view.eumetsat.int/geoserver/wms?service=WMS&version=1.3.0&request=GetMap&layers=mtg_fd:rgb_geocolour&styles=&format=image/png&transparent=true&crs=EPSG:3857&width=256&height=256&bbox=626172.136,5635549.221,1252344.271,6261721.357&time=2026-12-18T09:00:00Z
```

| Couche | Heure UTC | Résultat |
|---|---|---|
| `mtg_fd:rgb_geocolour` | 18/12 09:00 | 200, image/png, 113 597 o, 0,24 s |
| `mtg_fd:rgb_geocolour` | 17/12 15:00 | 200, image/png, 121 416 o, 0,18 s |
| `mtg_fd:ir105_hrfi` | 18/12 09:00 | 200, 29 573 o, 0,38 s ; en-tête `warning: 99 Nearest value used` (l'heure est arrondie à l'image la plus proche) |
| `mtg_fd:ir105_hrfi` | 17/12 15:00 | 200, 27 499 o, 0,70 s |
| `mtg_fd:rgb_fog` | 18/12 09:00 et 17/12 15:00 | 200, 155 334 et 143 803 o, 0,70 et 0,40 s |
| `msg_fes:ir108` | 18/12 09:00 et 17/12 15:00 | 200, 72 855 et 69 518 o, 0,26 et 1,5 s |

Image vue (rgb_geocolour et ir105_hrfi à 09:00) : nuages blancs sur terrain sombre en couleur ; en infrarouge, niveaux de gris. Les deux sont opaques.

### Ce que l'image ne dit pas

- **Observation passée**, jamais une prévision.
- Une image infrarouge ne distingue pas bien brouillard, stratus bas et sol enneigé. Le canal `rgb_fog` aide mais ne donne pas la hauteur. Une image visible ou « Geo Colour » ne montre rien la nuit (le Geo Colour passe alors en infrarouge, supposé d'après son nom, **non vu** de nuit).
- Elle ne donne ni l'altitude de la base ni l'épaisseur des nuages, donc pas si un sommet est dedans ou au-dessus. Un nuage haut mince (cirrus) peut cacher un stratus dessous ou être pris pour lui.
- Une neige au sol ressemble à un nuage sur l'image en couleur ; sur les Alpes en hiver, le risque de confusion est réel. Sur l'image du 18/12 à 09:00 (ciel très couvert), je n'ai pas pu séparer à l'œil nuages et neige : constat d'un seul cas.
- Vue oblique : les pixels sont plus grossiers et décalés au-dessus des reliefs (parallaxe) loin du nadir ; les Alpes sont à environ 45 à 47° de latitude, donc en vue oblique (supposé).
- Une image d'un satellite n'est pas un « ciel dégagé ici et maintenant » : aucune phrase du type « il fait beau en haut ».

## Autres sources examinées

| Source | Nature | Résultat | Preuve |
|---|---|---|---|
| **DWD, service de cartes**, couche `dwd:Satellite_meteosat_1km_euat_rgb_day_hrv_and_night_ir108_3h` | Observation, RGB jour/IR nuit | **EPSG:3857 accepté**, tuile PNG RGBA 200 (111 251 o, 0,57 s), CORS `*`. Mais **un pas de 3 h** seulement (00, 03, ... 21 UTC), dimension `2026-12-17T00:00Z/2026-12-18T09:00Z/PT3H`, soit 8 images par jour. Même fournisseur, même licence et même attribution que les couches DWD déjà branchées (CC BY 4.0) et déjà dans la CSP | Constaté (GetCapabilities et une tuile à 09:00 et à 15:00). Seule vue de l'hôte déjà autorisé : utile comme repli, trop espacé pour une animation fluide |
| **ECMWF open data** | Prévision, IFS et AIFS 0,25 et 0,1° | Données en GRIB2 (`tcc`, couverture nuageuse totale) sous CC BY 4.0, gratuites. **Pas de WMS ni de tuiles** : il faudrait lire le GRIB et fabriquer les images | Lu : <https://ecmwf.int/en/forecasts/datasets/open-data> (résultats de recherche, page non ouverte en entier) |
| **Météo-France AROME/ARPEGE** | Prévision | Service WCS (pas de WMS trouvé) sur `public-api.meteofrance.fr/public/arome/1.0/wcs/...`, clé exigée. Essai **sans clé** : 401. Je n'ai pas essayé avec la clé du serveur. Nom de couche de nébulosité totale : **non trouvé**. **Supposé** : l'abonnement de la clé existante (bulletins BRA) ne couvre pas AROME ; à vérifier sur le portail par la personne | Constaté (401) ; lu en recherche pour le WCS |
| **MétéoSuisse open data** (ICON-CH1, ICON-CH2) | Prévision, 1 km (33 h) et 2,1 km (120 h) | GRIB2 via une API STAC sur `data.geo.admin.ch` ; modalité « Open use, source obligatoire ». **Pas de WMS**. Un fichier de plus de 24 h peut renvoyer 403. Nom de la variable de nébulosité (CLCT ?) : **non vérifié** | Lu en recherche (<https://opendatadocs.meteoswiss.ch/e-forecast-data/e2-e3-numerical-weather-forecasting-model>) |
| **GeoSphere Austria**, `nwp-v1-1h-2500m` | Prévision AROME 2,5 km, `tcc` présent | API en grille (GeoJSON, NetCDF), pas des tuiles. Emprise 5,5-22,1 E, 43,0-51,8 N : couvre les Alpes presque en entier (le Vercors et le Mercantour sont au bord). Licence : « All data that requires no authentication is licensed under the Creative Commons Attribution 4.0 », attribution lue sur la page légale : « Data source: GeoSphere Austria - https://data.hub.geosphere.at ». Limite : 5 requêtes/s et 240/h. **Point bloquant constaté : la dernière émission annoncée par les métadonnées est du 04/11/2026**, soit six semaines de retard au 18/12 ; je n'ai pas cherché pourquoi | Constaté (métadonnées 200) ; lu (licence, limites) en recherche, <https://dataset.api.hub.geosphere.at/v1/docs/user-guide/license.html> |
| **MET Norway** | Prévision | Couverture centrée sur la Scandinavie, non sur les Alpes ; **non essayé** (la redirection 302 de `thredds.met.no` n'a pas été suivie) | Supposé |
| **Open-Meteo, fichiers spatiaux ouverts** | Prévision | Fichiers `.om` sur un seau ouvert, formats propres : **non étudié** | Non vu |
| **Open-Meteo, API par points** (déjà branchée) | Prévision | L'API accepte plusieurs coordonnées dans une seule requête ; essayé avec 3 points, `cloud_cover` par heure : 200, 0,14 s. Aucun fond de carte, il faudrait interroger une grille (par exemple 12 x 9 points) et dessiner soi-même l'image | Constaté (3 points) |
| **EUMETSAT, Metop AVHRR** (`eps:m01_rgb_natural_fog`) | Observation, orbite basse | Présent dans la capacité ; passages espacés, pas d'animation horaire : **non essayé** | Constaté (nom) |

## Piste « prévision »

La plus simple, sans nouvelle source ni licence : **Open-Meteo par grille de points** (`cloud_cover`, `cloud_cover_low`, `cloud_cover_mid`, `cloud_cover_high` existent dans l'API, **supposé d'après la doc**, non essayé ici). Un relais serveur ou un appel navigateur par grille, dessiné en canevas sur la carte. Ce sont des mailles de 2 à 11 km interpolées : l'image paraît plus fine que la donnée. Chaque point compte comme un appel ; offre payante déjà à prendre avant l'ouverture publique (`demandes-en-attente.md` 3.1). Ne pas le coder sans l'accord de la personne.

La prévision de nébulosité en tuiles WMS libres : **rien trouvé** sur les pages lues. Le relevé du 17/12 sur le DWD reste valable.

## Ce qui manque ou n'est pas vérifié

- Règles propres au service EUMETView (volume toléré depuis un site tiers) : aucune page lue.
- Limite de débit par IP ou par session, et effet réel d'une animation de 24 images x une dizaine de tuiles chargées d'avance (le service retarde de 1 s au-delà de 20 requêtes par fenêtre).
- Aspect de nuit du Geo Colour, transparence de `msg_fes:clm` et `msg_fes:cth`, résolution réelle sur les Alpes.
- Nom exact de l'attribution en français, à faire valider.
- Prévision : GeoSphere (retard de six semaines), MétéoSuisse (nom de variable), Météo-France (abonnement) et MET Norway.

## Brancher dans le code existant (sans toucher)

- `src/features/meteo-avalanches/meteo/logique/layers.ts` : ajouter l'identifiant `"clouds"` au type `WeatherLayerId`, une entrée dans `WEATHER_LAYERS` avec `source: "eumetsat"` et `nature: "observation"`, une fonction de tuile voisine de `dwdTileUrl`, et des images **passées** (par exemple 24 images à l'heure, de maintenant moins 23 h à maintenant, à arrondir aux 10 minutes les plus anciennes qui existent) à la place des images futures de `dwdFrames`.
- `src/features/meteo-avalanches/meteo/donnees/weather.ts` ou le composant de carte `src/features/carte/composants/MapExplorer.tsx` : afficher la nouvelle couche et son opacité ; `WeatherTimeBar.tsx` : une barre de temps passée, comme déjà faite pour RainViewer.
- `src/shared/providers/index.ts` : une clé `eumetview` avec `NEXT_PUBLIC_EUMETVIEW_WMS_URL` (valeur `off` pour retirer la section).
- `src/shared/securite/csp.ts` : ajouter `https://view.eumetsat.int` à `img-src` (et `connect-src` si la capacité est lue) seulement quand la clé est active.
- `docs/sources-et-licences.md` : une ligne EUMETSAT avant tout code.
- Texte à écrire : « Observation satellite passée, pas une prévision », nuit, neige au sol, aucune hauteur de nuage.

## Ajouts du 18/12/2026 (phase 2)

- Data Policy EUMETSAT lue en entier sur les articles 4 à 6 et les définitions : les combinaisons RGB et les « visualisations of individual channels (e.g. used in Web Map Services) » de FCI sont « Core », donc CC BY 4.0 « regardless of when and how these are made available » (art. 5.1). La limite d'une heure ne vise que les données numériques de niveau 1.
- https://user.eumetsat.int/data-access/eumetview (lue le 18/12/2026) : les API OGC permettent d'intégrer EUMETView à d'autres applications (WMS cité). Aucune limite de débit lue, aucune garantie de service trouvée.
- Essais en 512x512 : `mtg_fd:rgb_geocolour` jour 0,25 s, nuit 1,1 s, renvoyé en JPEG même quand on demande `image/png` ; `mtg_fd:ir105_hrfi` 4,5 s et 9,3 s. Choix : `rgb_geocolour`, `image/jpeg`, 512 px.
- Constaté à 10:35 UTC : une image demandée trop récente (10:30) répond 500 ou 502, celle de 10:00 répond 200. La plus récente demandée est donc « maintenant moins 30 min, arrondi à la demi-heure inférieure ».
