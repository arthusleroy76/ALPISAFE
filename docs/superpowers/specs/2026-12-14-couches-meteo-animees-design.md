# Couches météo animées et radar (conception, 14/12/2026)

Demande (14/12/2026) : suite du prompt maître, §6 Météo, « couches animées de vent, neige, nuages et précipitations, radar ». Choix de la personne entre « DWD seul » et « DWD et RainViewer » : « avec tout ».

## Ce que la personne voit
Dans le panneau des couches de la carte, un groupe **« Météo animée »**, éteint par défaut, une couche à la fois :
- Aucune (par défaut) ;
- Radar des précipitations, 2 dernières heures (RainViewer) ;
- Pluie sur 1 h, prévision ICON-EU (DWD) ;
- Neige cumulée depuis le dernier calcul, prévision ICON-EU (DWD) ;
- Vent à 10 m, prévision ICON mondial (DWD) ;
- Température à 2 m, prévision ICON mondial (DWD).

Rien ne part vers le DWD ni RainViewer avant ce choix.
Quand une couche est choisie, une **barre de temps** apparaît sur la carte :
- « Image précédente », « Lecture » / « Pause », « Image suivante » (cibles de 44 px au moins), un curseur ;
- l'heure de validité de l'image affichée, à l'heure de l'appareil, et sa nature : « observation radar » ou « prévision du modèle » ;
- jamais de lecture automatique ; avec « réduire les animations », la lecture avance quand même image par image mais sans fondu ;
- la légende du service (image de légende du DWD ; texte pour RainViewer) ;
- la source, la licence et les limites (voir plus bas), et « Une fenêtre météo n'est pas un feu vert ».

## Images
- **DWD** (WMS `https://maps.dwd.de/geoserver/dwd/wms`, GetMap en EPSG:3857, tuiles de 256 px, PNG transparent, paramètre `TIME`). Couches : `dwd:Icon-eu_reg00625_fd_sl_TOTPREC01H`, `dwd:Icon-eu_reg00625_fd_sl_TOTSNOW` (cumul : afficher « neige cumulée depuis le début du calcul » si c'est un cumul ; à vérifier sur la légende), `dwd:Icon_reg025_fd_sl_UV10M`, `dwd:Icon_reg025_fd_sl_T2M`. Images : 24, toutes les heures, à partir de l'heure ronde en cours (UTC). La description complète du service pèse près de 1 Mo : elle n'est pas lue par le navigateur. Une heure hors de la prévision donne une image vide ou en erreur : la barre le dit (« pas d'image pour cette heure »), rien n'est comblé.
- **RainViewer** : au choix de la couche, lecture de `https://api.rainviewer.com/public/weather-maps.json` ; images `radar.past` (13 images, toutes les 10 min, 2 h). Tuiles `{host}{path}/256/{z}/{x}/{y}/2/1_1.png` (palette 2 « Universal Blue », lissage, neige), `maxzoom` 7 (agrandie au-delà). `host` accepté seulement s'il vaut `https://tilecache.rainviewer.com`. Pas de prévision immédiate (`nowcast` vide le 14/12).
- Changement d'image : `setTiles` sur la source, fondu à 0.

## Limites dites à l'écran
- Prévisions : maille du modèle (ICON-EU 6,5 km, ICON mondial 13 km) ; pas une valeur sur une crête ; valeur à la maille, pas au point.
- Radar : observation passée, pas une prévision ; le relief masque le faisceau dans les vallées alpines ; zoom limité ; « Données radar : disponibilité non garantie par le service ».

## Sources, licences, coupure
- DWD : CC BY 4.0 (page « Rechtliche Hinweise », lue le 14/12 : « Alle frei zugänglichen Geodaten und Geodatendienste … CC BY 4.0 … unter Beigabe eines Quellenvermerks »). Mention : « Source : Deutscher Wetterdienst (DWD), CC BY 4.0 », lien. Pas de frais (`Fees: none` dans la description du service). CORS `*` vérifié.
- RainViewer : gratuit, sans clé ; page API : « personal and educational use only », pas de garantie, « Weather data by RainViewer » avec lien obligatoire. CORS `*` vérifié. **Usage à revoir avant toute ouverture publique** (ajouté à `demandes-en-attente.md`).
- Coupure : `NEXT_PUBLIC_DWD_WMS_URL` et `NEXT_PUBLIC_RAINVIEWER_URL` (`off` retire la couche), comme les autres sources (`src/providers`). CSP : `maps.dwd.de`, `api.rainviewer.com`, `tilecache.rainviewer.com`.
- Vie privée : les tuiles révèlent au service la zone regardée (pas de point précis) ; aucune autre donnée envoyée.

## Hors lot
Nuages (aucune couche ICON de nébulosité repérée), radar de Météo-France, de MétéoSuisse ou d'OPERA, prévision immédiate, heure du calcul du modèle, couches sur la vue 3D si elles posent problème (à dire, pas à contourner).
