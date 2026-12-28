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
| White Risk (SLF) | 4 | Bulletin suisse, cartes de neige | **Branché** pour les données ouvertes du SLF (bulletin, hauteur de neige ; air, vent, rafales et relevés à la main le 24/12/2026, PR 94) ; le reste de White Risk est propriétaire, donc **relié**, en Suisse seulement depuis le lot 23 : accueil, avalanches récentes, cartes de neige et profils | — | Demande au WSL pour reprendre autre chose |
| Altituderando | 3 | Topos de ski de randonnée | **Relié** prévu (droits détenus par chaque auteur) | Lien | Accord auteur par auteur, seulement si voulu |
| Visorando | 3 | Randonnées | **Relié** à l’accueil (sa recherche demande un nom de lieu, pas une position) | — | Confirmation de l'éditeur avant toute reprise |
| geo.admin.ch, chemins suisses (hors liste des réponses) | — | Itinéraires officiels, fermetures | **Branché** le 28/12/2026 : La Suisse à pied, fermetures et déviations (Opendata BY) | Avis de `mountain-expert` sur les textes | — |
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
| meteo-chamonix.org, Météo Alpes | 2 | Bulletin rédigé Alpes du Nord | **Relié**, Alpes françaises depuis le lot 23 ; bulletin non recopié. 24/12/2026 : `meteo-alpes.org` a un certificat valide et mène à meteo-chamonix.org, donc couvert par ce lien. `meteo-alpes.fr` **écarté** : certificat auto-signé, toujours invalide le 24/12/2026. Lien aussi sur `/fr/meteo`, PR 91, en ligne | — | Accord de l'auteur pour citer le bulletin |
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

## Registre des sites reliés (lot 23, 28/12/2026)

La liste unique est `src/features/preparation-sorties/logique/sortie/elsewhere.ts` ; la page `/fr/outils/sites-de-montagne` et le bloc « Ailleurs pour ta sortie » la lisent. Ce tableau en est la copie au 28/12/2026. Adresses ouvertes le 28/12/2026 (conditions et sites écartés : `sources-et-licences.md`, « Sites reliés »). « Branché » veut dire qu'AlpiSafe affiche une partie des données de ce producteur, pas tout le site. Le tableau « Sites cités » plus haut reste la référence pour ce que les pratiquants ont cité ; les mentions « Relié prévu » qu'il contient sont désormais faites, sauf pour les sites écartés.

### Météo

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| meteoblue | partout | Recalculé | oui (depuis la sortie) | https://www.meteoblue.com/ |
| Windy | partout | Branché | oui (depuis la sortie) | https://www.windy.com/ |
| Météo-France, météo des montagnes | France | Relié | non | https://meteofrance.com/meteo-montagne |
| Météo-France, vigilance | France | Relié | non | https://vigilance.meteofrance.fr/ |
| Meteociel | partout | Recalculé | non | https://www.meteociel.fr/ |
| MétéoSuisse | Suisse | Branché | non | https://www.meteosuisse.admin.ch/ |
| meteo-chamonix.org | Alpes françaises | Relié | non | https://meteo-chamonix.org/ |
| La Chamoniarde | Massif du Mont-Blanc | Relié | non | https://www.chamoniarde.com/montagne/fil-info |
| LightningMaps | partout | Relié | non | https://www.lightningmaps.org/ |
| GeoSphere Austria | Autriche | Branché | non | https://www.geosphere.at/ |
| Centre fonctionnel de la Vallée d’Aoste | Vallée d’Aoste | Relié | non | https://cf.regione.vda.it/ |
| Arpa Piemonte | Piémont | Branché | non | https://www.arpa.piemonte.it/ |
| Arpa Lombardia | Lombardie | Relié | non | https://www.arpalombardia.it/ |
| Arpa Veneto | Vénétie | Relié | non | https://www.arpa.veneto.it/ |
| Météo de la province de Bolzano | Haut-Adige | Branché | non | https://meteo.provincia.bz.it/ |
| Meteotrentino | Trentin | Branché | non | https://www.meteotrentino.it/ |
| AEMET, météo de montagne | Espagne (Pyrénées et Pays basque) | Relié | non | https://www.aemet.es/es/eltiempo/prediccion/montana |
| Meteocat | Catalogne | Relié | non | https://www.meteo.cat/ |
| Meteo.ad | Andorre | Relié | non | https://www.meteo.ad/ |

### Avalanche et neige

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| Météo-France montagne | Massifs français à bulletin d’avalanche | Branché | non | https://meteofrance.com/meteo-montagne |
| White Risk | Suisse | Branché | non | https://whiterisk.ch/fr/welcome |
| EAWS | partout | Branché | non | https://www.avalanches.org/ |
| White Risk, avalanches récentes | Suisse | Relié | non | https://whiterisk.ch/fr/conditions/current-avalanches |
| White Risk, cartes de neige | Suisse | Branché | non | https://whiterisk.ch/fr/conditions/snow-maps |
| White Risk, profils de neige | Suisse | Relié | non | https://whiterisk.ch/fr/conditions/snow-profiles |
| avalanche.report | Tyrol, Haut-Adige, Trentin | Branché | non | https://avalanche.report/ |
| AINEVA | Italie | Branché | non | https://bollettini.aineva.it/ |
| Meteomont | Italie | Relié | non | https://meteomont.carabinieri.it/ |
| Service d’avalanche de Salzbourg | Land de Salzbourg | Relié | non | https://lawine.salzburg.at/ |
| Service d’avalanche du Vorarlberg | Vorarlberg | Relié | non | https://www.vorarlberg.at/lawine |
| Service d’avalanche de Styrie | Styrie | Relié | non | https://lawine-steiermark.at/ |
| Service d’avalanche de Carinthie | Carinthie | Relié | non | https://lawinenwarndienst.ktn.gv.at/ |
| Service d’avalanche de Haute-Autriche | Haute-Autriche | Relié | non | https://oberoesterreich.avalanche-warnings.eu/ |
| Service d’avalanche de Basse-Autriche | Basse-Autriche | Relié | non | https://www.noe.gv.at/noe/Katastrophenschutz/Lawinenwarndienst.html |
| Meteo.ad, bulletin d’avalanche | Andorre | Relié | non | https://www.meteo.ad/estatneu |
| ICGC, bulletin d’avalanche | Catalogne | Relié | non | https://bpa.icgc.cat/ |
| Lauegi, Val d’Aran | Val d’Aran | Branché | non | https://www.lauegi.report/ |
| AEMET, bulletin d’avalanche | Aragon, Navarre | Relié | non | https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes |
| Les Topos Pyrénées, carte hivernale | Pyrénées, deux versants | Relié | non | https://www.topopyrenees.com/utiles/carte-hivernale/ |
| Yeti | partout | Relié | non | https://www.camptocamp.org/yeti |
| Data-avalanche | partout | Relié | non | https://www.data-avalanche.org/now |
| SYNTHESIS | Alpes françaises, Suisse, Italie, Autriche | Relié | non | https://www.data-avalanche.org/synthesis/ |
| Skitourenguru | partout | Relié | non | https://www.skitourenguru.com/ |
| Snowmap | partout | Relié | non | https://snowmap.fr/ |
| Sentineige | partout | Relié | non | https://sentineige.fr/ |

### Avalanches passées

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| Carte des avalanches connues (CLPA, INRAE) | Alpes et Pyrénées françaises | Relié | non | https://map.avalanches.fr/?nom=clpa |
| Enquête permanente sur les avalanches (EPA, INRAE) | Alpes et Pyrénées françaises | Relié | non | https://www.avalanches.fr/donnees-publiques-epa/ |
| ANENA, accidents de la saison | France | Relié | non | https://anena.org/accidents/accidents-avalanche-de-la-saison/ |
| ANENA, bilans des accidents | France | Relié | non | https://anena.org/accidents/archives-et-donnees-daccidents-davalanche-en-france/ |

### Glace et eau vive

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| Vigicrues | France | Relié | non | https://www.vigicrues.gouv.fr/ |
| Ice-Fall | France | Relié | non | https://conditions.ice-fall.com/ |
| camptocamp, cascades de glace | partout | Relié | non | https://www.camptocamp.org/routes?act=ice_climbing |
| Rivermap | partout | Relié | non | https://rivermap.org/map/ |
| hydrodaten.admin.ch | Suisse | Relié | non | https://www.hydrodaten.admin.ch/fr |
| Gulliver | Italie | Relié | non | https://www.gulliver.it/ |
| Hydro Online Tirol | Tyrol | Relié | non | https://hydro.tirol.gv.at/ |
| SAIH Èbre | Navarre, Aragon, Catalogne | Relié | non | https://www.saihebro.com/ |
| Agence catalane de l’eau | Catalogne | Relié | non | https://aca.gencat.cat/ |

### Récits et itinéraires

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| camptocamp | partout | Branché | oui (depuis la sortie) | https://www.camptocamp.org/outings |
| Skitour | partout | Relié | non | https://skitour.fr/sorties |
| Altituderando | partout | Relié | non | https://www.altituderando.com/ |
| Visorando | partout | Relié | non | https://www.visorando.com/ |
| Les Topos Pyrénées | Pyrénées, deux versants | Relié | non | https://www.topopyrenees.com/ |
| Whympr | partout | Relié | non | https://get.whympr.com/ |
| Outdooractive | partout | Relié | non | https://www.outdooractive.com/fr/ |
| Komoot | partout | Relié | non | https://www.komoot.com/fr-fr |
| Openrunner | partout | Relié | non | https://www.openrunner.com/ |
| Visugpx | partout | Relié | non | https://www.visugpx.com/ |
| Gipfelbuch | Suisse | Relié | non | https://www.gipfelbuch.ch/ |
| alpenvereinaktiv | Suisse, Autriche, Italie | Relié | non | https://www.alpenvereinaktiv.com/ |
| Gulliver, itinéraires | Italie | Relié | non | https://www.gulliver.it/itinerari/ |
| Sentres | Haut-Adige | Relié | non | https://www.sentres.com/ |

### Routes et cols

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| Savoie Route | Savoie | Relié | non | https://savoie-route.fr/ |
| Inforoute 74 | Haute-Savoie | Relié | non | https://www.inforoute74.fr/ |
| Itinisère | Isère | Relié | non | https://itinisere.fr/ |
| Inforoute 05 | Hautes-Alpes | Relié | non | https://www.inforoute05.fr/ |
| Inforoute 04 | Alpes-de-Haute-Provence | Relié | non | https://www.inforoute04.fr/ |
| Inforoutes 06 | Alpes-Maritimes | Relié | non | https://www.inforoutes06.fr/ |
| Inforoute 64 | Pyrénées-Atlantiques | Relié | non | https://www.le64.fr/inforoute64 |
| InfoRoute 65 | Hautes-Pyrénées | Relié | non | https://inforoute.ha-py.fr/ |
| Inforoute 31 | Haute-Garonne | Relié | non | https://www.inforoute31.fr/ |
| Inforoute 09 | Ariège | Relié | non | https://www.inforoute09.fr/ |
| Inforoute 66 | Pyrénées-Orientales | Relié | non | https://www.inforoute66.fr/ |
| Bison Futé | France | Relié | non | https://www.bison-fute.gouv.fr/ |
| TCS, cols suisses | Suisse | Relié | non | https://www.tcs.ch/fr/tools/inforoute-situation-trafic/cols-en-suisse.php |
| alpen-paesse.ch | Suisse | Relié | non | https://alpen-paesse.ch/ |
| CCISS | Italie | Relié | non | https://www.cciss.it/ |
| Anas | Italie | Relié | non | https://www.stradeanas.it/ |
| Info trafic du Haut-Adige | Haut-Adige | Relié | non | https://verkehr.provinz.bz.it/ |
| ASFINAG | Autriche | Relié | non | https://www.asfinag.at/ |
| ÖAMTC, trafic | Autriche | Relié | non | https://www.oeamtc.at/verkehrsservice/ |
| Land Tirol, circulation | Tyrol | Relié | non | https://www.tirol.gv.at/verkehr/ |
| DGT, trafic | Espagne (Pyrénées et Pays basque) | Relié | non | https://etraffic.dgt.es/etrafficWEB/ |
| Mobilitat Andorra | Andorre | Relié | non | https://www.mobilitat.ad/ |

### Transports en commun

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| TER SNCF | France | Relié | non | https://www.sncf-voyageurs.com/fr/voyagez-avec-nous/en-france/ter/ |
| Changer d’approche | France | Relié | non | https://www.changerdapproche.org/ |
| Altibus | Savoie, Haute-Savoie | Relié | non | https://www.altibus.com/ |
| ZOU ! | Région Sud | Relié | non | https://zou.maregionsud.fr/ |
| liO | Occitanie | Relié | non | https://www.lio-occitanie.fr/ |
| CarPostal | Suisse | Relié | non | https://www.postauto.ch/fr |
| Bus alpin | Suisse | Relié | non | https://busalpin.ch/fr/ |
| search.ch, horaires | Suisse | Relié | non | https://search.ch/horaire/ |
| SVAP | Vallée d’Aoste | Relié | non | https://www.svap.it/ |
| Transports de la Vallée d’Aoste | Vallée d’Aoste | Relié | non | https://www.regione.vda.it/trasporti/ |
| südtirolmobil | Haut-Adige | Relié | non | https://www.suedtirolmobil.info/ |
| Trentino Trasporti | Trentin | Relié | non | https://www.trentinotrasporti.it/ |
| Dolomiti Bus | Vénétie | Relié | non | https://dolomitibus.it/ |
| Arriva Italia | Italie | Relié | non | https://arriva.it/ |
| ÖBB | Autriche | Relié | non | https://www.oebb.at/ |
| VVT | Tyrol | Relié | non | https://www.vvt.at/ |
| Renfe | Espagne (Pyrénées et Pays basque) | Relié | non | https://www.renfe.com/es/es |
| Mou-te | Catalogne | Relié | non | https://mou-te.gencat.cat/ |

### Réglementation : faune, chasse, escalade

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| Biodiv’Sports | France | Relié | non | https://biodiv-sports.fr/ |
| ONF, calendriers de chasse | France | Relié | non | https://www.onf.fr/chasse/les-calendriers-de-chasse-en-foret-domaniale |
| FFME, sites naturels d’escalade | France | Relié | non | https://www.ffme.fr/escalade/site-naturel/les-falaises-et-sites-naturels/sites-naturels-descalade-liste/ |
| Parc national de la Vanoise | Vanoise | Relié | non | https://vanoise-parcnational.fr/votre-visite/preparer-sa-visite/la-reglementation-dans-le-coeur-du-parc |
| Parc national des Écrins | Écrins | Relié | non | https://www.ecrins-parcnational.fr/votre-visite/la-reglementation-dans-le-coeur-du-parc-national |
| Parc national du Mercantour | Mercantour | Relié | non | https://mercantour-parcnational.fr/votre-visite/la-reglementation |
| Parc national des Pyrénées | Parc national des Pyrénées | Relié | non | https://pyrenees-parcnational.fr/qui-sommes-nous/la-reglementation-du-parc-national-des-pyrenees |
| Respecter, c’est protéger | Suisse | Relié | non | https://www.respecter-cest-proteger.ch/ |
| Zones de tranquillité | Suisse | Branché | non | https://wildruhezonen.ch/ |
| Parc national du Grand-Paradis | Vallée d’Aoste, Piémont | Relié | non | https://www.pngp.it/visita-il-parco |
| Alpenverein Südtirol | Haut-Adige | Relié | non | https://alpenverein.it/ |
| Parks.it | Italie | Relié | non | https://www.parks.it/ |
| Parc national des Hohe Tauern | Autriche | Relié | non | https://hohetauern.at/de/ |
| Bergwelt Tirol | Tyrol | Relié | non | https://www.bergwelt-miteinander.at/winter.html |
| Parc national d’Ordesa et Mont-Perdu | Aragon | Relié | non | https://www.miteco.gob.es/es/parques-nacionales-oapn/red-parques-nacionales/parques-nacionales/ordesa.html |
| Parc d’Aigüestortes | Catalogne | Relié | non | https://parcsnaturals.gencat.cat/ca/xarxa-de-parcs/aiguestortes/inici/ |
| Medi Ambient Andorra | Andorre | Relié | non | https://www.govern.ad/ca/tematiques/medi-ambient-i-sostenibilitat |

### Cartes

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| cartes.gouv.fr (ex-Géoportail) | France | Branché | oui (depuis la sortie) | https://cartes.gouv.fr/explorer-les-cartes/ |
| Iphigénie | partout | Relié | non | https://www.iphigen.ie/ |
| OpenTopoMap | partout | Relié | non | https://www.opentopomap.org/ |
| map.geo.admin.ch | Suisse | Branché | oui (depuis la sortie) | https://map.geo.admin.ch/ |
| Géoportail de la Vallée d’Aoste | Vallée d’Aoste | Relié | non | https://geoportale.regione.vda.it/ |
| basemap.at | Autriche | Relié | non | https://basemap.at/ |
| Iberpix (IGN espagnol) | Espagne (Pyrénées et Pays basque) | Relié | non | https://www.ign.es/iberpix |

### Refuges

| Site | Zone | Mode | Envoie le point | Adresse |
|---|---|---|---|---|
| refuges.info | partout | Branché | oui (depuis la sortie) | https://www.refuges.info/ |
| Les Topos Pyrénées, carte des bivouacs | Pyrénées, deux versants | Relié | non | https://www.topopyrenees.com/utiles/cartographie-topopyrenees/carte-des-bivouacs/ |
| Pyrénées-refuges | Pyrénées, deux versants | Relié | non | https://www.pyrenees-refuges.com/ |
| FFCAM, réservation | France | Relié | non | https://centrale.ffcam.fr/index.php |
| Portail du CAS | Suisse | Relié | non | https://www.sac-cas.ch/fr/cabanes-et-courses/portail-des-courses-du-cas/ |
| Hut Reservation | Suisse, Autriche, Italie | Relié | non | https://www.hut-reservation.org/ |
| Rifugi VdA | Vallée d’Aoste | Relié | non | https://rifugivda.it/ |
| Rifugi di Lombardia | Lombardie | Relié | non | https://www.rifugi.lombardia.it/ |
| FEEC, refuges | Catalogne | Relié | non | https://www.feec.cat/fem-muntanya/refugis/ |
| Albergues y refugios | Espagne (Pyrénées et Pays basque) | Relié | non | https://www.alberguesyrefugios.com/ |
