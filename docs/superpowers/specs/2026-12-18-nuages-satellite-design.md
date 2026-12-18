# Nuages sur la carte : images satellite Meteosat (18/12/2026)

Demande : « Nuages sur la carte ». Recherche dans `docs/recherche-nuages.md` : aucune prévision de nébulosité en tuiles libres, une seule source d'observation utilisable, EUMETView (Meteosat MTG).

## Ce qui est fait

- Couche « Nuages (satellite) » dans le groupe « Météo animée » d'Explorer. Éteinte par défaut, une couche à la fois comme les autres. Rien ne part chez EUMETSAT avant ce choix.
- Source : `https://view.eumetsat.int/geoserver/wms`, couche `mtg_fd:rgb_geocolour`, EPSG:3857, tuiles de 512 px en JPEG (le service renvoie du JPEG même quand on demande du PNG), sans paramètre `transparent`. Zoom au plus 7, au-delà la tuile est agrandie.
- Temps : 13 images, une toutes les 30 min sur 6 h. La plus récente est « maintenant moins 30 min » arrondie à la demi-heure inférieure : constaté le 18/12 qu'une image plus récente répond 500 ou 502. Calcul en fonction pure (`eumetviewFrames`), testée aux changements d'heure, de jour et d'année. La couche s'ouvre sur l'image la plus récente ; « Lecture » depuis la dernière image repart de la plus ancienne ; jamais de lecture automatique.
- Heure affichée « vers hh:mm » : le service sert l'image la plus proche de l'heure demandée sans le dire au navigateur.
- Image opaque : opacité fixe de 0,6 (`raster-opacity`), pour laisser lire la carte. Pas de curseur d'opacité, il n'en existe pas pour les autres couches.
- Charge : une seule image à la fois est demandée (la source change d'adresse à chaque heure, pas de préchargement). Mesuré avec le vrai service : 12 tuiles par image sur 1 280 x 800, 6 sur 375 x 812 ; un tour des 13 images, soit 156 et 78 requêtes.
- Attribution, visible dans la barre de temps et dans le contrôle d'attribution de la carte : « Contient des données Meteosat modifiées d'EUMETSAT, [année de l'image] » (« modifiées » : reprojection, transparence). Lien vers la Data Policy, art. 5.1 et 6.3. Page Sources : ligne et lien CC BY 4.0.
- Textes : légende courte dans la barre (images des 6 dernières heures, pas une prévision), limites dans la légende repliable : neige au sol qui ressemble à un nuage de jour, pas de hauteur de nuage, maille de quelques centaines de mètres à quelques kilomètres (aucun chiffre non vérifié). Renvoi vers le tableau de l'onglet Météo pour les heures à venir.
- Fournisseur `eumetview` (`NEXT_PUBLIC_EUMETVIEW_WMS_URL`, `off` retire la couche du panneau, de la page Sources et de la page outil). Hôte ouvert à `connect-src` seulement : vérifié dans un navigateur, MapLibre lit les tuiles comme des données, aucune violation de la politique de sécurité sans `img-src`.

## Limites dites

Observation passée, jamais une prévision de nuages. Prévision de nuages en tuiles : toujours aucune source ; la couverture nuageuse d'un point reste dans le tableau de l'onglet Météo (Open-Meteo).

## Non vu

Vue 3D (couche non essayée), Safari et Firefox, charge du service sous beaucoup de visiteurs (limites d'EUMETView vues seulement dans ses en-têtes), pas de garantie de service lue.
