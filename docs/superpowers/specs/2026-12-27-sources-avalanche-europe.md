# Sources d'avalanche et de neige en Europe (vérification du 27/12/2026)

Recherche seule : aucun code, aucun compte, aucune lettre. Toutes les pages et adresses ont été lues ou essayées le 27/12/2026 (GET sans clé). Les codes HTTP et les tailles sont ceux de ce jour. Ce document ne remplace pas `docs/sources-et-licences.md` : le lot qui branchera une source y recopiera sa ligne.

## Résultat principal

1. Le dossier agrégé `static.avalanche.report/eaws_bulletins/` couvre presque toute l'Europe, mais sa licence **exclut** les bulletins des autres services. Il ne doit pas être repris.
2. Plusieurs services publient leur propre CAAML v6 avec une licence CC BY 4.0 lue : AINEVA (Piémont, Vallée d'Aoste, Lombardie, Vénétie, Frioul, Marches) et le Val d'Aran (Lauegi), en français.
3. LAWIS est arrêté. Ses profils de neige et ses avalanches passent par l'API d'avalanche.report.
4. Aucune API des niveaux de danger de l'EAWS trouvée : `api.avalanches.org` ne se résout pas (DNS).

## 1. Agrégat EAWS d'avalanche.report

**Données.** `https://static.avalanche.report/eaws_bulletins/` : index HTML, un dossier par date (`2026-12-27/`, et déjà `2026-12-28/`), plus `logs/`. Pas de dossier `latest`. Par région : `AAAA-MM-JJ-<REGION>.json` (CAAML v6), `.<langue>.json`, `.ratings.json`, `.problems.json`, `.raw.json|xml|html|png`, et un `AAAA-MM-JJ.ratings.json` global. Le nom `…_de_CAAMLv6.json` n'existe pas (404).

Régions présentes le 27/12 (nombre de bulletins) : AD (3), AT-02 (6), AT-03 (2), AT-04 (2), AT-05 (3), AT-06 (3), AT-07 (4), AT-08 (3), CH (135, 5 Mo), CZ (3), DE-BY (2), ES-AR (4), ES-CT (7), FI (6), FR (35), GB (5), IT-21 (3), IT-23 (2), IT-25 (4), IT-25-SO-LI (1), IT-32-BZ (3), IT-32-TN (2), IT-34 (2), IT-36 (2), IT-57 (1), IT-MeteoMont (78), NO (24), PL (3), PL-12 (1), RO (4), SE (5), SI (1), SK (2), UA (6). Ni Val d'Aran seul (ES-CT-L) ni Islande ce jour-là. Le français n'existe que pour certaines régions (AT-02, AT-07, IT, ES-AR, CH).

**Essai.** `…/2026-12-27/2026-12-27-AT-05.json` : 200, 23 715 octets, `application/json`, `Access-Control-Allow-Origin: *`, `Last-Modified` 27/12 10:37 UTC, pas de `Cache-Control`.

```json
{
  "bulletins": [
    {
      "avalancheActivity": {
        "highlights": "A critical avalanche situation due to large amounts of fresh snow and strong winds."
      },
      "avalancheProblems": [
        { "problemType": "persistent_weak_layers", "aspects": ["W","NW","E","NE","N"],
          "avalancheSize": 3, "dangerRatingValue": "considerable",
          "elevation": { "lowerBound": "2000" } }
```

**Licence.** Page « Open Data » (`https://avalanche.report/more/open-data`, texte servi par `https://avalanche.report/content/more/open-data/en.html`), rubrique « Not Covered by This License » : « Avalanche bulletins of other EAWS members that are displayed in aggregated form ». La CC BY 4.0 de la page ne vaut que pour le Tyrol, Bolzano, Trente et la Carinthie. L'outil qui produit l'agrégat (pyAvaCore, GPL-3.0) ne donne aucun droit sur les données.

**Reprise permise.** Non, pour tout ce qui n'est pas l'Euregio et la Carinthie. Attribution, coût, cache : sans objet. Fraîcheur : écrit en continu dans la journée. Données personnelles : aucune envoyée par une lecture côté serveur. Fiabilité : aucune garantie, format non documenté.

**Mode : Demander** (à avalanche.report et aux services producteurs) ; en attendant, ne rien reprendre. Passer par les flux de chaque producteur ci-dessous.

### API EAWS et contours

- Aucune API officielle trouvée sur avalanches.org ; `https://api.avalanches.org/` : hôte introuvable.
- Contours des micro-régions : `https://gitlab.com/eaws/eaws-regions`, **CC0 1.0** (fichier `LICENSE` lu). Le fichier `public/outline_properties/index.json` du même dépôt donne, région par région, les adresses officielles des bulletins : bonne liste pour « Relier ». **Mode : Reprendre** (déjà fait pour les contours Euregio).

## 2. Flux natifs des services (CAAML v6)

Essais du 27/12. `{lang}` = `en`, `fr`, etc.

| Régions | Adresse « latest » | Essai | Français | Licence trouvée |
|---|---|---|---|---|
| AINEVA : IT-21, IT-23, IT-25, IT-34, IT-36, IT-57 | `https://bollettini.aineva.it/albina_files/latest/IT-21_fr_CAAMLv6.json` | 200 (1,3 à 11 ko), émis le 26/12 à 16 h UTC | oui | **CC BY 4.0** |
| Val d'Aran : ES-CT-L | `https://static.lauegi.report/albina_files/latest/ES-CT-L_fr_CAAMLv6.json` | 200 (4 888 o), **émis le 22/12, expiré** | oui | **CC BY 4.0** (page générique) |
| AT-03, 04, 05, 06, 08 | `https://static.at-05.lawinen-warnung.eu/bulletins/latest/AT-05_en_CAAMLv6.json` (un hôte par région) | 200 (6 à 15 ko), 26/12 16 h UTC | non (404) | aucune propre à ces régions |
| DE-BY (Bavière) | `https://static.de-by.lawinen-warnung.eu/bulletins/latest/DE-BY_en_CAAMLv6.json` | 200 (9 081 o) | non | aucune claire |
| SI (Slovénie) | `https://static.si.lawinen-warnung.eu/bulletins/latest/SI_en_CAAMLv6.json` | 200 (4 835 o) | non | conditions ARSO (voir 2.4) |
| ES-AR (Aragon) | `https://static-aludes.aragon.es/bulletins/latest/ES-AR_fr_CAAMLv6.json` | 200 (13 464 o), 26/12 16 h UTC | oui | contradictoire (voir 2.5) |

Tous répondent sans clé avec `Access-Control-Allow-Origin: *` et `Last-Modified`, sans `Cache-Control`.

### 2.1 AINEVA

- **Données** : bulletin complet (danger, problèmes, altitudes, orientations, manteau, tendance), Alpes italiennes hors Trentin et Haut-Adige (servis par avalanche.report), plus les Marches.
- **Accès** : documenté sur la page « Open Data ». Fichiers datés : `albina_files/{date}/{date}_IT-21_{lang}_CAAMLv6.json`.
- **Licence** : `https://bollettini.aineva.it/content/more/open-data/en.html` (page `…/more/open-data`) : « All available data, such as avalanche bulletins and meteorological and snow zones, are licensed under Creative Commons Attribution 4.0 International » ; « Ownership of the data remains with the administrations that produced it ».
- **Reprise** : copie, modification et usage commercial permis (CC BY 4.0) ; signaler les changements, ne pas présenter nos ajouts comme officiels.
- **Attribution** : nom de l'administration productrice (ARPA Piemonte, Regione Autonoma Valle d'Aosta, ARPA Lombardia, ARPA Veneto, Protezione Civile FVG, Protezione Civile Marche), lien vers `https://bollettini.aineva.it` et vers la licence. Aucun texte imposé trouvé.
- **Coût et quotas** : gratuit ; aucune limite ni règle d'usage lue sur la page. Appliquer les règles de l'Euregio (User-Agent propre, cache 10 min).
- **Cache** : non interdit. **Fraîcheur** : `publicationTime` et `validTime` dans chaque bulletin. **Données personnelles** : aucune, si relais serveur et zone trouvée sur l'appareil. **Fiabilité** : aucune garantie annoncée.
- **Mode : Reprendre**, la licence est écrite sur la page du service lui-même. Dépend de la personne : rien. Une lettre de politesse reste possible.
- À noter : ces bulletins portaient `travelAdvisory` ; l'affichage ne doit pas en faire une consigne d'AlpiSafe.

### 2.2 Val d'Aran (Lauegi)

- **Licence** : `https://lauegi.report/content/more/open-data/en.html` : « All data provided, such as the avalanche report, weather station data, etc., are licensed under CC BY 4.0 ». La page est le modèle du logiciel ALBINA (elle liste des fichiers Euregio), mais elle est publiée par le service sur son domaine.
- **Attribution** : service Lauegi (Conselh Generau d'Aran), lien `https://lauegi.report`.
- **Fraîcheur** : le 27/12, le fichier datait du 22/12 : afficher « expiré », ne rien combler.
- Grille pour le reste : gratuit, sans clé, aucun quota lu, aucune donnée personnelle, aucune garantie.
- **Mode : Reprendre**. Dépend de la personne : rien.

### 2.3 Autriche (hors Tyrol et Carinthie) et Bavière

- **Données** : bulletins CAAML v6 en allemand et anglais (italien aussi en Styrie).
- **Licence** : contradictoire ou absente. `https://lawinen-warnung.eu/content/more/open-data/en.html` dit « All data provided … are licensed under CC BY 4.0 », mais c'est un modèle qui ne liste que les fichiers Euregio. La page « Open Data » servie par chaque hôte régional (`at-08…`, `de-by…`) est celle d'avalanche.report, qui ne couvre que Tyrol, Bolzano, Trente et Carinthie. La page « Imprint » de ces hôtes est aussi celle du Tyrol (« All these rights are reserved to the province of Tyrol »).
- **Bavière** : `https://lawinenwarndienst.bayern.de/impressum/` : textes et images « peuvent relever du droit d'auteur » ; exception allemande des œuvres officielles (§ 5 UrhG) avec interdiction de modifier et obligation de citer la source. Qualifier le bulletin d'œuvre officielle demande un juriste.
- **Salzbourg, Styrie, Haute-Autriche, Basse-Autriche, Vorarlberg** : aucune page de licence du bulletin trouvée (essais sur les sites des services : 404 ou page sans mention ; data.gv.at : aucun jeu « bulletin »). Des sites tiers annoncent CC BY 4.0 : non retenu, source secondaire.
- **Mode : Relier** vers le bulletin du service, puis **Demander** (une lettre commune possible). Dépend de la personne : envoyer la lettre.

### 2.4 Slovénie (ARSO)

- **Page de l'ARSO** : `https://meteo.arso.gov.si/met/en/weather/bulletin/mountain/avalanche/bulletin/` (200), qui intègre `si.lawinen-warnung.eu`.
- **Conditions** : `https://meteo.arso.gov.si/uploads/meteo/help/en/copyright.html` : « Information published on websites meteo.arso.gov.si and www.meteo.si is public and available for reuse », source obligatoire « Source: ARSO ». `…/help/en/notice.html` donne une autre formule : « Slovene Public Information », EARS - meteo.si.
- **Limite** : ces conditions nomment `meteo.arso.gov.si`, pas l'hôte `si.lawinen-warnung.eu` qui sert le CAAML.
- **Grille** : gratuit, sans clé, aucun quota lu, pas de français, aucune garantie.
- **Mode : Reprendre, à faire confirmer par l'éditeur** (l'hôte du fichier n'est pas nommé) ; Relier en attendant.

### 2.5 Aragon (Pyrénées espagnoles)

- **Données** : CAAML v6 en français, ES-AR-01 à 20.
- **Licence** : deux textes contradictoires. `https://aludes.aragon.es/open-data/` : « Todos los datos … están disponibles gratuitamente », avec la seule licence GPLv3 du logiciel (et des adresses XML CAAML v5 périmées). `https://aludes.aragon.es/aviso-legal/` : reproduction, distribution et transformation « con fines comerciales o no » interdites sans autorisation écrite ; consultation et téléchargement permis à l'utilisateur.
- **Mode : Relier**, puis **Demander** à `bpa@aragon.es` (adresse de l'aviso legal). Dépend de la personne : la lettre.

### 2.6 Catalogne (ICGC, hors Val d'Aran)

- **Accès** : `https://bpa.icgc.cat/api/apiext/butlletiglobal?values=2026-12-27;1` : 200, JSON propre à l'ICGC (pas du CAAML), 7 zones, textes en catalan ; `;3` donne des problèmes en anglais. `;es` renvoie une erreur de paramètres. API non documentée, lue dans le code de la carte.

```json
[{"id_zona":"1","nom_zona":"Aran - Franja Nord Pallaresa","grau_perill_primari":"2",
  "databutlleti":"2026-12-26","datavalidesabutlleti":"2026-12-28",
  "perill_text":"MODERAT (2).\n","text_estat_mantell":"A la base del mantell …
```

- **Licence** : `https://www.icgc.cat/en/Help/Legal-notice` : réutilisation libre du contenu et des données selon l'article 8 de la loi 37/2007 (citer la source, ne pas altérer, dire la date de mise à jour), sauf mention contraire. La page nomme le contenu de l'ICGC, pas cette API.
- **Mode : Relier** (`https://bpa.icgc.cat`) ; reprise **à faire confirmer par l'éditeur**, API non documentée.

### 2.7 Andorre

- `https://www.meteo.ad/xml/neige.xml` : 200, 542 octets, seulement des niveaux pour trois zones (nord, centre, sud), date du 27/12, ni validité ni texte.
- Conditions `https://www.meteo.ad/en/legal` : aucune licence ni clause de réutilisation repérée.
- **Mode : Relier** (`https://www.meteo.ad/fr/etatneige`). Les niveaux ne sont pas repris.

### 2.8 Italie par les Carabiniers (METEOMONT)

Présent dans l'agrégat (78 bulletins, Apennins compris). Conditions non lues. **Mode : Relier** (`https://meteomont.carabinieri.it/home`), à relire avant tout branchement.

## 3. LAWIS et l'API d'avalanche.report

**LAWIS.** `https://lawis.at` annonce la fin officielle du service : les profils et avalanches sont désormais sur les sites des services. Les anciennes adresses `https://lawis.at/lawis_api/public/profile` et `/incident` répondent 500 (corps vide) ; `/lawis_api/v2_2/profile` répond 404. **Mode : écarter.**

**Remplaçant**, annoncé sur la page de LAWIS :

- `GET https://avalanche.report/api/incidents?region=AT-07&seasonYear=2026` : 200, 113 996 octets, 69 événements publiés du 3 au 23/12/2026, sans `Cache-Control`.

```json
{"id":"e01a2e43-…","publishedAt":"2026-12-23T12:16:41Z",
 "publicData":{"reportStatus":"Incomplete","dateTime":"2026-12-22T14:24:00.000Z",
  "location":"Östlicher Maroikopf","latitude":47.1065,"longitude":10.173,
  "avalancheRegion":"AT-07-10","dangerRating":"moderate", …
```

- `GET https://avalanche.report/profiles-app/api/profiles/export?format=zip&regions=AT-07&dateFrom=2026-12-20&dateTo=2026-12-27` : 200, ZIP de 71 ko, profils CAAML v6 « SnowProfile » en XML. `/api/profiles` : 401.

**Licence** (même page « Open Data ») : « Avalanche Events » sous CC BY 4.0, sauf les imports LAWIS d'avant le 1er/10/2026 ; photos et profils de neige seulement s'ils portent le copyright d'un des services (« © LWD Tirol »). Couverture de la licence : Tyrol, Bolzano, Trente, Carinthie.

**Attribution** : service de la région, lien, licence. **Coût** : gratuit, « Fair Use Policy » (usage normal, gros téléchargements hors heures de pointe, User-Agent propre). **Cache** : permis, vérifier la fraîcheur. **Données personnelles** : les fichiers contiennent des noms d'observateurs (profils) et des lieux d'accidents ; ne pas reprendre les noms, ne pas afficher d'implication de personnes sans règle de l'expert. **Fiabilité** : API récente.

**Mode : Reprendre** les avalanches observées ; profils : relier, car le droit dépend du copyright de chaque profil. Une avalanche non signalée ne dit rien d'une pente : l'écrire à l'écran.

## 4. Stations de neige du Tyrol

- **Accès** : `https://wiski.tirol.gv.at/lawine/produkte/ogd.geojson` (aussi `https://lawine.tirol.gv.at/data/produkte/ogd.geojson`, redirigé en 301). 200, 183 958 octets, `application/geo+json`, `Access-Control-Allow-Origin: *`, `Last-Modified` 27/12 10:46 UTC, pas de `Cache-Control`.
- **Données** : 223 stations ; `HS` pour 121, cumuls de hauteur `HSD24/48/72` pour 121, neige fraîche calculée `N6` à `N72`, air (`LT`), humidité, vent et rafales (`WG`, `WG_BOE`, `WR`), date de mesure par station (au plus récente 11 h 30).

```json
{"type":"Feature","geometry":{"coordinates":[11.1109,46.9772,3160.0],"type":"Point"},
 "properties":{"LT":-8.0,"RH":97.4,"WG":14.113,"WG_BOE":59.472,"WR":86.841,
  "date":"2026-12-27T11:30:00+01:00","name":"Schaufeljoch","operator":"LWD Tirol"}}
```

- **Licence** : fiche data.gv.at « Wetterstationsdaten Tirol » (identifiant `bb43170b-30fb-48aa-893f-51c60d27056f`), distribution sous **CC BY 4.0**.
- **Limite** : la page « Open Data » d'avalanche.report exclut les stations d'autres exploitants et GeoSphere Austria. Ne garder que `operator` « LWD Tirol » (140) tant que « HD Tirol » (78) et les autres ne sont pas confirmés pour la copie `static.avalanche.report`. La fiche data.gv.at porte sur le fichier du Land en entier.
- **Attribution** : « Land Tirol, Lawinenwarndienst », lien et licence, plus l'exploitant de la station. Coût : gratuit, aucun quota lu. Aucune donnée personnelle.
- Copie voisine : `https://static.avalanche.report/weather_stations/stations.geojson` (200, 215 873 octets, 261 stations).
- **Mode : Reprendre**, même affichage que les stations SLF et MétéoSuisse déjà branchées.

## 5. SLF, au-delà du bulletin et des stations

Page `https://www.slf.ch/en/services-and-products/slf-data-service/`, CC BY 4.0, gratuit, référence visible au SLF avec lien www.slf.ch.

| Produit | Accès | Constat |
|---|---|---|
| Accidents d'avalanche depuis 1970/71, mortels depuis 1936/37 | envidat.ch, `https://doi.org/10.16904/envidat.411` et `.412`, CSV, `license_id` cc-by, mis à jour le 11/11/2026 | **Reprendre** possible (statistique et carte d'historique, pas l'état du jour) ; lire le détail des colonnes avant d'afficher des personnes |
| Valeurs de modèle du manteau aux stations IMIS | `measurement-api.slf.ch` | ouvertes, déjà écartées (modèle) |
| Régions d'alerte | `https://aws.slf.ch/api/warningregion/` (200) | **Reprendre** au besoin |
| Avalanches observées, cartes de neige, profils de neige | **non listés** sur la page | **Relier** vers slf.ch / whiterisk.ch ; aucune reprise sans accord |

## 6. Neige vue du satellite

### 6.1 NASA GIBS

- **Couches** (lues dans `…/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml`, 6,5 Mo) : `VIIRS_NOAA20_NDSI_Snow_Cover` (dernière date 27/12), `VIIRS_NOAA21_NDSI_Snow_Cover`, `VIIRS_SNPP_NDSI_Snow_Cover` (dernière date 03/11 : à éviter), `MODIS_Terra_NDSI_Snow_Cover` (dernière date 02/12 ; 404 le 26/12 : à éviter). `MODIS_Terra_Snow_Cover_Daily` et `VIIRS_SNPP_Snow_Cover` n'existent pas.
- **Tuile essayée** : `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_NDSI_Snow_Cover/default/2026-12-26/GoogleMapsCompatible_Level8/6/22/33.png` : 200, 18 650 octets, `image/png`, `Access-Control-Allow-Origin: *`, `Cache-Control: max-age=0, no-store`, en-tête `layer-time-actual`. Le 27/12 à la même heure : 934 octets (vide).
- **Résolution** : niveau 8 au maximum (environ 600 m au sol à 46° de latitude ; capteur à 375 m). Une image par jour ; les nuages cachent la neige. Indice de neige, pas une hauteur.
- **Licence** : la doc `https://nasa-gibs.github.io/gibs-api-docs/` dit « NASA promotes full and open sharing of data » et demande la mention : « We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS). » La page de politique de `earthdata.nasa.gov` a répondu 403 : non lue.
- **Coût** : gratuit, sans clé, aucun quota lu. Données personnelles : le navigateur demanderait les tuiles de la zone regardée (adresse IP et zone visibles par la NASA) ; à dire dans la page de confidentialité et à ajouter à la CSP.
- **Mode : Reprendre** (tuiles affichées, jamais copiées), couche étiquetée « neige vue du satellite, jour J, nuages possibles ».

### 6.2 Copernicus HR-WSI (Sentinel-2, 20 m)

- **Licence** : `https://land.copernicus.eu/en/data-policy` : accès complet, libre et gratuit ; dire la source, signaler les modifications, aucune caution de l'Union européenne.
- **Accès** : les anciens WMS `https://cryo.land.copernicus.eu/wms/FSC` et `/GFSC` répondent **403**. La nouvelle archive est sur le Copernicus Data Space (`https://dataspace.copernicus.eu/news/2026-12-9-product-update-water-snow-and-ice-portfolio`, 2016 à 2025). La collection STAC `clms_wsi_fractional-snow-cover_europe_utm_20m_daily_v2` existe mais sa recherche a renvoyé 0 élément, même sans filtre : accès au quotidien non confirmé. Le téléchargement passe en principe par un compte (conditions et quotas non lus).
- **Mode : Relier** (navigateur Copernicus) ; à réessayer. Dépend de la personne : un compte Copernicus Data Space si on poursuit. Produire des tuiles demanderait un traitement et un hébergement.

## 7. Déjà branché : rappel

La page « Open Data » confirme le 27/12 la CC BY 4.0 des bulletins Tyrol, Bolzano, Trente et Carinthie et la règle « reproduit sans modification, ajouts distincts ». La CC BY-ND 4.0 vaut pour les pictogrammes de problèmes d'avalanche.report (partage sans modification) ; les icônes de l'EAWS restent exclues.

## 8. Ordre proposé

1. AINEVA (six régions, français, même format que l'Euregio : le code `caaml.ts` devrait servir presque tel quel).
2. Val d'Aran.
3. Stations du Tyrol.
4. Couche satellite VIIRS.
5. Avalanches observées (avalanche.report).
6. Lettres : services autrichiens et bavarois, Aragon, ICGC.

## Récapitulatif (classé par utilité)

| Source | Licence lue (date) | Coût / quota | Mode retenu | Ce qui dépend de la personne |
|---|---|---|---|---|
| AINEVA, bulletins CAAML v6 (Alpes italiennes) | CC BY 4.0 (27/12) | gratuit, sans quota lu | Reprendre | rien |
| Lauegi, Val d'Aran | CC BY 4.0, page générique (27/12) | gratuit, sans quota lu | Reprendre | rien |
| Stations du Tyrol (`ogd.geojson`) | CC BY 4.0, data.gv.at (27/12) | gratuit, sans quota lu | Reprendre | rien |
| NASA GIBS, neige VIIRS | ouverture annoncée, mention demandée ; politique NASA non lue (403) | gratuit, sans clé | Reprendre | rien |
| avalanche.report, avalanches observées | CC BY 4.0 (27/12) | gratuit, Fair Use | Reprendre (profils : relier) | rien |
| AT-03 à 06, AT-08 | aucune propre, textes contradictoires (27/12) | gratuit | Relier, Demander | lettre |
| Bavière | droit d'auteur, exception des œuvres officielles à confirmer (27/12) | gratuit | Relier, Demander | lettre |
| Aragon | contradictoire (27/12) | gratuit | Relier, Demander | lettre |
| Slovénie (ARSO) | réutilisation avec source, hôte du CAAML non nommé (27/12) | gratuit | Reprendre à faire confirmer, Relier en attendant | courriel de confirmation |
| Catalogne (ICGC) | réutilisation selon loi 37/2007 (27/12), API non documentée | gratuit | Relier, à faire confirmer | courriel |
| SLF, accidents (envidat) | CC BY (27/12) | gratuit | Reprendre (historique) | rien |
| SLF, avalanches observées, cartes, profils | non proposés en données ouvertes | sans objet | Relier | rien |
| Agrégat EAWS d'avalanche.report | autres services exclus (27/12) | gratuit | Demander, rien reprendre | lettre |
| Copernicus HR-WSI | libre et gratuit (27/12) | compte probable, quotas non lus | Relier | compte si on poursuit |
| Andorre, METEOMONT | aucune licence trouvée / non lue | gratuit | Relier | rien |
| LAWIS | service arrêté | sans objet | écarté | rien |
| EAWS, contours | CC0 1.0 (27/12) | gratuit | Reprendre | rien |
