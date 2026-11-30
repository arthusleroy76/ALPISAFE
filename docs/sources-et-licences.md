# Registre des sources, licences et coûts

Dernier contrôle : **29 novembre 2026** ; recherche de lieux, échelles de cotation et carte des pentes : **30 novembre 2026**. « Vérifié » = lu sur la page ou testé sur le service ce jour-là. Le reste est **à vérifier** avant usage.

## Branchées

| Fournisseur | Donnée, couverture, format | Fraîcheur | Coût, quota | Attribution | Cache, hors ligne, redistribution | Repli |
|---|---|---|---|---|---|---|
| IGN Géoplateforme, WMTS public `PLANIGNV2` | Plan IGN, raster 256 px, France (hors France : tuiles 404 aux grands zooms, testé à Zermatt, Cortina, Triglav) | à vérifier | Gratuit sans clé ; WMTS public « non soumis à limite d'usage » (CGU du 15/10/2024, vérifié) | « © IGN – Plan IGN » | En-tête observé `max-age=1814400`. Licence Ouverte 2.0 présumée : **à confirmer sur la fiche produit** avant hors ligne ou redistribution. CGU : https://cartes.gouv.fr/cgu | Topo Alpes, annoncé à l'écran |
| IGN Géoplateforme, WMTS public `GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN` (« Carte des pentes ») | Pentes de 30° et plus en quatre classes, raster 256 px, zooms 0 à 16, France métropolitaine (détail ci-dessous). Éteinte par défaut | Date de mise à jour **non publiée** | Gratuit sans clé (`Fees : none` dans le `GetCapabilities` ; CGU : géoservices gratuits sauf licence spécifique, WMTS public sans limite d'usage). **Licence Ouverte / Etalab par défaut** (CGU du 15/10/2024) : aucune fiche ni licence propre à la couche | « Pentes : © IGN » sur la carte (courte pour tenir sur téléphone) ; la légende et la page Sources nomment la « Carte des pentes » et disent que sa date de mise à jour n'est pas publiée | En-tête observé `private, max-age=1814400`. Hors ligne et redistribution : **à reconfirmer auprès de l'IGN** avant d'en faire | Message à l'écran et nouvel essai, sans toucher au fond IGN ; `NEXT_PUBLIC_IGN_SLOPES_ENABLED=false` la retire |
| OpenFreeMap (`tiles.openfreemap.org`) | Tuiles vectorielles OpenMapTiles/OpenStreetMap, monde, zoom ≤ 14, polices | Jeu daté du 22/11/2026 observé | Gratuit, sans clé ni limite annoncée, sans garantie (CGU du 24/11/2026, vérifié) | OpenFreeMap, © OpenMapTiles, © contributeurs OpenStreetMap (ODbL) | Hors ligne autorisé par les CGU : ≤ 3 000 tuiles et 50 Mo par téléchargement, 4 requêtes parallèles, User-Agent propre à l'application | Auto-hébergement (images publiées) via `NEXT_PUBLIC_OPENFREEMAP_URL` |
| Mapterhorn (`tiles.mapterhorn.com`) | Modèle de terrain terrarium WebP 512 px ; global 30 m, plus fin en France, Suisse, Italie, Autriche, Slovénie (testé jusqu'au zoom 15 sur 7 massifs) | selon les sources | Gratuit, « pas de limitation de débit actuellement », usage commercial selon les licences des sources (FAQ, vérifié) | « © Mapterhorn » avec lien vers https://mapterhorn.com/attribution (licences des sources) | Cache et hors ligne permis « à leur connaissance » selon les licences des sources ; archives PMTiles disponibles | Carte en 2D, message et nouvel essai ; autre fournisseur via `NEXT_PUBLIC_TERRAIN_TILES` |
| IGN Géoplateforme, géocodage `data.geopf.fr/geocodage/search` (index `poi`) | Lieux nommés de la BD TOPO® ; interrogé sur les départements 04, 05, 06, 26, 38, 73, 74, 83, 84 (filtre `depcode`, dix au plus) | POI actualisés chaque trimestre (aide du 24/11/2026) | Gratuit sans clé ; **50 requêtes/s par adresse IP** (aide et CGU, vérifié) ; blocage 429 au-delà | « © IGN, Géoplateforme » ; Licence Ouverte 2.0 (fiche OpenAPI du service) | Réponses gardées en mémoire le temps de la page seulement | Message et nouvel essai ; autre service via `NEXT_PUBLIC_IGN_SEARCH_URL`, « off » pour couper |
| Photon (`photon.komoot.io`) | Lieux OpenStreetMap, interrogé dans l'emprise 4,8 à 16,8 E et 43,4 à 48,4 N | selon la base publique, à vérifier | Gratuit ; « extensive usage will be throttled », **aucune garantie de disponibilité, conditions susceptibles de changer** (page d'accueil du service, lue le 30/11/2026). Aucun quota chiffré, usage commercial ni interdit ni garanti : **à revoir avant l'ouverture publique** (instance à héberger soi-même, logiciel libre) | « © contributeurs OpenStreetMap (ODbL), recherche Photon par komoot » | Idem | Message et nouvel essai ; `NEXT_PUBLIC_PHOTON_URL` pour une instance à soi, « off » pour couper |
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
| Open-Meteo | Conditions et page des offres relues le 30/11/2026 : API gratuite **réservée au non commercial** (< 10 000 appels/jour, 5 000/h, 600/min, 300 000/mois), données CC BY 4.0. Comptent comme commercial : abonnements, publicité, produits ou promotion commerciaux ; un site privé sans abonnement ni publicité, même avec dons, non. Offres payantes : 1 M, 5 M ou plus de 50 M appels/mois, prix non affiché dans le texte lu ; l'offre gratuite est présentée comme utilisable pour évaluer et prototyper | **Décidé le 30/11/2026** (« Oui, gratuit privé ») : offre gratuite pour le prototype privé, sans publicité ni abonnement ; **offre payante avant toute ouverture publique**. Branchement à faire. Conditions : https://open-meteo.com/en/terms, offres : https://open-meteo.com/en/pricing |
| SLF (Suisse) | Bulletin et mesures sous CC BY 4.0 avec lien www.slf.ch (vérifié) | Candidat sprint 3 |
| Météo-France (bulletins avalanche, API) | à vérifier | Sprint 3 |
| EAWS et services autrichiens, italiens, allemands, slovènes (CAAML) | à vérifier | Sprint 3 |
| Garmin LiveTrack, MapShare, Portal Connect | à vérifier ; MVP : liens externes fournis par l'utilisateur | Sprint 4 |
| Copernicus / Sentinel | à vérifier | Sprint 6 |
| Refuges, parcs, transports, offices de tourisme | aucun accord, aucune donnée | À étudier |

## Hébergement (séparé des données terrain)
Vercel (hébergement) et Supabase (base, comptes, stockage, temps réel) sont envisagés. Offres, quotas, coûts et région des données : à vérifier. Rien n'est branché.
