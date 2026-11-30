# Registre des sources, licences et coûts

Dernier contrôle : **29 novembre 2026**. « Vérifié » = lu sur la page ou testé sur le service ce jour-là. Le reste est **à vérifier** avant usage.

## Branchées

| Fournisseur | Donnée, couverture, format | Fraîcheur | Coût, quota | Attribution | Cache, hors ligne, redistribution | Repli |
|---|---|---|---|---|---|---|
| IGN Géoplateforme, WMTS public `PLANIGNV2` | Plan IGN, raster 256 px, France (hors France : tuiles 404 aux grands zooms, testé à Zermatt, Cortina, Triglav) | à vérifier | Gratuit sans clé ; WMTS public « non soumis à limite d'usage » (CGU du 15/10/2024, vérifié) | « © IGN – Plan IGN » | En-tête observé `max-age=1814400`. Licence Ouverte 2.0 présumée : **à confirmer sur la fiche produit** avant hors ligne ou redistribution. CGU : https://cartes.gouv.fr/cgu | Topo Alpes, annoncé à l'écran |
| OpenFreeMap (`tiles.openfreemap.org`) | Tuiles vectorielles OpenMapTiles/OpenStreetMap, monde, zoom ≤ 14, polices | Jeu daté du 22/11/2026 observé | Gratuit, sans clé ni limite annoncée, sans garantie (CGU du 24/11/2026, vérifié) | OpenFreeMap, © OpenMapTiles, © contributeurs OpenStreetMap (ODbL) | Hors ligne autorisé par les CGU : ≤ 3 000 tuiles et 50 Mo par téléchargement, 4 requêtes parallèles, User-Agent propre à l'application | Auto-hébergement (images publiées) via `NEXT_PUBLIC_OPENFREEMAP_URL` |
| Mapterhorn (`tiles.mapterhorn.com`) | Modèle de terrain terrarium WebP 512 px ; global 30 m, plus fin en France, Suisse, Italie, Autriche, Slovénie (testé jusqu'au zoom 15 sur 7 massifs) | selon les sources | Gratuit, « pas de limitation de débit actuellement », usage commercial selon les licences des sources (FAQ, vérifié) | « © Mapterhorn » avec lien vers https://mapterhorn.com/attribution (licences des sources) | Cache et hors ligne permis « à leur connaissance » selon les licences des sources ; archives PMTiles disponibles | Carte en 2D, message et nouvel essai ; autre fournisseur via `NEXT_PUBLIC_TERRAIN_TILES` |
| Fontsource (polices OFL-1.1) | Archivo, IBM Plex Mono, Barlow, Atkinson Hyperlegible Next, Bricolage Grotesque, hébergées avec le site | n/a | Gratuit | Licence OFL | Redistribution permise | Polices système |

Fichiers dérivés versionnés (lecture partagée dans `scripts/lib/terrarium.mjs`) :
- `scripts/make-visuals.mjs` : `src/design/hero-contours.json` (illustration) et `public/demo/boucle-fictive.gpx` (**fictif**, altitudes du modèle Mapterhorn).
- `scripts/make-relief.mjs` : `src/design/relief-ecrins.json`, relief 3D de l'accueil (secteur de la Barre des Écrins, 6,19 à 6,53 E et 44,83 à 45,05 N, grille 256 × 234 d'environ 105 m, tuiles Mapterhorn au zoom 11, 29/11/2026). Illustration : hauteurs accentuées (× 1,35), annoncées sur la page.
- `scripts/make-trace.mjs` : `src/design/trace-ecrins.json`, fil rouge de l'accueil, calculé au moindre coût sur ce relief (`src/domain/home/trail.ts`). **Illustratif, annoncé sur la page** : ni itinéraire ni voie vérifiée, le modèle ignore crevasses, séracs et chutes de pierres.

## Non branchées

| Source | Constat au 29/11/2026 | Statut |
|---|---|---|
| IGN SCAN 25 | Couche absente du WMTS public (testé) ; accès privé avec clé, licence propre à l'IGN, payante pour certains usages | À vérifier auprès de l'IGN avant tout branchement |
| Open-Meteo | API gratuite **réservée au non commercial**, < 10 000 appels/jour, 5 000/h, 600/min, CC BY 4.0 (vérifié) | AlpiSafe avec marketplace = commercial : prévoir l'offre payante (tarif à vérifier) |
| SLF (Suisse) | Bulletin et mesures sous CC BY 4.0 avec lien www.slf.ch (vérifié) | Candidat sprint 3 |
| Météo-France (bulletins avalanche, API) | à vérifier | Sprint 3 |
| EAWS et services autrichiens, italiens, allemands, slovènes (CAAML) | à vérifier | Sprint 3 |
| Garmin LiveTrack, MapShare, Portal Connect | à vérifier ; MVP : liens externes fournis par l'utilisateur | Sprint 4 |
| Copernicus / Sentinel | à vérifier | Sprint 6 |
| Refuges, parcs, transports, offices de tourisme | aucun accord, aucune donnée | À étudier |

## Hébergement (séparé des données terrain)
Vercel (hébergement) et Supabase (base, comptes, stockage, temps réel) sont envisagés. Offres, quotas, coûts et région des données : à vérifier. Rien n'est branché.
