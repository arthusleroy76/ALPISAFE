# Santé des sources (vague 3, lot G)

Code du 27/12/2026, branche `meteo/sante-des-sources`.

## Besoin

Rien ne disait si une source relayée répond. La réponse tient dans la page `/fr/sources`, section « État des sources relayées », sans nouvelle page, sans stockage, sans tâche planifiée, sans nouvelle adresse extérieure ni dépendance.

## Fonctionnement

- `GET /api/sources/etat` appelle, dans le serveur qui répond, la lecture la moins coûteuse de chaque relais allumé, sans paramètre de visiteur. Elle passe par les gardes des relais.
- Les vérifications partent en parallèle, chacune bornée à 8 s. Un rejet ou un délai dépassé devient « n'a pas répondu ».
- La réponse entière est gardée 60 s.
- Réponse : `checkedAt` et, par source, `id`, `state` (`ok`, `failed`, `off`, `untested`) et `receivedAt` quand le relais le donne. Aucune adresse, clé, erreur ni en-tête du service. En-têtes `cache-control: no-store` et `x-robots-tag: noindex`.
- « Aucun bulletin » (Météo-France hors saison) compte comme une réponse. Sans heure de réception, l'écran dit « a répondu », sans heure.
- Le Trentin garde chaque station dix minutes : sa réponse porte l'heure de la plus ancienne lecture rendue.
- À l'écran : bouton « Tester les sources maintenant ». La liste et ses textes sont chargés à ce moment. Le résumé reçoit le focus. Un échec prend le fond d'avertissement, aucune autre couleur.

## Ce qu'un test demande

| Source | Lecture demandée | Appels au service par test | Garde du relais | Pourquoi non testée |
|---|---|---|---|---|
| SLF, bulletin | bulletin entier | 1 | 10 min | |
| SLF, mesures de neige | liste des stations | 1 | 1 h | |
| Tyrol | fichier du Land | 1 | 10 min | |
| GeoSphere Austria | annuaire puis mesures | 2 à froid, 1 ensuite | 24 h et 10 min | |
| Haut-Adige | annuaire puis capteurs | 2 à froid, 1 ensuite | 24 h et 10 min | |
| Piémont | annuaire puis relevés | 2 à froid, 1 ensuite | 24 h et 10 min | |
| Trentin | station fixe `T0103` (Passo Rolle) | 1 | 10 min | |
| Météo-France, postes nivo | fichier de l'année | 1 (2 au passage d'année) | 1 h | |
| avalanche.report, bulletin | fichier de l'Euregio | 1 | 10 min | |
| avalanche.report, signalées | région fixe `AT-07` | 1 | 30 min | |
| AINEVA | région fixe `IT-21` | 1 | 10 min | |
| Lauegi | bulletin du Val d'Aran | 1 | 10 min | |
| Météo-France, bulletin | massif fixe 3 (Mont-Blanc) | 1 | 10 min | |
| Windy Webcams | rien | 0 | | la clé a un quota, chaque demande l'entame |

« 0 appel » quand la garde est encore valable. Un échec n'est retenu qu'une minute, comme pour les lectures ordinaires : une source en panne reçoit au plus un essai par minute et par serveur.

## Sources à quota

Règle : une source est testée quand la garde de son relais borne les appels loin sous le quota écrit. Elle n'est pas testée quand chaque appel entame un quota compté. Les chiffres valent par serveur, lectures ordinaires et tests confondus, puisqu'ils partagent la même garde.

| Source | Quota écrit | Au plus, avec la garde | Pendant une panne | Testée |
|---|---|---|---|---|
| Météo-France, bulletin (massif demandé par le test) | 100 requêtes par minute (`docs/sources-et-licences.md`, lu le 24/12/2026) | 6 par heure | 60 par heure | oui |
| GeoSphere Austria | 5 par seconde et 240 par heure (`geosphere-server.ts`) | 6 par heure, plus l'annuaire une fois par jour | 60 par heure | oui |
| Windy Webcams | quota de la clé, chaque demande compte | | | non |

Les autres sources n'ont pas de quota chiffré dans `docs/sources-et-licences.md`.

## Limites

- L'état est celui vu par un seul serveur. Un autre serveur a ses propres gardes.
- Une lecture encore gardée (10 min à 1 h) compte comme une réponse, même si le service est tombé depuis.
- Pas d'historique, pas d'alerte.
- Les sources lues par le navigateur (Open-Meteo, DWD, EUMETSAT, NASA GIBS, RainViewer, MétéoSuisse) ne sont pas vues : la liste dit seulement si elles sont allumées.
- Une réponse ne dit rien de la date du contenu : un fichier ancien mais lisible compte comme une réponse.
- Une seule lecture par source : ni les mesures par station du SLF, ni les relevés à la main, ni les autres stations du Trentin, régions AINEVA ou massifs.
- Le test coupe à 8 s alors que les bulletins attendent 15 s, les postes nivo 12 s, et que certains relais font deux appels de suite : un service lent peut être dit sans réponse ici et répondre à une lecture ordinaire.
- Repéré le 27/12/2026, non corrigé dans ce lot : `src/shared/providers/index.ts` utilise `NEXT_PUBLIC_SLF_SNOW_URL`, `NEXT_PUBLIC_MF_NIVO_URL`, `NEXT_PUBLIC_APICARTO_URL` et `NEXT_PUBLIC_SWISS_ZONES_URL` sans les recevoir de `process.env`. Ces quatre sources ne peuvent donc être ni éteintes ni redirigées par la configuration, et l'état « éteinte » ne peut pas sortir pour les mesures du SLF ni pour les postes nivo. Déjà vrai sur `main`.
- Les relais des itinéraires (camptocamp, Skitour), d'OpenStreetMap et des cours d'eau ne sont pas testés ; la section le dit.
- Le texte de limite prévu disait « dix minutes » ; la liste du SLF et les postes nivo sont gardés une heure, le texte le précise.

## Amélioration possible, non codée

Les relais anciens (bulletins, BRA, incidents, neige, nivo, webcams) ont chacun leur garde ; `keepAnswer` pourrait les remplacer.
