# Étude des produits de référence (17/12/2026)

Le prompt maître (§2) demande d'étudier ces produits sans copier leurs interfaces, topos ni données. Cette note dit ce que chacun fait d'après les extraits de sa page publique ou de sa fiche d'app trouvés en recherche le 17/12/2026 (pages non lues en entier), puis ce qu'AlpiSafe peut en retenir. Les prix et les fonctions changent : à relire avant toute décision.

## Ce que fait chaque produit

| Produit | Forme | Ce qui le distingue | Modèle économique |
|---|---|---|---|
| BEYOND Maps | Carte 3D dans le navigateur, Alpes et Pyrénées | Hors-piste et ski de randonnée : remontées, pistes, pentes, danger d'avalanche repris des services européens. Pas d'app native. | Gratuit, financé par des partenariats (domaines, régions, marques). |
| topo^alpin | App iOS et version web, Alpes | Confronte un itinéraire (GPX ou tracé) au relief, au bulletin d'avalanche et à six modèles météo ; profil coloré selon le risque. Plus de 13 000 courses de ski et raquettes. Ses conditions disent qu'il ne produit ni prévision ni bulletin et qu'il ne fait que compléter la préparation. | Gratuit, sans publicité, sans compte. |
| Trailamo | Web app installable (PWA), CesiumJS | Agrège des données ouvertes (OpenStreetMap, Copernicus, MODIS, OpenWeather) : cumul de neige, météo, pentes, comparaison avec des traces GPX publiques. | Sans compte ; environ 300 utilisateurs actifs selon le créateur. |
| PeakVisor | App iOS et Android | Identification des sommets en réalité augmentée, cartes 3D hors ligne, mode hiver avec pentes. | Abonnement (PRO). |
| RealityMaps | App iOS | Carte 3D haute résolution des Alpes et des Pyrénées, hors ligne, bulletin d'avalanche affiché en 3D. | Non vérifié. |
| SkiMoMap | Web et Android | Pensé pour remplacer FATMAP : cartes topographiques nationales, 3D, calques avalanche, itinéraires à enregistrer et partager, hors ligne en bêta. | Non vérifié. |
| Relief Maps | App iOS | Cartes 3D pour les sports de plein air, hors ligne, tracé et enregistrement. | Abonnement Premium (prix français affichés : 11,99 € par an ou 3,49 € par mois). |
| Windy | Web et apps | Comparaison des modèles météo, couches animées, webcams. Déjà utilisé par AlpiSafe pour les webcams (clé posée par la personne). | Gratuit avec option payante. |
| Alpstrack | Web app (stores annoncés) | Randonnée, ski de randonnée et alpinisme dans les Alpes : 58 000 fiches d'itinéraires, planificateur, bulletins, enregistrement GPS, import Strava ; en Pro, hors ligne, prévision à 6 h, heatmap et stations météo en direct. La source de sa heatmap n'est pas dite. | Gratuit, Pro à 4,99 € par mois ou 29,99 € par an. |
| Refuges des Alpes | Non identifié | La recherche n'a pas trouvé ce produit sous ce nom ; les résultats proches (app « Refuge », développée à Gap) ne sont peut-être pas le même. | À préciser par la personne (lien). |
| Vigiciel | Site associatif (Gières, Isère) | Cartes de limite pluie-neige et d'isotherme 0 °C sur 48 h (Alpes, Pyrénées et autres massifs), bilan de fiabilité des modèles. Le site renvoie à Météo-France comme référence en montagne. | Gratuit, sans publicité, bénévole. |

Trouvés en chemin, utiles pour comparer : slopemap (classification du terrain ATES, AutoATES v2, sur les Alpes) et SharpMap (carte 3D avec pentes).

## Ce qu'AlpiSafe peut en retenir

- **La préparation complète reste le terrain propre d'AlpiSafe.** Les produits étudiés montrent une carte et des couches. Aucun ne suit une sortie de bout en bout : étapes, participants, matériel, checklist avalanche, heure de demi-tour, fiche imprimable.
- **L'accord ou le désaccord entre modèles météo.** topo^alpin et Vigiciel le montrent. AlpiSafe le fait déjà : la comparaison de quatre modèles (ICON, AROME / ARPEGE, ICON-CH, IFS), sans moyenne ni classement (`src/features/meteo-avalanches/meteo/logique/compare.ts`).
- **Un profil de trace coloré par pente.** topo^alpin colore le profil selon le risque. AlpiSafe pourrait le colorer par pente uniquement, une donnée mesurable, sans note de risque : un risque calculé ressemblerait à un feu vert.
- **Le hors ligne.** Presque tous le proposent, et c'est le manque le plus visible d'AlpiSafe pour un usage sur le terrain. Il faudrait vérifier les licences de stockage des tuiles avant tout travail.
- **La classification ATES.** slopemap la publie pour les Alpes. La source et sa licence restent à vérifier avant d'en faire une couche.
- **Les heatmaps.** Seuls Alpstrack (Pro) et PeakVisor en affichent, sans source publiée. Cela confirme la conclusion de `recherche-heatmap.md` : pas de couche tant qu'aucune source n'est vérifiée.
- **Le prix.** Les concurrents gratuits (BEYOND, topo^alpin, Trailamo, Vigiciel) fixent ce que l'on attend sans payer. Les abonnements vont de 12 à 40 € par an. À reprendre dans `business` avec la skill pricing quand ce sera le moment.
- **Les avertissements.** topo^alpin et Vigiciel disent clairement les limites de leurs données. AlpiSafe le fait déjà ; il faut garder ce niveau.

## Sources (extraits de recherche)

- https://www.beyondmaps.app/ et https://www.beyondmaps.app/platform
- https://topoalpin.app/en/ et https://topoalpin.app/en/terms/
- https://apps.apple.com/us/app/topo-alpin/id6760226028
- https://www.trailamo.com/ et https://cesium.com/blog/2026/02/04/mountaineering-routes-in-cesiumjs-with-trailamo/
- https://apps.apple.com/app/id1187259191 (PeakVisor)
- https://apps.apple.com/app/id649791361 (RealityMaps)
- https://skimomap.com/
- https://apps.apple.com/app/relief-maps/id1269599076
- https://alpstrack.com/
- https://vigiciel.fr/association, https://vigiciel.fr/pluie-neige, https://vigiciel.fr/modeles/verdict
- https://apps.apple.com/app/id6444075797 (Refuge, correspondance non confirmée)
