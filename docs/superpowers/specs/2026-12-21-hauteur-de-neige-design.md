# Hauteur de neige : mesure et modèle, jamais mélangés (conception du 21/12/2026)

Suite du lot « étages d'altitude » (même jour). Besoin du questionnaire : 75 % cherchent systématiquement les conditions de neige ; en libre : hauteur réelle, enneigement par versant et altitude, skiabilité. Méthode : `verifier-une-source` (lue sur la branche `docs/analyse-questionnaire`). Tous les constats datés sont aussi dans `docs/sources-et-licences.md`.

## Sources vérifiées le 21/12/2026

| Source | Constat | Décision |
|---|---|---|
| SLF, service de données (https://www.slf.ch/en/services-and-products/slf-data-service/) | Mesures IMIS et API en direct (`measurement-api.slf.ch`), CC BY 4.0, gratuit, référence visible au SLF avec lien www.slf.ch ; interfaces « faites pour la récupération, pas pour servir directement un système tiers » ; ne pas surcharger ; certaines données sont brutes, non corrigées ; aucune responsabilité ni astreinte. Aucun CORS renvoyé (testé), aucune clé, aucun robots.txt. | **Brancher** les mesures de hauteur de neige (HS) des stations, par un relais serveur avec cache |
| SLF `/public/api/imis/stations` | 207 stations (CH 205, LI 2) : 127 `SNOW_FLAT`, 6 `SNOW_SLOPE`, 67 `WIND`, 7 `FLOWCAPT` ; code, nom, latitude, longitude, altitude. | Seules les stations de neige servent |
| SLF `/public/api/imis/station/{code}/measurements?period_in_days=1` | Valeurs demi-horaires en UTC, `HS` en cm (hauteur de neige instantanée, mesurée). ~48 lignes, quelques ko. | **Utilisé** : dernière valeur non vide, avec son heure |
| SLF `/public/api/imis/measurements` | 3,3 Mo toutes stations. | Écarté : trop lourd |
| SLF `/public/api/imis/daily-snow` | Doc de l'API : « modeled by the snowpack model » (HS et HN_1D **modélisés**, pas mesurés ; 64 cm contre 63 à 70 cm mesurés à DAV2 le 21/12). | **Écarté** : ce n'est pas une mesure, le mélanger à des mesures romprait la règle du lot |
| Météo-France, observations (API ciblée DPObs, page Confluence lue le 21/12) | Jeton OAuth2, données gardées 24 h, une station par demande ; champs vus : `t`, `td`, `u`, `dd`, `ff`, `rr_per`, `pres`, `pmer`, `insolh`, `etat_sol`, `sss` (non défini sur la page) ; licence, quotas et stations de montagne : **non indiqués** sur la page. Jeu SYNOP de data.gouv.fr : Licence Ouverte 2.0, mais **archivé**, dernière mise à jour 29/03/2022. | **Non branché** : hauteur de neige non confirmée, abonnement propre à cette API non vérifié (la clé prévue est celle du BRA), peu de stations de montagne. L'écran dit « aucune mesure branchée en France » |
| Open-Meteo `snow_depth` | Variable horaire en mètres, modèles ICON : grille D2 (jusqu'à 2 jours), EU (5 jours), mondial. Testé le 21/12 à Davos, 3 altitudes : 0,62, 0,70, 0,71 m, vide au-delà de la portée de D2. | Utilisé comme **modèle**, converti en cm |

À Davos (DAV2, 2 558 m), mesure SLF 69 cm et modèle 62 à 70 cm le 21/12 : l'ordre de grandeur est proche, mais cela ne prouve rien pour une autre pente ; aucun écart n'est « corrigé ».

## Choix

- **Relais serveur** `GET /api/neige/ch` : sans paramètre, la liste des stations de neige (cache 1 h) ; avec `?stations=A,B,C` (3 au plus, codes de la liste connue), la dernière hauteur de neige de chacune (cache 10 min par station). Le SLF ne reçoit jamais de coordonnées. AlpiSafe non plus : le client choisit les stations les plus proches lui-même et ne demande que leurs codes.
- **Mesure** (station SLF) : nom, code, distance au point, altitude de la station, valeur en cm, **date et heure de la mesure** (heures du point), source. Jusqu'à 3 stations dans un rayon de 40 km. Écarts signalés, jamais corrigés : « loin » au-delà de 15 km, « ancienne » au-delà de 3 h (la station mesure toutes les 30 min), valeur **non affichée** au-delà de 48 h. Ces seuils sont des seuils d'affichage d'AlpiSafe, pas des seuils scientifiques. Aucune station à 40 km : on le dit, rien à la place. Hors de la Suisse et du Liechtenstein : aucune station, aucune mesure ailleurs.
- **Modèle** : `snow_depth` ajouté à la demande groupée des étages (7 variables, sous les 10 qui font compter plusieurs appels : aucun appel de plus). Étiqueté « modèle », avec la maille réellement choisie, l'heure de la demande et l'explication : hauteur au sol d'une maille de 2 à 13 km, le vent, le versant et le relief fin ne sont pas vus.
- **Séparation** : deux blocs distincts, titres et étiquettes différents (« Modèle » / « Mesure »), jamais sur la même ligne, jamais de moyenne ni d'écart calculé entre les deux.
- **Au clic** : le modèle arrive avec la vue par étages (déjà demandée au clic) ; les stations sont demandées par un second bouton, le texte avant le clic dit ce qui part où.
- **Pas de verdict** : pas de « skiable », pas de seuil de skiabilité, pas de « sûr ».
- **Réutilisation** : `src/domain/weather/snow.ts` exporte `parseSnowStations`, `parseSnowReading`, `nearestSnowStations`, `describeSnowStation`, `modelSnowDepth` (indépendants de l'interface) pour la synthèse de la sortie.

## Coût en appels

Modèle : aucun appel de plus. Mesures : 1 demande à la liste (si absente du cache serveur, 1 h) et 3 demandes de stations au SLF par visiteur au plus toutes les 10 min par station, grâce au cache du relais ; aucun quota publié, usage raisonnable.

## Reste

Station SLF pour une pente précise : jamais dit. Mesures françaises : à rouvrir si Météo-France confirme `sss` sur une API de montagne avec sa licence. Stations autrichiennes/italiennes : non étudiées. Prévoir l'inscription à data@slf.ch pour les avis de changement (action de la personne).
