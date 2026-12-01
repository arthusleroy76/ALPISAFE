# Registre des sources, licences et coûts

Dernier contrôle : **29 novembre 2026** ; recherche de lieux, échelles de cotation, carte des pentes et météo : **30 novembre 2026**. « Vérifié » = lu sur la page ou testé sur le service ce jour-là. Le reste est **à vérifier** avant usage.

## Branchées

| Fournisseur | Donnée, couverture, format | Fraîcheur | Coût, quota | Attribution | Cache, hors ligne, redistribution | Repli |
|---|---|---|---|---|---|---|
| IGN Géoplateforme, WMTS public `PLANIGNV2` | Plan IGN, raster 256 px, France (hors France : tuiles 404 aux grands zooms, testé à Zermatt, Cortina, Triglav) | à vérifier | Gratuit sans clé ; WMTS public « non soumis à limite d'usage » (CGU du 15/10/2024, vérifié) | « © IGN – Plan IGN » | En-tête observé `max-age=1814400`. Licence Ouverte 2.0 présumée : **à confirmer sur la fiche produit** avant hors ligne ou redistribution. CGU : https://cartes.gouv.fr/cgu | Topo Alpes, annoncé à l'écran |
| IGN Géoplateforme, WMTS public `GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN` (« Carte des pentes ») | Pentes de 30° et plus en quatre classes, raster 256 px, zooms 0 à 16, France métropolitaine (détail ci-dessous). Éteinte par défaut | Date de mise à jour **non publiée** | Gratuit sans clé (`Fees : none` dans le `GetCapabilities` ; CGU : géoservices gratuits sauf licence spécifique, WMTS public sans limite d'usage). **Licence Ouverte / Etalab par défaut** (CGU du 15/10/2024) : aucune fiche ni licence propre à la couche | « Pentes : © IGN » sur la carte (courte pour tenir sur téléphone) ; la légende et la page Sources nomment la « Carte des pentes » et disent que sa date de mise à jour n'est pas publiée | En-tête observé `private, max-age=1814400`. Hors ligne et redistribution : **à reconfirmer auprès de l'IGN** avant d'en faire | Message à l'écran et nouvel essai, sans toucher au fond IGN ; `NEXT_PUBLIC_IGN_SLOPES_ENABLED=false` la retire |
| OpenFreeMap (`tiles.openfreemap.org`) | Tuiles vectorielles OpenMapTiles/OpenStreetMap, monde, zoom ≤ 14, polices | Jeu daté du 22/11/2026 observé | Gratuit, sans clé ni limite annoncée, sans garantie (CGU du 24/11/2026, vérifié) | OpenFreeMap, © OpenMapTiles, © contributeurs OpenStreetMap (ODbL) | Hors ligne autorisé par les CGU : ≤ 3 000 tuiles et 50 Mo par téléchargement, 4 requêtes parallèles, User-Agent propre à l'application | Auto-hébergement (images publiées) via `NEXT_PUBLIC_OPENFREEMAP_URL` |
| Mapterhorn (`tiles.mapterhorn.com`) | Modèle de terrain terrarium WebP 512 px ; global 30 m, plus fin en France, Suisse, Italie, Autriche, Slovénie (testé jusqu'au zoom 15 sur 7 massifs) | selon les sources | Gratuit, « pas de limitation de débit actuellement », usage commercial selon les licences des sources (FAQ, vérifié) | « © Mapterhorn » avec lien vers https://mapterhorn.com/attribution (licences des sources) | Cache et hors ligne permis « à leur connaissance » selon les licences des sources ; archives PMTiles disponibles | Carte en 2D, message et nouvel essai ; autre fournisseur via `NEXT_PUBLIC_TERRAIN_TILES` |
| IGN Géoplateforme, géocodage `data.geopf.fr/geocodage/search` (index `poi`) | Lieux nommés de la BD TOPO® ; interrogé sur les départements 04, 05, 06, 26, 38, 73, 74, 83, 84 (filtre `depcode`, dix au plus) | POI actualisés chaque trimestre (aide du 24/11/2026) | Gratuit sans clé ; **50 requêtes/s par adresse IP** (aide et CGU, vérifié) ; blocage 429 au-delà | « © IGN, Géoplateforme » ; Licence Ouverte 2.0 (fiche OpenAPI du service) | Réponses gardées en mémoire le temps de la page seulement | Message et nouvel essai ; autre service via `NEXT_PUBLIC_IGN_SEARCH_URL`, « off » pour couper |
| Photon (`photon.komoot.io`) | Lieux OpenStreetMap, interrogé dans l'emprise 4,8 à 16,8 E et 43,4 à 48,4 N | selon la base publique, à vérifier | Gratuit ; « extensive usage will be throttled », **aucune garantie de disponibilité, conditions susceptibles de changer** (page d'accueil du service, lue le 30/11/2026). Aucun quota chiffré, usage commercial ni interdit ni garanti : **à revoir avant l'ouverture publique** (instance à héberger soi-même, logiciel libre) | « © contributeurs OpenStreetMap (ODbL), recherche Photon par komoot » | Idem | Message et nouvel essai ; `NEXT_PUBLIC_PHOTON_URL` pour une instance à soi, « off » pour couper |
| Open-Meteo (`api.open-meteo.com`) | Prévision heure par heure d'un point, 7 jours, modèles ICON du Deutscher Wetterdienst (détail ci-dessous). À la demande seulement | Heure du dernier calcul lue par modèle et affichée | Offre gratuite **réservée au non commercial** : < 10 000 appels/jour, 5 000/h, 600/min, 300 000/mois (ce dernier annoncé non appliqué pour l'instant), sans garantie de disponibilité. **Offre payante avant toute ouverture publique** (décision du 30/11/2026) | « Weather data by Open-Meteo.com » avec lien, à côté des données, lien vers CC BY 4.0, modifications signalées (valeurs arrondies) | Rien n'est gardé après la page ; CC BY 4.0 permet la redistribution avec attribution | Message à l'écran, rien d'affiché à la place ; `NEXT_PUBLIC_OPEN_METEO_URL` (`off` coupe l'onglet) |
| refuges.info (`www.refuges.info/api`) | Refuges gardés, gîtes d’étape, cabanes et abris naturels, GeoJSON, à la demande (détail ci-dessous) | Date de dernière modification de chaque fiche | Gratuit sans clé ; aucun quota publié ; service bénévole, « personnel et non commercial », sans garantie | « © Les contributeurs de Refuges.info », CC BY-SA 2.0, lien vers la fiche | Rien n’est gardé après la page. Copie et diffusion permises avec attribution et partage à l’identique | Message et lien vers le site ; `NEXT_PUBLIC_REFUGES_URL` (`off` retire la section) |
| Windy Webcams API (`api.windy.com/webcams/api/v3`) | Webcams actives à 15 km d’un point de l’arc alpin, 20 au plus : aperçu, titre, commune, date (détail ci-dessous). Seulement avec une clé | Date de la dernière image, affichée | Offre gratuite avec clé ; version sans publicité à 9 990 €/an (page des tarifs) ; aucun quota chiffré | « Webcams provided by windy.com — add a webcam » avec les deux liens ; chaque image renvoie à sa page Windy | Redistribution interdite ; images ni recopiées ni gardées ; adresses expirant en quelques minutes | Message ; sans `WINDY_WEBCAMS_API_KEY`, la section n’existe pas |
| Fontsource (polices OFL-1.1) | Archivo, IBM Plex Mono, Barlow, Atkinson Hyperlegible Next, Bricolage Grotesque, hébergées avec le site | n/a | Gratuit | Licence OFL | Redistribution permise | Polices système |

Fichiers dérivés versionnés (lecture partagée dans `scripts/lib/terrarium.mjs`) :
- `scripts/make-visuals.mjs` : `src/design/hero-contours.json` (illustration) et `public/demo/boucle-fictive.gpx` (**fictif**, altitudes du modèle Mapterhorn).
- `scripts/make-relief.mjs` : `src/design/relief-ecrins.json`, relief 3D de l'accueil (secteur de la Barre des Écrins, 6,19 à 6,53 E et 44,83 à 45,05 N, grille 256 × 234 d'environ 105 m, tuiles Mapterhorn au zoom 11, 29/11/2026). Illustration : hauteurs accentuées (× 1,35), annoncées sur la page.
- `scripts/make-trace.mjs` : `src/design/trace-ecrins.json`, fil rouge de l'accueil, calculé au moindre coût sur ce relief (`src/domain/home/trail.ts`). **Illustratif, annoncé sur la page** : ni itinéraire ni voie vérifiée, le modèle ignore crevasses, séracs et chutes de pierres.

### Ce que les tuiles OpenFreeMap contiennent pour les couches (relevé du 30/11/2026)
Jeu daté du 22/11/2026, lu en mémoire sur sept secteurs (Chamonix, aiguille du Midi, Lautaret, Ailefroide, Zermatt, Cortina, Triglav), zooms 12 à 14. La présence dépend des contributions à OpenStreetMap : **une absence ne prouve rien**.

| Couche affichée | Dans les tuiles | À partir du zoom | Limites |
|---|---|---|---|
| Points d'eau | `poi`, classe `drinking_water` | 14 | Ni potabilité, ni débit, ni gel vérifiés ; sources naturelles absentes des classes relevées |
| Abris | `poi`, classe `shelter` | 14 | Abribus non distingués ; état inconnu |
| Crêtes et arêtes | `mountain_peak`, lignes `ridge` et `arete` | 13 | Incomplètes ; les barres rocheuses (`cliff`) existent aussi mais ne sont pas affichées |
| Gares, arrêts | `poi`, `railway` (`station`, `halt`), `bus` (`bus_stop`, `bus_station`) | 12 (gares), 14 (bus) | Ni horaires ni service |
| Stations de remontées | `poi`, `aerialway` `station` | 14 | Ouverture inconnue ; aucun domaine skiable en surface relevé |

### Carte des pentes de l'IGN : ce qui a été lu et observé (30/11/2026)
- **Description publiée** (`GetCapabilities`) : zones de pente supérieure à 30°, 35°, 40° et 45°, d'après le MNT LiDAR HD 5 m lissé à 2 m.
- **Légende publiée** (`LegendURL`, https://data.geopf.fr/annexes/ressources/legendes/GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN-legend.png) : 30-35° jaune, 35-40° orange, 40-45° rouge, 45° mauve. Les tuiles reprennent ces teintes, sauf le rouge : `#f80000` dans les tuiles, `#e3035b` sur l'image de légende. La légende d'AlpiSafe prend les couleurs des tuiles et écrit les degrés.
- **Licence** : aucune fiche de cette couche au catalogue de cartes.gouv.fr (recherches « Carte des pentes » et « pente », et service CSW) ; la configuration publique du visualiseur la classe « Producteur : Autres », sans métadonnées. Les CGU (https://cartes.gouv.fr/cgu) disent qu'à défaut de licence renseignée, la Licence Ouverte / Open Licence – Etalab s'applique au jeu de données diffusé par une API. L'usage repose sur cette clause : **à faire confirmer par l'IGN avant l'ouverture publique.**
- **Couverture** : tuiles colorées sur les massifs français relevés (Écrins, Queyras, Ubaye, Mercantour, Verdon, Dévoluy, Belledonne, Chartreuse, Vercors, Vanoise, Maurienne, Tarentaise, Beaufortain, Aravis, Chablais, Mont-Blanc, Ventoux, Bauges, Baronnies). Ce relevé par échantillons ne prouve pas qu'il n'y a aucun trou. Hors couverture : image transparente (200) aux zooms moyens, 404 aux grands zooms (Zermatt, Cogne).
- **Au-delà de la frontière** : des morceaux colorés près de Martigny (Suisse) et dans le massif de l'Argentera (Italie), à maillage visiblement plus grossier. Annoncé dans la légende.
- **Zoom** : les images moyennées font pâlir les petites pentes raides en vue large (dans le Vercors, 30,5 % de pixels francs au zoom de tuile 15, 25,3 % au zoom 12, 16,7 % au zoom 9). Affichage à partir du zoom de carte 10,5 (tuiles de zoom 12 et plus).

### Open-Meteo : ce qui a été lu et observé (30/11/2026, fin de soirée)
Lu : https://open-meteo.com/en/terms, https://open-meteo.com/en/pricing, https://open-meteo.com/en/licence, https://open-meteo.com/en/docs/dwd-api, https://open-meteo.com/en/docs/model-updates.
- **Non commercial** : sites sans abonnement ni publicité, dons compris. Commercial : abonnements, publicité, produits ou promotion commerciaux.
- **Comptage** : une demande compte pour plus d'un appel au-delà de 10 variables ou de 2 semaines pour un lieu. AlpiSafe en demande 9 sur 7 jours. L'heure des calculs (`/data/<modèle>/static/meta.json`) ne compte pas dans le quota. Limites appliquées par adresse IP : chaque appel part du navigateur de la personne.
- **Vie privée** : les journaux du service gratuit peuvent contenir les coordonnées et l'adresse IP, effacés après 90 jours. Éditeur : OpenMeteo GmbH, Suisse. Lieu des serveurs de l'offre gratuite non précisé.
- **Garanties** : aucune (« as is »), droit suisse.
- **Modèles** (assemblage `dwd_icon_seamless`) : ICON-D2 RUC (2,1 km, 27 h, toutes les heures, Europe centrale), ICON-D2 (2,1 km, 48 h, 3 h), ICON-EU (6,5 km, 5 j, 3 h), ICON mondial (13 km, 7,5 j, 6 h ; l'introduction de la même page dit 11 km, le tableau 13 km est repris). ICON-EU et mondial : pas de 3 h interpolé en heures au-delà de 78 h.
- **Altitude** : le service adapte les valeurs avec un modèle de terrain à 90 m. Observé à la Barre des Écrins : 3 947 m retenus pour un sommet à environ 4 100 m.
- **Grilles natives** : le 30/11/2026, les anciennes grilles sont remplacées ; les demandes `dwd_icon_seamless` répondent avec les nouvelles. **Les fiches `meta.json` des anciens noms (`dwd_icon_d2`, `dwd_icon_eu`, `dwd_icon`) ne sont plus à jour** (observé figées à 12 h et 15 h UTC à 22 h 46 UTC) : AlpiSafe lit `dwd_icon_d2_ruc_native`, `dwd_icon_d2_native`, `dwd_icon_eu_native`, `dwd_icon_global_native`.
- **Non repris** : visibilité (annoncée disponible jusqu'en novembre 2026 seulement), limite pluie/neige (absente d'ICON mondial), vent en altitude, probabilité de précipitations.

## Échelles de cotation (lues le 30/11/2026 dans le document de l'éditeur)
Code : `src/domain/outing/scales.ts`. AlpiSafe résume avec ses mots, reprend les noms de degrés et renvoie au document ; aucun document n'est redistribué. **Aucune licence de réutilisation n'est écrite dans ces documents : à confirmer auprès des éditeurs avant l'ouverture publique.**

| Échelle | Document, date imprimée | Adresse | Points vérifiés |
|---|---|---|---|
| CAS randonnée T1 à T6 | « Échelle CAS pour la cotation des randonnées : définitions », 8 août 2023 | https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Alpinmerkbl%C3%A4tter/20230808_CAS_echelle_cotation_randonnee_final.pdf | – et + ; conditions favorables, sans neige |
| CAS haute montagne F à EX (ABO) | « Échelle CAS pour la montagne et la haute montagne », modifiée le 5/09/2012 | https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Schwierigkeitsskala/Cotations-CAS-haute-montagne.pdf | – et + à partir de PD ; critère principal le plus haut |
| CAS courses à ski F à EX | « Échelle CAS pour courses à ski », modifiée le 5/09/2012 | https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Schwierigkeitsskala/echelle-pour-courses-a-ski.pdf | pentes dès 30° à 55° ; partie à ski seulement ; bonnes conditions |
| CAS via ferrata K1 à K6 (Hüsler) | « Cotation des via ferrata », juin 2015 | https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Tourenplanung/Schwierigkeitsskala/Cotation-des-via-ferrata.pdf | noms K1 à K6 ; autres échelles régionales |
| FFME falaise, bloc, artificielle, global | « Norme de classement des voies et des sites naturels d'escalade », CA du 2/12/2023, § 5 | https://www.ffme.fr/wp-content/uploads/2024/05/231202-Norme-de-classement.pdf | falaise 3 à 9 (a, b, c, +) ; bloc 1b à 8c ; A0 à A5 ; F à ABO |
| FFRandonnée effort, technicité, risque | « Guide pratique de cotation des randonnées pédestres », non daté (fichier « 2020 ») ; page publiée le 3/02/2025 | https://www.ffrandonnee.fr/Media/Default/Documents/randonner/Guide-cotation-ffrandonnee-2020.pdf | trois critères de 1 à 5 ; effort par indice IBP (non calculé ici) ; l'écriture « E4 T2 R3 » est la nôtre |

Page d'index du CAS : https://www.sac-cas.ch/fr/formation-et-securite/planification-de-la-course/echelles-de-difficulte/. Non repris : échelle UIAA (le tableau de comparaison proposé par le CAS n'est pas daté et présente des doublons), échelles de ski Toponeige et Labande, échelle autrichienne des via ferrata, raquettes : non vérifiées ou hors activités, la saisie libre reste possible.

## Non branchées

| Source | Constat au 29/11/2026 | Statut |
|---|---|---|
| Nominatim public (OpenStreetMap) | Politique lue le 30/11/2026 : pas d'autocomplétion, 1 requête/s au total pour l'application, identification obligatoire, retrait possible à tout moment (https://operations.osmfoundation.org/policies/nominatim/) | Écarté au profit de Photon |
| swisstopo `SearchServer` | Suisse seulement ; usage raisonnable annoncé à 20 requêtes/min en moyenne (FAQ, lu dans un résultat de recherche, **à vérifier** sur la page) | Non branché |
| IGN SCAN 25 | Couche absente du WMTS public (testé) ; accès privé avec clé, licence propre à l'IGN, payante pour certains usages | À vérifier auprès de l'IGN avant tout branchement |
| SLF (Suisse), mesures de stations | CC BY 4.0 avec lien www.slf.ch ; le bulletin est branché (voir plus bas) | Mesures non branchées |
| Météo-France (bulletins avalanche, API) | à vérifier | Sprint 3 |
| EAWS et services autrichiens, italiens, allemands, slovènes (CAAML) | à vérifier | Sprint 3 |
| Garmin LiveTrack, MapShare, Portal Connect | à vérifier ; MVP : liens externes fournis par l'utilisateur | Sprint 4 |
| Copernicus / Sentinel | à vérifier | Sprint 6 |
| camptocamp (`api.camptocamp.org`), points de passage dont les refuges | Contenu collaboratif sous CC BY-SA, coordonnées aussi sous ODbL (page « Licence des contenus », article 106728, lue le 1er/12/2026) ; conditions d’usage de l’API non lues | Non branché |
| DATAtourisme | Licence Ouverte et conditions « diffuseur » v2.0, gratuit, France ; attribution du producteur et date de mise à jour ; clé d’API à demander par formulaire (page « Utiliser les données », lue le 1er/12/2026) | Non branché, clé à demander par la personne |
| Parcs, transports, offices de tourisme | aucun accord, aucune donnée | À étudier |

## Bulletin d’avalanche du SLF (branché le 1er/12/2026)
- Source : `https://aws.slf.ch/api/bulletin/caaml/v5/fr/geojson` (zones et contenu), sans clé, gratuit.
- Conditions lues le 1er/12/2026 sur [la page du service de données](https://www.slf.ch/en/services-and-products/slf-data-service/) : licence CC BY 4.0 ; référence visible à la source avec lien www.slf.ch ; ne pas surcharger l’infrastructure ; les interfaces ne sont pas faites pour servir directement chaque utilisateur d’un système tiers ; avertissement de sécurité à tenir exact et à jour ; aucune responsabilité ni service d’astreinte. La spécification de l’API affiche aussi « CC BY 4.0 » (version 5).
- Usage : relais serveur `/api/avalanche/ch`, une demande au plus par dix minutes et par instance (une minute après un échec) ; aucune coordonnée envoyée. Affichés : zone, validité, degré et subdivision, problèmes, altitudes, orientations, commentaire sans balisage. Non repris : carte, tendance, manteau neigeux, météo. Expiré ou absent : rien n’est comblé.
- À faire avant ouverture publique : lire les conditions générales et les horaires de publication (non lus), proposer le lien de retour demandé par le SLF (`pro.slf.ch/reply/public/#/`), cache partagé.
- Autriche et Italie (avalanche.report) : bulletins publiés en CAAML, **aucune licence trouvée** dans les pages lisibles : non branchés. France, Allemagne, Slovénie : à vérifier.

## Refuges.info (branché le 1er/12/2026)
- Lu le 1er/12/2026 : [licence](https://www.refuges.info/wiki/licence) (CC BY-SA 2.0 pour les fiches ; citer « © Les contributeurs de Refuges.info » ; auteurs à citer pour les commentaires et photos, **non repris** ; contenu modifié sous la même licence), [documentation de l’API](https://www.refuges.info/api/doc/) (lecture seule, sans clé ; prudence demandée sur les grandes exportations), mentions légales (site édité à titre non professionnel), `robots.txt`.
- Observé : réponses ouvertes au navigateur (`access-control-allow-origin: *`, `cache-control: max-age=60`). Type 7 cabane non gardée, 9 gîte d’étape, 10 refuge gardé, 29 abri naturel. État le plus souvent vide ; valeurs écrites vues : « Détruite », « Fermée », « Inutilisable », « Ouverture sur contact préalable ». « 0 place » fréquent, sens non garanti.
- Couverture : fournie en Vanoise (81 points demandés) et au Mont-Blanc ; très mince sur trois petits rectangles essayés dans les Grisons (3), les Dolomites (1) et les Alpes juliennes (8). Une absence ne prouve rien.
- Envois : un rectangle (jamais la trace), puis le numéro des fiches ouvertes. Une demande par zone et par fiche pendant la page, 200 points au plus.
- Avant ouverture publique : prévenir l’équipe (forum du site), envisager un relais avec cache pour ménager le serveur.

## Webcams de Windy (code du 1er/12/2026, **jamais essayé avec une vraie clé**)
- Lu le 1er/12/2026 : [résumé des conditions](https://api.windy.com/webcams/terms), [conditions complètes](https://account.windy.com/agreements/windy-webcams-api-terms-of-use) (en vigueur depuis le 2/06/2020, mises à jour le 1/09/2023), [tarifs](https://api.windy.com/webcams/pricing), [documentation](https://api.windy.com/webcams/docs).
- Règles : mention de la source et lien ; images en taille d’origine ou réduite, jamais étirées, aux seules adresses de l’API ; publicité de Windy à ne pas bloquer ; pas de balayage massif ni d’usage automatisé intensif ; pas de recherche des personnes filmées ; pas de redistribution ni d’accès donné à des tiers ; offre gratuite interdite dans une partie réservée aux clients payants ; Windy peut couper la clé sans préavis. Jetons d’images : 10 minutes selon la documentation, 15 selon la page des tarifs.
- Usage : relais `/api/webcams` (clé côté serveur, point arrondi à 1 km, 5 minutes de cache, 30 demandes par minute vers Windy). **Le format des réponses vient de la documentation : à vérifier avec la clé.**
- Avant ouverture publique : faire confirmer que ce relais n’est pas un « accès donné à des tiers », et relire la politique de confidentialité de Windy (non lue).
- Écartés le même jour : OpenStreetMap (`contact:webcam`, liens seuls ; serveur Overpass saturé, nombre dans les Alpes non mesuré), foto-webcam.eu (droits par webcam, non lus).

## Listes de matériel (liens seulement, checklist du 1er/12/2026)
Code : `src/domain/outing/checklist.ts`. **Rien n’est recopié** : AlpiSafe n’affiche que l’éditeur, le titre, la date et le lien, ouverts à la demande de la personne.
- CAS, [mentions du site](https://www.sac-cas.ch/fr/meta/impressum/impressum/) lues le 1er/12/2026 : copie admise avec la mention de www.sac-cas.ch, reproduction ou usage « à des fins commerciales ou de diffusion » interdits sans autorisation écrite.
- FFRandonnée, [mentions légales](https://www.ffrandonnee.fr/mentions-legales) lues le 1er/12/2026 : toute reproduction, même partielle, exige une autorisation préalable ; liens autorisés, même profonds, retrait possible à sa demande.
- Liés : [CAS, « Équipement de base, courses à ski », mars 2021](https://www.sac-cas.ch/fileadmin/Ausbildung_und_Sicherheit/Sicher_unterwegs/Sicher_unterwegs_Skitour/2021_Ausr%C3%BCstungsliste_Skitouren_FR.pdf) et [FFRandonnée, « Préparer son sac à dos », juin 2024](https://www.ffrandonnee.fr/randonner/conseils/preparer-son-sac-a-dos).
- Non trouvé (recherche partielle) : liste pour l’alpinisme, l’escalade, la via ferrata ; les fiches CAS de 2018 répondent 404.
- Reprendre leurs lignes : seulement après leur accord écrit, demandé par la personne.

## Hébergement (séparé des données terrain)
Vercel (hébergement) et Supabase (base, comptes, stockage, temps réel) sont envisagés. Offres, quotas, coûts et région des données : à vérifier. Rien n'est branché.
