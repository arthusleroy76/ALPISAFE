# Sources de refuges, cabanes et abris : Alpes occidentales et Pyrénées

Recherche documentaire du 25/12/2026, méthode `.claude/skills/verifier-une-source`. Zone : France (Alpes et Pyrénées), Monaco, Suisse, Liechtenstein, Italie. Aucune source n'a été branchée, personne n'a été contacté, aucun compte n'a été créé. Toutes les adresses citées ont été lues le 25/12/2026, sauf mention « non lue ». Ce qui vient seulement d'un résultat de recherche est signalé comme tel. Ce n'est pas un avis juridique.

**Suite du 25/12/2026** : l'IGN, la Province de Trente, la Vénétie et les hébergements d'hiver de swisstopo sont branchés, en fichiers séparés du catalogue (`docs/sources-et-licences.md`, section « Fiches de refuges des organismes publics »). Les fiches ci-dessous décrivent l'état avant ce branchement.

Les sources déjà traitées (refuges.info, OpenStreetMap, camptocamp) sont dans `docs/sources-et-licences.md`.

## Compatibilité avec un catalogue sous ODbL

| Licence | Constat | Page lue |
|---|---|---|
| CC0 1.0 | Généralement compatible, pour les droits que détient l'éditeur | https://osmfoundation.org/wiki/Licence/Licence_Compatibility |
| IODL 2.0 | Dite compatible | même page ; texte de la licence : https://www.dati.gov.it/content/italian-open-data-license-v20 |
| Licence Ouverte 2.0 | Son texte la déclare compatible avec toute licence libre exigeant au moins la paternité (CC BY et ODC-BY cités) ; ODbL non citée. **À confirmer** | https://raw.githubusercontent.com/etalab/licence-ouverte/master/LO.md |
| CC BY 4.0 | Pour OpenStreetMap, incompatible sans dispense écrite de l'éditeur. Pour notre propre catalogue : **à confirmer** | page de l'OSMF ci-dessus |
| Opendata BY (Suisse) | Usage libre, source obligatoire ; ODbL non évoquée. **À confirmer** | https://www.geocat.ch (fiche citée plus bas) |
| CC BY-SA | **Incompatible** (liste de l'OSMF). refuges.info reste donc une couche séparée, jamais fondue dans un catalogue ODbL | page de l'OSMF |
| CC BY-NC | Incompatible | page de l'OSMF (résultat de recherche) |

## Tableau de synthèse, par intérêt

| Rang | Source | Zone | Licence | Structures | Mode |
|---|---|---|---|---|---|
| 1 | IGN BD TOPO | France | Licence Ouverte 2.0 | 718 « Refuge », 1 854 « Abri de montagne » (comptés) | Reprendre |
| 2 | swisstopo, hébergements d'hiver | Suisse, Liechtenstein, abords | Opendata BY | inconnu | Reprendre (hiver seulement) |
| 3 | Province de Trente, « Rifugi e bivacchi » | Italie (Trentin) | CC0 | inconnu | Reprendre |
| 4 | Vénétie, « Bivacchi e casere » | Italie (Vénétie) | IODL 2.0 | 79 (compté) | Reprendre |
| 5 | Piémont, registre des « rifugi » | Italie (Piémont) | CC BY 4.0 | 339 lignes, 190 avec coordonnées (compté) | Reprendre après vérification de fraîcheur |
| 6 | DATAtourisme | France | Licence Ouverte 2.0 | inconnu | Reprendre |
| 7 | GMBA Mountain Inventory v2 (massifs) | monde | CC BY 4.0 | sans objet | Reprendre, en couche séparée |
| 8 | swissNAMES3D | Suisse, Liechtenstein | Opendata BY | inconnu | Reprendre (noms et positions) |
| 9 | CAI, Unico Rifugi | Italie | aucune licence trouvée | 722 (article du CAI daté du 20/06/2022) | Demander |
| 10 | Frioul-Vénétie Julienne | Italie | IODL 2.0 | 44 (compté), sans coordonnées | Reprendre (complément) |
| 11 | Haut-Adige, liste des refuges | Italie | CC0 | inconnu, sans coordonnées | Reprendre (complément) |
| 12 | Vallée d'Aoste, toponymes | Italie | à confirmer pour la couche | inconnu | Demander |
| 13 | FFCAM | France | aucune licence lue | inconnu | Demander ou relier |
| 14 | CAS | Suisse | tous droits réservés | 151 à 153 (résultat de recherche, pages anciennes) | Relier |
| 15 | Pyrénées Refuges | France, Espagne, Andorre | CC BY-NC 4.0 | inconnu | Relier ou demander |
| 16 | FFRandonnée | France | autorisation préalable | inconnu | Relier |
| 17 | Province de Sondrio | Italie (Lombardie) | non trouvée | inconnu | Demander |
| 18 | PNR du Queyras, cabanes pastorales | France | Licence Ouverte 2.0 | inconnu | Ne pas reprendre comme abri |

## Fiches

### 1. IGN BD TOPO (France)

- Organisme et site : IGN ; https://www.data.gouv.fr/datasets/bd-topo-r
- Données : couche `BDTOPO_V3:zone_d_activite_ou_d_interet`. Champs utiles : `nature`, `nature_detaillee`, `toponyme`, `etat_de_l_objet`, `date_modification`, `date_de_confirmation`, `precision_planimetrique`, `commune`, géométrie (surface). Ni capacité, ni altitude, ni gardiennage daté dans cette couche.
- Nombre (compté sur le service, `resultType=hits`) : 718 « Refuge » (488 « Refuge gardé », 230 « Refuge non gardé »), 1 854 « Abri de montagne » (452 « Cabane », 1 356 sans détail, le reste sous d'autres détails). Alpes (départements 04, 05, 06, 26, 38, 73, 74, 83, 84) : 360 refuges, 456 abris. Pyrénées (09, 11, 31, 64, 65, 66) : 94 refuges, 761 abris. 32 refuges et 566 abris sont sans nom.
- Format et accès : WFS `https://data.geopf.fr/wfs/ows`, GeoJSON, sans clé ; téléchargement par département.
- Fréquence : trimestrielle (fiche data.gouv.fr, mise à jour le 12/11/2026).
- Licence : Licence Ouverte 2.0 (fiche). Couvre la donnée. Attribution : source (IGN) et date de dernière mise à jour.
- ODbL : **à confirmer** (voir tableau).
- Coût et limites : gratuit ; WFS limité à 30 requêtes par seconde et par IP, erreur 429 au-delà (https://cartes.gouv.fr/cgu).
- Contact : non relevé.
- Fiabilité et restrictions : producteur public ; « En service » décrit l'objet cartographié, pas l'ouverture du refuge. La date de confirmation peut être ancienne (61 refuges confirmés avant le 25/12/2021).
- Mode : **reprendre**.

### 2. swisstopo, « Hébergements d'hiver » (`ch.swisstopo.unterkuenfte-winter`)

- Organisme : Office fédéral de topographie, avec le CAS ; Suisse. https://data.geo.admin.ch/api/stac/v1/collections/ch.swisstopo.unterkuenfte-winter
- Données : nom, position, liens vers la fiche du CAS en quatre langues. Hébergements ouverts pendant la saison d'hiver, sur ou près d'itinéraires hivernaux ; ceux des domaines skiables sont en général absents. Emprise annoncée : 5,2 à 11,3° E et 45,3 à 48,2° N, donc Liechtenstein (Pfälzerhütte trouvée) et abords frontaliers.
- Nombre : inconnu.
- Format et accès : GeoPackage à télécharger ; API `https://api3.geo.admin.ch/rest/services/api/MapServer/identify`.
- Fréquence : annuelle ; état au 10/11/2026.
- Licence : « Opendata BY : utilisation libre, obligation d'indiquer la source » (fiche geocat.ch `a49ed1a9-f6be-4c58-8160-147e5ebca70e`, conditions https://www.swisstopo.admin.ch/ogd-conditions, non lue). Le STAC écrit `license: proprietary`, ce qui contredit en apparence la fiche : à signaler à swisstopo si besoin. Les fiches du CAS liées ne sont pas couvertes.
- Attribution : « © swisstopo » (https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices). Usage commercial permis.
- ODbL : **à confirmer**.
- Coût : gratuit, usage raisonnable.
- Contact : info@swisstopo.ch (https://www.swisstopo.admin.ch/en/faq-free-geodata).
- Restrictions : ni swisstopo ni le CAS ne garantissent exactitude, complétude ou actualité. « Hébergement d'hiver » ne veut pas dire ouvert le jour choisi.
- Mode : **reprendre**, étiqueté « hébergement d'hiver ».

### 3. Province autonome de Trente, « Rifugi e bivacchi »

- Organisme : Service tourisme et sport ; Italie. Métadonnées : https://siatservices.provincia.tn.it/geonetwork/srv/api/records/p_TN:8ccc0bfb-ec39-4b5e-8af3-625c2c3b47cd/formatters/xml
- Données : position ponctuelle des refuges alpins, refuges d'excursion et bivouacs. Liste des champs : non lue (fichier non ouvert).
- Nombre : inconnu.
- Format : shapefile zippé, 90 Ko, `https://siatservices.provincia.tn.it/idt/vector/p_TN_8ccc0bfb-ec39-4b5e-8af3-625c2c3b47cd.zip` (en-têtes seuls lus, fichier daté du 20/03/2021).
- Fréquence : « non planifiée » ; révision du 01/01/2021.
- Licence : CC0 1.0 (métadonnées). Attribution non exigée ; l'afficher quand même.
- ODbL : compatible.
- Coût : gratuit.
- Contact : ufficio.alpterme@provincia.tn.it
- Fiabilité : producteur public, donnée de 2021 : afficher la date.
- Mode : **reprendre**.

### 4. Région de Vénétie, « Bivacchi e casere di montagna »

- Métadonnées : https://idt2.regione.veneto.it/geoportal/rest/document?id=r_veneto:c1013183_bivcas
- Données : bivouacs et « casere » ; champs observés : `name`, `tipo`, `g_montuoso`, `comune`, `quota`, `provincia`, `stato`, `alta_via`, géométrie. Pas les refuges gardés.
- Nombre : 79 (compté par WFS).
- Format : WFS `https://idt2-geoserver.regione.veneto.it/geoserver/wfs`, couche `rv:c1013183_bivcas`, GeoJSON ou shapefile.
- Fréquence : « non planifiée » ; dates de 2018 et 2019.
- Licence : IODL 2.0. Attribution : source et nom du concédant (Regione del Veneto), lien vers la licence.
- ODbL : compatible selon l'OSMF.
- Coût : gratuit, sans clé ; limite non publiée.
- Contact : idt@regione.veneto.it, sviluppomontano@regione.veneto.it
- Mode : **reprendre**.

### 5. Région Piémont, registre des structures « rifugio »

- Fiche : https://www.dati.gov.it/node/view-dataset/dataset?id=27bfa6b0-7b8e-44a6-a849-671f8b602b89
- Données : 64 colonnes, dont type, qualification, nom, commune, province, latitude, longitude, altitude, contacts, lits, accès, tarifs.
- Nombre : 339 lignes, dont 148 refuges alpins, 90 refuges d'excursion, 52 bivouacs fixes, 49 refuges non gérés ; 190 avec coordonnées. Le service a ignoré la demande d'extrait et a renvoyé tout le fichier (324 Ko), gardé hors du dépôt.
- Format : CSV, `https://api.smartdatanet.it/api/Rifugio_3770/download/3770/all`.
- Fréquence : annoncée bihebdomadaire, mais la fiche dit modifiée le 27/03/2019 : contradiction.
- Licence : CC BY 4.0. Attribution : Regione Piemonte, lien vers la licence.
- ODbL : **à confirmer** (dispense CC BY).
- Coût : gratuit.
- Contact : riuso@dati.piemonte.it
- Restrictions : contacts et tarifs datés, à ne pas reprendre sans date ; la Vallée d'Aoste n'y est pas.
- Mode : **reprendre** nom, position, altitude, type, après comparaison avec OpenStreetMap.

### 6. DATAtourisme

- Organisme : ADN Tourisme ; France. https://www.data.gouv.fr/datasets/datatourisme-la-plateforme-nationale-des-donnees-touristiques
- Données : points d'intérêt fournis par les offices et agences de tourisme. Colonnes du CSV (début du fichier lu) : nom, catégories, latitude, longitude, adresse, commune, créateur, date de mise à jour, contacts, classements, description. Ni altitude ni capacité. La catégorie exacte « refuge » n'a pas été vérifiée.
- Nombre de refuges : inconnu.
- Format : CSV par région ou par thème sur data.gouv.fr, **sans clé** ; API avec clé (déjà demandée le 14/12/2026).
- Fréquence : quotidienne (fichiers du 24/12/2026).
- Licence : Licence Ouverte 2.0 (fiche data.gouv.fr). Attribution : producteur et date de mise à jour. Conditions de la plateforme : page non lue (essais en 404).
- ODbL : **à confirmer**.
- Coût : gratuit.
- Contact : ADN Tourisme, 01 44 11 10 30 (https://www.datatourisme.fr/contact/).
- Fiabilité : qualité variable selon le territoire.
- Mode : **reprendre**, en complément (site, téléphone).

### 7. GMBA Mountain Inventory v2 (contours et noms de massifs)

- Organisme : Global Mountain Biodiversity Assessment (Université de Berne) et EarthEnv. DOI `10.48601/earthenv-t9k2-1407`.
- Données : polygones hiérarchiques de massifs avec noms. Champs de noms (français, italien, allemand) : **non vérifiés**.
- Format : shapefile, version 2.0 de 2022, 322 Mo annoncés.
- Licence : CC BY 4.0, confirmée par l'enregistrement DataCite (https://api.datacite.org/dois/10.48601/earthenv-t9k2-1407) et le dépôt https://github.com/GMBA-biodiversity/Inventory. Couvre le jeu de données. Usage commercial permis.
- Attribution : Snethlage, M.A. et al. (2022), GMBA Mountain Inventory v2, GMBA-EarthEnv, avec le DOI (citation vue en résultat de recherche).
- ODbL : **à confirmer** ; la garder en couche séparée servant à nommer le massif.
- Coût : gratuit.
- Contact : formulaire https://www.gmba.unibe.ch/about/contact/ (non ouvert).
- Non lues : https://www.earthenv.org/mountains (403), article de Scientific Data (503), page GMBA de l'inventaire (404).
- Restrictions : découpage scientifique, différent des massifs des bulletins d'avalanche.
- Mode : **reprendre**, pour nommer les massifs hors de France.

### 8. swisstopo, swissNAMES3D

- https://www.swisstopo.admin.ch/de/landschaftsmodell-swissnames3d
- Données : noms géographiques, dont bâtiments nommés (`objektart` « Gebaeude » : Cabane du Mont Fort CAS, Pfälzerhütte LAV, Gafadurahütte LAV trouvées). Pas de type « refuge » vu dans l'API : il faudrait filtrer par nom ou par un attribut d'usage (« Schutzhütte », vu en résultat de recherche seulement, fiche PDF illisible ici).
- Nombre : inconnu. Formats : geodatabase, shapefile, GeoPackage, CSV ; API `find`. Fréquence : une édition par an.
- Licence, attribution, coût, contact : comme la fiche 2. ODbL : **à confirmer**.
- swissTLM3D (bâtiments) : mêmes conditions ; fiche opendata.swiss non lue (403).
- Mode : **reprendre** pour confirmer nom et position, pas pour dresser la liste des refuges.

### 9. CAI, « Unico Rifugi » et INFOMONT

- Club alpin italien. https://rifugi.cai.it/ et documentation https://rifugi.cai.it/api/documentation
- Données : API REST des structures (`/api/v1/shelters`, export GeoJSON par fiche, date de mise à jour), **clé obligatoire**. Aucune licence dans la description de l'API.
- Nombre : 722 structures (310 refuges gardés, 65 non gardés, 247 bivouacs, 88 cabanes sociales, 10 points d'appui, 1 abri de secours), article du 20/06/2022 : https://www.loscarpone.cai.it/dettaglio/il-database-rifugi-bivacchi-cai/
- INFOMONT (https://www.cai.it/sentieri-e-rifugi/infomont/) : cadastre des sentiers sous **ODbL**, tiré d'OpenStreetMap ; la page n'affirme pas qu'il contient les refuges ; ni export ni API annoncés.
- Attribution INFOMONT : contributeurs OpenStreetMap, ODbL, Club Alpino Italiano avec lien vers https://infomont.cai.it.
- Contact : Info@cai.it, cai@pec.cai.it
- Mode : **demander** (clé et licence d'Unico Rifugi). C'est la source italienne la plus complète.

### 10. Frioul-Vénétie Julienne, « Rifugi Alpini Escursionistici »

- https://www.dati.friuliveneziagiulia.it/resource/qnwt-cjvq.json
- Champs : province, commune, nom, e-mail, site. **Pas de coordonnées.** 44 lignes (Udine 34, Pordenone 9, Gorizia 1). Mise à jour du 19/09/2024. API Socrata, CSV.
- Licence : IODL 2.0 sur le portail ; data.europa.eu l'étiquette CC BY 4.0. À faire confirmer. Gratuit.
- Contact : non relevé.
- Mode : **reprendre** en complément d'une source qui donne la position.

### 11. Haut-Adige, « Rifugi dell'Alto Adige »

- https://data.civis.bz.it/it/dataset/rifugi-dell-alto-adige
- Champs (début du CSV lu) : nom italien et allemand, altitude, commune, propriétaire, téléphone, e-mail, site. **Pas de coordonnées** dans l'extrait. CSV, ODS, XLS. Modifié le 03/10/2018.
- Licence : CC0. ODbL : compatible. Gratuit. Le `robots.txt` interdit `/api/` et demande 10 s entre deux pages.
- Contact : tourismus@provincia.bz.it, opendata@siag.it
- Mode : **reprendre** en complément, avec la date.

### 12. Vallée d'Aoste

- https://geoportale.regione.vda.it/informazioni/open-data/
- Données : couche « Toponimi : località, toponomastica fisica, rifugi e bivacchi » (révision du 13/07/2022, data.europa.eu). Champs et nombre : inconnus.
- Format : GeoJSON et shapefile annoncés ; le téléchargement demanderait une authentification italienne (résultat de recherche).
- Licence : la région publie sous CC0, CC BY 4.0 ou CC BY-NC 4.0 selon le produit ; celle de cette couche n'a pas été lue (fiche data.europa.eu en 403).
- Contact : u-cartografia@regione.vda.it
- Mode : **demander**.

### 13. FFCAM

- https://www.ffcam.fr : non lu. Le `robots.txt` n'a pas répondu ce jour ; un relevé antérieur du projet note `Disallow: /`.
- Données, champs, licence, nombre officiel, contact : inconnus. Aucun jeu trouvé sur data.gouv.fr.
- Mode : **demander** (lettre à envoyer par la personne), sinon **relier** vers la fiche du refuge.

### 14. CAS

- Déjà noté le 22/12/2026. Mentions lues : https://www.sac-cas.ch/fr/meta/impressum/impressum/ (copie avec mention de la source ; usage commercial ou diffusion soumis à autorisation écrite).
- Nombre de cabanes : 151 à 153 selon des pages anciennes vues en recherche.
- Contact : CAS, Monbijoustrasse 61, 3000 Berne 14.
- Mode : **relier** (les liens de la couche swisstopo pointent déjà vers les fiches).

### 15. Pyrénées Refuges

- https://www.pyrenees-refuges.com/en/api/ et https://github.com/Pyrenees-refuges/pyrenees-refuges-api
- Données : lieux de 7 catégories (cabanes, refuges gardés, ruines…), API publique en lecture, GeoJSON, CSV, GPX, KML. Nombre : inconnu. Fréquence : contributions.
- Licence : CC BY-NC 4.0 pour les données dont le site détient les droits ; photos et contenus de tiers exclus. La page de licence renvoie 403 et n'a pas été lue.
- Gratuit. Contact : tickets du dépôt GitHub. ODbL : incompatible.
- Mode : **relier**, ou **demander** un accord (le NC bloque toute offre payante).

### 16. FFRandonnée

- https://www.ffrandonnee.fr/mentions-legales : toute reprise, bases de données comprises, demande une autorisation préalable ; liens profonds permis.
- Aucun jeu de refuges trouvé. Contact : info@ffrandonnee.fr
- Mode : **relier**.

### 17. Province de Sondrio

- Fiche `p_so:e6df5547-1b06-40e3-8154-9b5aaa1b0e8e` (data.europa.eu) : refuges et bivouacs de la province, zip de 12 Ko de 2017 (`https://www.provinciasondrio.it/_static/cartografia/metadati/RIFUGI_2017.zip`, en-têtes seuls lus).
- Licence : non trouvée. Nombre et champs : inconnus. Contact : non relevé.
- Mode : **demander**.

### 18. Parc naturel régional du Queyras, cabanes pastorales

- https://www.data.gouv.fr/datasets/parc-queyras-cabanes-pastorales : CSV, GeoJSON, WFS, Licence Ouverte 2.0, mise à jour du 06/02/2024.
- Ce sont des cabanes d'alpage, utilisées par les bergers. **Ne pas les présenter comme des abris.**

## Cherché sans résultat

- **Parcs nationaux français** : aucun jeu de refuges ouvert trouvé. Les Écrins publient randonnées et patrimoine en Licence Ouverte 2.0, pas de liste de refuges. Recherche partielle pour la Vanoise, les Pyrénées et le Mercantour.
- **data.gouv.fr** : « refuges », « cabane », « bivouac », « FFCAM » ne donnent aucun jeu de refuges de montagne. **transport.data.gouv.fr** : rien d'utile à ce sujet.
- **Lombardie** : aucune liste géolocalisée officielle trouvée. « IT rifugi montagna » sur dati.lombardia.it (CC BY 4.0, 2021) n'est qu'un renvoi vers un fichier tiers. Piège : en italien, « case rifugio » désigne des foyers d'accueil protégés, pas des refuges de montagne. **Ne jamais importer un jeu qui porte ce nom.** Recherche dans le géoportail régional non faite (moteur seulement).
- **Ligurie** : aucun jeu de refuges trouvé ; la carte régionale des sentiers est à examiner (non lue).
- **Monaco** : aucune source trouvée.
- **Liechtenstein** : pas de jeu national de refuges trouvé ; couvert par les couches swisstopo ci-dessus. Portail `geodaten.llv.li` non lu.
- **Autres pages non lues** : opendata.swiss (403), inspire-geoportal.ec.europa.eu (adresse introuvable).

## Les trois premières à brancher

1. **IGN BD TOPO** : couvre toutes les Alpes françaises et les Pyrénées, comptée sur le service, mise à jour chaque trimestre, licence ouverte, WFS sans clé, et elle distingue refuge gardé, non gardé et cabane.
2. **swisstopo, hébergements d'hiver** : source fédérale annuelle, ouverte, qui couvre la Suisse et le Liechtenstein et renvoie à la bonne fiche du CAS. Limite : l'hiver seulement ; l'été reste à couvrir par OpenStreetMap.
3. **Trentin, « Rifugi e bivacchi »** : CC0, donc sans doute sur l'ODbL, petit fichier avec positions. À vérifier à l'ouverture : champs et nombre. La Vénétie (IODL 2.0) peut entrer dans le même lot.

Avant de brancher : faire confirmer la compatibilité Licence Ouverte et Opendata BY avec l'ODbL (ou garder chaque source en couche séparée, ce qui évite la question), dédoublonner avec OpenStreetMap et refuges.info, afficher source et date, ne jamais déduire qu'un refuge est ouvert. Pour l'Italie entière, la demande au CAI apporterait le plus.
