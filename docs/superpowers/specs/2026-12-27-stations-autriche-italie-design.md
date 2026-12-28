# Stations d’Autriche et d’Italie du Nord (27/12/2026)

Ajout au bloc « Neige au sol et mesures de stations ». Pas de nouvel écran. Recherche : `2026-12-27-sources-meteo-modeles.md`, sections 3 et 4. Licences et quotas : `docs/sources-et-licences.md`.

## Règles communes

- Un relais par source, sans paramètre de position : le navigateur choisit les stations proches.
- Réponse gardée 10 minutes côté serveur (1 minute après un échec).
- Deux stations de neige puis deux stations de vent sans neige au plus, 40 km au plus ; loin au-delà de 15 km, ancienne au-delà de 3 h, valeurs retirées au-delà de 48 h.
- La station porte l’heure de sa mesure la plus récente ; une valeur plus ancienne est datée à part (« à 11 h 30 »). Une valeur plus vieille d’une heure que cette mesure n’est pas reprise : c’est un choix d’affichage d’AlpiSafe, pas une règle des services. Le texte des seuils ne dit cette règle, et celle du relevé quotidien du Piémont, que si un de ces réseaux couvre le point.
- Dernier relevé de neige négatif : jamais remplacé par un relevé antérieur, jamais traduit en « pas de neige » ni en 0 cm. La station sort du groupe neige ; si elle reste pour le vent, « Hauteur de neige : non fournie ». Sans aucun relevé de neige, rien n’est dit de la neige. Au Piémont, qui n’a ni air ni vent ici, la station n’est pas affichée.
- Une station muette depuis plus de 48 h passe après les stations à jour, même plus proche.
- Valeur absente : « non fourni ». Aucune interpolation, aucun champ calculé, aucune déduction.
- Une source en panne est nommée et n’efface pas les autres.

## GeoSphere Austria (TAWES)

- `/api/neige/at-geosphere`. Liste par `/current/tawes-v1-10min/metadata` (24 h de garde), puis une seule demande `/historical/tawes-v1-10min` des 4 dernières heures pour toutes les stations retenues (6 demandes par heure ; limite 240).
- Retenues : stations actives à 800 m et plus, ou en Vorarlberg, Tirol, Salzburg ou Kärnten.
- Vent `FF` et rafale `FFX` publiés en m/s, convertis en km/h. `SCHNEE` négatif (-1 observé le 27/12) : la fiche `tawes-v1-10min` n’en dit rien ; la fiche `klima-v2-1d` écrit « -1=kein Schnee », mais c’est un autre jeu, donc le sens n’est pas vérifiable pour TAWES (fiches lues le 27/12). Traité comme un relevé négatif (règle commune).
- Coupure : `NEXT_PUBLIC_GEOSPHERE_URL=off`.
- Limites : données brutes (« Rohdaten ») ; une station qui n’a rien transmis depuis 4 h disparaît de la liste.

## Province de Bolzano

- `/api/neige/it-bz`. `geoservices.buergernetz.bz.it/services/meteo/v1` retenu plutôt que `api-weather.services.siag.it` : valeurs numériques, une heure par capteur, altitude et position en degrés.
- `/sensors` toutes les 10 minutes au plus, `/stations` une fois par jour. `WG` et `WG.BOE` en m/s, convertis. Heures « CET » ou « CEST ».
- Nom affiché : allemand, suivi de l’italien quand il diffère.
- Coupure : `NEXT_PUBLIC_BOLZANO_METEO_URL=off`.

## Arpa Piemonte

- `/api/neige/it-pie` : `pie_neve` (7 derniers jours, on garde le dernier relevé non vide) toutes les 10 minutes au plus, `pie_anag` une fois par jour.
- Relevé quotidien affiché « Relevé quotidien du … à 8 h, heure italienne ». Jours comptés au calendrier `Europe/Rome` : rien de plus pour le jour même, « Relevé d’hier. », « Relevé d’avant-hier. » (avant 8 h seulement) ; jamais « ancien » ; valeur retirée après 48 h.
- Air et vent : `/data_pie` les donne station par station ; non repris, le relais se limite au jeu validé de neige.
- Coupure : `NEXT_PUBLIC_PIEMONTE_METEO_URL=off`.

## Meteotrentino

- Le service répond une station à la fois et la liste ne dit pas qui mesure la neige. Liste figée de 32 stations (`donnees/trentino-stations.json`), établie en lisant une fois les 112 stations actives le 27/12/2026.
- Le navigateur choisit dans cette liste les 3 stations les plus proches (40 km) et envoie leurs codes à `/api/neige/it-tn` (3 au plus, refusés hors liste), puis affiche 2 stations de neige au plus, les muettes depuis plus de 48 h en dernier. Aucun appel quand le point est loin. Comme pour le SLF, les codes disent à peu près le secteur.
- Chaque station lue est gardée 10 minutes. Vent en m/s converti en km/h.
- Coupure : `NEXT_PUBLIC_METEOTRENTINO_URL=off`.
- Limite : une station à neige apparue après le 27/12 n’est pas vue.

## Non branchées

Vénétie (ARPAV) et Vallée d’Aoste : aucune interface lisible trouvée (recherche du 27/12, section 4).

## Essai réel des relais (27/12/2026, vers 11 h 20 UTC, serveur local)

| Relais | Stations | Avec neige | Réponse (gzip) | Mesure la plus récente (UTC) |
|---|---|---|---|---|
| `at-geosphere` | 150 | 84 | 28,5 Ko (5,7 Ko) | 11 h 20 |
| `it-bz` | 97 | 26 | 18,8 Ko (4,6 Ko) | 11 h 10 |
| `it-pie` | 76 | 76 | 13,2 Ko (2,2 Ko) | 7 h 00 (relevé de 8 h) |
| `it-tn` (3 codes) | 3 | 3 | 0,6 Ko | 11 h 15 |

**Reste** : essai sur un vrai téléphone. La garde de 10 minutes est par instance du serveur : sur un hébergement à plusieurs instances, le nombre de demandes à un service se multiplie d’autant.

## Couverture (relecture du 27/12/2026)

Une boîte de latitude et de longitude par réseau (`logique/station-coverage.ts`), tirée des positions lues le 27/12/2026. Le navigateur n’interroge un relais, ne l’annonce et ne cite sa source que si le point est à moins de 40 km de la boîte : une panne en Italie ne s’annonce pas en France. Une station ouverte hors de sa boîte ne serait pas vue avant sa mise à jour. Avant la demande, un seul paragraphe dit ce que le navigateur lit.
