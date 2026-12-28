# Centraliser les sites cités par les pratiquants (23/12/2026)

La personne veut qu'AlpiSafe réunisse toutes les applications et tous les sites cités dans le questionnaire (53 réponses, question « Quels sites ou applications utilisez-vous le plus souvent », plus les réponses libres). Ce document part de ce que disent ces réponses. Il donne, pour chaque site, ce qu'AlpiSafe en fait aujourd'hui et ce qui reste à faire.

AlpiSafe ne reprend une donnée que si sa licence le permet (règle de `AGENTS.md`). Les conditions détaillées et datées sont dans `docs/sources-et-licences.md` ; ce tableau n'en est que le résumé. Quatre manières de centraliser, de la plus forte à la plus faible :

- **Branché** : la donnée s'affiche dans AlpiSafe, avec sa source et sa date.
- **Recalculé** : AlpiSafe produit l'équivalent à partir d'une source ouverte.
- **Relié** : un lien direct vers la bonne page du site, au bon endroit de la préparation. Mode retenu quand les conditions interdisent la reprise ou sont introuvables.
- **À demander** : une reprise apporterait beaucoup, mais il faut une clé ou un accord écrit. La personne seule écrit, crée un compte ou paie.

Comptage : nombre de réponses qui citent le site, une réponse comptée une fois par site, fautes de frappe évidentes regroupées. Les chiffres reprennent le codage de `analyse-questionnaire-2026-12.md` (section 1.2) quand il y en a un, sinon un codage par motif sur le texte libre.

## Sites cités

Sites météo relus le 24/12/2026, réponses libres comprises : aucun autre site météo que ceux du tableau n’a été trouvé.

| Site ou appli | Cité par | Ce qu'on y cherche | Dans AlpiSafe aujourd'hui | Prochaine étape | Dépend de la personne |
|---|---:|---|---|---|---|
| camptocamp (dont Yeti) | 29 | Récits récents, topos, itinéraires | **Branché** : itinéraires par l'API (CC BY-SA), sorties en lien seulement (CC BY-NC-ND), qui s’ouvre depuis le 24/12/2026 sur les récits autour du lieu, les plus récents en premier ; textes de préparation des itinéraires et fiches de refuges, abris, points d’eau et accès (24/12/2026, PR 92) | Yeti relié ; association prévenue de la reprise des textes (`demandes-autorisation.md`, 3 ter), réponse attendue ; conformité aux conditions d'API publiées le 19/12/2026 (lien « Voir ou corriger », User-Agent, rythme) | Adhésion de personne morale à l'association avant tout trafic régulier ou version payante |
| Météo-France (prévisions, BERA, neige) | 21 | Bulletin d'avalanche, météo | **Branché** : modèles Météo-France via Open-Meteo ; BERA construit (9/12) puis croisé avec la trace et suivi (22/12), **en attente de la clé** ; postes nivo-météo (neige, vent, température mesurés) sans clé, 24/12/2026, PR 94. **24/12/2026, PR 91, en ligne** : nuages par couche, ensoleillement, CAPE et vent à 700 hPa des modèles AROME et ARPEGE, au choix dans le bloc « Nuages, orage et vent en altitude » ; **relié** à la page « météo des montagnes » (aucune adresse par point) | Essai avec la vraie clé | Créer la clé du portail des API Météo-France |
| meteoblue | 21 | Météo de montagne | **Équivalent calculé** avec Open-Meteo (licence de meteoblue personnelle et non commerciale) : nuages par couche, limite pluie-neige, soleil, CAPE, vent en altitude. **Relié** au point, sur `/fr/meteo` et dans « Ailleurs pour ta sortie ». 24/12/2026, PR 91, en ligne | — | Demande d'API seulement si un partenariat est voulu |
| Skitour | 19 | Sorties récentes, topos | **Relié** : page des sorties. **API codée le 24/12/2026 (PR 95), éteinte sans clé**, jamais essayée avec une vraie clé : topos proches, dates et liens des sorties | Premier essai réel dès que la clé est posée ; protéger le quota avant l'ouverture au public | Récupérer la clé et la saisir (`demandes-en-attente.md`, 1.9) |
| Géoportail, IGN, cartes.gouv.fr | 16 | Carte IGN, pentes, traces hivernales | **Branché** : plan IGN et carte des pentes (WMTS public) ; photo aérienne, traces de randonnée hivernale et relief LiDAR HD (24/12/2026, PR 93) | Lien vers le point sur Géoportail ; SCAN 25 à vérifier auprès de l'IGN | Clé IGN seulement pour le SCAN 25 |
| Skitourenguru | 6 | Synthèse du risque par itinéraire | **Relié** prévu (licence introuvable, robots interdits) | Lien ; partenariat à demander | Écrire à Skitourenguru si voulu |
| Iphigénie | 5 | Carte IGN sur téléphone | **Relié** (24/12/2026). Rien à reprendre : appli commerciale, mêmes fonds IGN que ceux branchés | Aucune | — |
| Sites de refuges, réservation, appel au gardien | 5 | Disponibilité, ouverture | **Branché** : refuges.info ; période d'ouverture déclarée (OpenStreetMap) | Lien vers les cabanes du CAS | — |
| Snowmap | 4 | Enneigement, pentes, sorties | **Relié** prévu (conditions introuvables) | Lien | — |
| White Risk (SLF) | 4 | Bulletin suisse, cartes de neige | **Branché** pour les données ouvertes du SLF (bulletin, hauteur de neige ; air, vent, rafales et relevés à la main le 24/12/2026, PR 94) ; le reste de White Risk est propriétaire, donc **relié** : accueil, et en Suisse avalanches récentes, cartes de neige et profils (24/12/2026) | — | Demande au WSL pour reprendre autre chose |
| Altituderando | 3 | Topos de ski de randonnée | **Relié** prévu (droits détenus par chaque auteur) | Lien | Accord auteur par auteur, seulement si voulu |
| Visorando | 3 | Randonnées | **Relié** à l’accueil (sa recherche demande un nom de lieu, pas une position) | — | Confirmation de l'éditeur avant toute reprise |
| Meteociel | 3 | Modèles météo, haute altitude | **Équivalent calculé** avec Open-Meteo (usage commercial de Meteociel interdit) : vent à 700 hPa, CAPE, limite pluie-neige. **Relié** à l’accueil du site, sur `/fr/meteo` et dans « Ailleurs pour ta sortie ». 24/12/2026, PR 91, en ligne | — | — |
| Réseaux sociaux, groupes Facebook | 3 | Retours de terrain récents | Rien à reprendre (comptes privés) | Aucune ; les retours datés passent par camptocamp et Skitour | — |
| MétéoSuisse | 2 | Météo suisse | **Branché** via Open-Meteo (ICON-CH). **24/12/2026, PR 91, en ligne** : nuages, ensoleillement, probabilité de précipitations, limite pluie-neige et CAPE d’ICON-CH, au choix dans le même bloc (Alpes seulement) ; **relié** en Suisse. **25/12/2026** : mesures des stations automatiques (`ogd-smn`) branchées, au clic, avec les mesures de neige, pas en ligne. Prévision locale : non branchée | Proposition écrite : `superpowers/specs/2026-12-24-meteosuisse-donnees-ouvertes-proposition.md` | — |
| Whympr | 2 | Topos, conditions | **Relié** prévu (reprise interdite sans accord) | Lien | Partenariat seulement si voulu |
| Windy | 2 | Météo, webcams | **Branché** : webcams (clé en place). **Équivalent calculé**, en tableau et non en carte : nuages par couche, CAPE, vent à 700 hPa. **Relié** au point, sur `/fr/meteo` et dans « Ailleurs pour ta sortie » ; pas de carte intégrée (module interdit aux applications météo). 24/12/2026, PR 91, en ligne | — | — |
| swisstopo (« Swiss map ») | 2 | Carte suisse | **Branché** : zones de tranquillité, districts francs et avis de tir ; carte nationale, photo SWISSIMAGE et itinéraires à ski et à raquettes (avec le CAS) en Suisse (25/12/2026). Carte des pentes suisse non reprise : AlpiSafe la calcule déjà | Lien vers le point sur map.geo.admin.ch | — |
| OpenStreetMap | 2 | Carte, surcouches | **Branché** : fond de carte, itinéraires, parkings, refuges | — | — |
| Topos papier | 2 | Itinéraires | Hors ligne par nature | Aucune | — |
| Data-avalanche, SYNTHESIS | 1 | Avalanches observées, synthèse | **Relié** : « conditions actuelles » et SYNTHESIS (reprise à demander) | — | Demande à l'association si reprise voulue |
| La Chamoniarde | 1 (+1) | Conditions du massif du Mont-Blanc | **Relié**, zone Mont-Blanc seulement (copie soumise à autorisation). 24/12/2026 : lien aussi présent dans les sites météo de `/fr/meteo`, PR 91, en ligne | — | — |
| meteo-chamonix.org, Météo Alpes | 2 | Bulletin rédigé Alpes du Nord | **Relié**, zone Mont-Blanc seulement ; bulletin non recopié. 24/12/2026 : `meteo-alpes.org` a un certificat valide et mène à meteo-chamonix.org, donc couvert par ce lien. `meteo-alpes.fr` **écarté** : certificat auto-signé, toujours invalide le 24/12/2026. Lien aussi sur `/fr/meteo`, PR 91, en ligne | — | Accord de l'auteur pour citer le bulletin |
| Sentineige | 1 | Enneigement satellite | **Relié** prévu (tous droits réservés) | Lien ; piste de recalcul depuis Sentinel-2 à instruire | — |
| TopoPyrénées | 1 | Topos pyrénéens | **Relié**, dans les Pyrénées : accueil, carte hivernale et carte des bivouacs (24/12/2026) | — | — |
| Outdooractive | 1 | Itinéraires | **Relié** prévu (API sous contrat) | Lien | Devis seulement si un partenariat est voulu |
| Komoot | 1 | Itinéraires | **Relié** prévu | Lien | Partenariat seulement si voulu |
| Openrunner | 1 | Traces | **Relié** prévu | Lien | — |
| Visugpx | 1 | Traces | **Relié** prévu (pas de base ouverte) | Lien | — |
| CAS (Club Alpin Suisse) | 1 | Courses et cabanes | **Relié** prévu | Lien vers les cabanes et la réservation | Accès en lecture seulement si un partenariat est voulu |
| Strava | 1 | Traces, heatmap | Rien : l'accord d'API interdit de montrer les traces des autres | Plus tard : import de **ses propres** activités par OAuth | Décider si cet import est voulu |
| Soulane | 1 | Carte de montagne | Rien à reprendre (appli concurrente, extraction interdite) | Aucune | — |
| Metaskirando | 1 | Moteur de recherche de ski de rando | Non relié : certificat HTTPS invalide | Revoir plus tard | — |
| Descente-canyon | 1 | Canyons | Non relié : canyon hors périmètre, base en NC | Aucune pour l'instant | — |
| Offices de tourisme, sites des départements | 2 | Accès, routes, réglementation | Routes : **branché** le 28/12/2026 (Bison Futé, fermetures saisonnières de l’IGN, province de Bolzano) ; **relié** : sites des routes de Savoie, Haute-Savoie, Isère et Hautes-Alpes, centrale routière de la province de Bolzano, cols du TCS. Offices de tourisme : non branché (DATAtourisme : clé à demander) | Étudier DATAtourisme ; lettre aux départements si voulue | Demander la clé DATAtourisme |
| Webcams | 3 (réponses libres) | Voir les conditions | **Branché** : webcams Windy près du point | — | — |
| Randomarche | 1 | — | Non identifié (recherches du 22 et du 23/12/2026) | Aucune | Donner l’adresse exacte si tu la connais |
| « TGN rando » (sans doute IGNrando’) | 1 | Randonnées de l’IGN | Rien à relier : `ignrando.fr` renvoie vers une page de fermeture de la boutique IGN (vu le 24/12/2026) | Aucune | — |
| « SLS » (sans doute SLF) | 1 | Bulletin et neige en Suisse | Voir White Risk (SLF) | Aucune | — |

## Cours d'eau (hors sites cités, 28/12/2026)

Branchés dans le bloc « Cours d'eau près du départ » : Hub'Eau et la vigilance Vigicrues (France), l'OFEV sur LINDAS (Suisse, débits), pegel_aktuell (Autriche), la province de Bolzano. Pas branchés : niveaux du Land Tirol (`OGD_W.csv`, CC BY 4.0, pour montrer une tendance plus tard), Catalogne (licence à lire par la personne), SAIH Èbre (compte à créer), ARPA Lombardia (CC0, niveaux seuls, à reprendre), Vallée d'Aoste (PDF, licence non lue).

## Ce que ce tableau dit

- Les trois sites les plus cités (camptocamp, Météo-France, meteoblue) sont couverts : branché, en attente de clé, ou couvert par une autre source ouverte. Skitour, quatrième, n'est que relié tant que sa clé d'API n'est pas posée : le code est prêt.
- Plus de vingt sites sont classés « relié » dans le registre, mais l'application n'en reliait presque aucun au 23/12/2026. Le bloc « Ailleurs pour ta sortie » (lot du 23/12) les rassemble dans l'onglet Préparer.
- Le manque le plus cité, l'état réel de l'itinéraire, ne se centralise qu'avec les récits datés de camptocamp et de Skitour : c'est là que l'accord et la clé comptent le plus.
