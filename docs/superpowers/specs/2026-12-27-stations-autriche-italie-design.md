# Stations d’Autriche et d’Italie du Nord (27/12/2026)

Ajout au bloc « Neige au sol et mesures de stations ». Pas de nouvel écran. Recherche : `2026-12-27-sources-meteo-modeles.md`, sections 3 et 4. Licences et quotas : `docs/sources-et-licences.md`.

## Règles communes

- Un relais par source, sans paramètre de position : le navigateur choisit les stations proches.
- Réponse gardée 10 minutes côté serveur (1 minute après un échec).
- Deux stations de neige puis deux stations de vent sans neige au plus, 40 km au plus ; loin au-delà de 15 km, ancienne au-delà de 3 h, valeurs retirées au-delà de 48 h.
- Toutes les valeurs d’une station portent l’heure de sa mesure la plus récente ; un capteur en retard de plus d’une heure sur elle n’est pas repris.
- Valeur absente : « non fourni ». Aucune interpolation, aucun champ calculé, aucune déduction.
- Une source en panne est nommée et n’efface pas les autres.

## GeoSphere Austria (TAWES)

- `/api/neige/at-geosphere`. Liste par `/current/tawes-v1-10min/metadata` (24 h de garde), puis une seule demande `/historical/tawes-v1-10min` des 4 dernières heures pour toutes les stations retenues (6 demandes par heure ; limite 240).
- Retenues : stations actives à 800 m et plus, ou en Vorarlberg, Tirol, Salzburg ou Kärnten.
- Vent `FF` et rafale `FFX` publiés en m/s, convertis en km/h. `SCHNEE` négatif (-1 observé le 27/12, sens non documenté sur la page du jeu) : « non fourni ».
- Coupure : `NEXT_PUBLIC_GEOSPHERE_URL=off`.
- Limites : données brutes (« Rohdaten ») ; une station qui n’a rien transmis depuis 4 h disparaît de la liste.

## Province de Bolzano

- `/api/neige/it-bz`. `geoservices.buergernetz.bz.it/services/meteo/v1` retenu plutôt que `api-weather.services.siag.it` : valeurs numériques, une heure par capteur, altitude et position en degrés.
- `/sensors` toutes les 10 minutes au plus, `/stations` une fois par jour. `WG` et `WG.BOE` en m/s, convertis. Heures « CET » ou « CEST ».
- Nom affiché : allemand, suivi de l’italien quand il diffère.
- Coupure : `NEXT_PUBLIC_BOLZANO_METEO_URL=off`.

## Arpa Piemonte

- `/api/neige/it-pie` : `pie_neve` (7 derniers jours, on garde le dernier relevé non vide) toutes les 10 minutes au plus, `pie_anag` une fois par jour.
- Relevé quotidien affiché « Relevé quotidien du … à 8 h, heure italienne » : pas de signalement « ancien » après 3 h, valeur retirée après 48 h.
- Air et vent : `/data_pie` les donne station par station ; non repris, le relais se limite au jeu validé de neige.
- Coupure : `NEXT_PUBLIC_PIEMONTE_METEO_URL=off`.
