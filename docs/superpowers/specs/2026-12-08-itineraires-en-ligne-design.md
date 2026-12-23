# Itinéraires trouvés en ligne : camptocamp et OpenStreetMap

Date : 8 décembre 2026. Statut : conception, en attente d'accord. Rien n'est construit.

## Pourquoi

La demande, mot pour mot : « ajouter toutes les traces trouvables sur internet de rando et alpinisme en prenant le soin de toujours garder la sécurité en tête ».

Le but est de les charger sur la carte et de les préparer comme ma trace. Aujourd'hui, une trace n'entre dans AlpiSafe que par un fichier GPX, par un tracé à la main ou par la boucle fictive. Il faut donc déjà avoir trouvé la trace ailleurs.

Les deux sources ont été choisies le 8 décembre :

- **camptocamp.org** : itinéraires d'alpinisme, de rando, de ski et d'escalade ;
- **OpenStreetMap** : sentiers balisés (relations `route=hiking`).

« Toutes les traces d'internet » ne veut pas dire tout aspirer. Seules les sources dont la licence permet la réutilisation entrent. Les autres (Wikiloc, Visorando, Komoot, AllTrails…) ont des conditions fermées ou non vérifiées et sont écartées.

## Ce que la personne fait

1. Dans l'onglet **Explorer**, une nouvelle section **« Itinéraires en ligne »** se place sous les refuges. Elle propose un bouton : « Chercher les itinéraires autour du centre de la carte ». Rien ne part sur le réseau avant ce geste.
2. Une liste unique s'affiche, triée par distance au centre de la carte. Chaque ligne donne :
   - le nom ;
   - la source (camptocamp ou OpenStreetMap) ;
   - les activités ;
   - la cotation telle que la source l'écrit, ou « non coté » ;
   - le dénivelé positif ou l'altitude la plus haute quand la source les donne ;
   - « sans tracé » quand la source n'a pas de géométrie détaillée.
3. Toucher une ligne ouvre une **fiche**, sur le modèle de la fiche d'un refuge :
   - les faits ci-dessus et la date de dernière modification de la fiche source ;
   - l'avertissement de sécurité (voir plus bas) ;
   - un lien vers la page d'origine ;
   - pour camptocamp, deux liens de plus : « Sorties récentes » et « Récits d'incident », qui ouvrent camptocamp. Ces contenus n'y sont pas recopiés (licence NC-ND).
4. Toujours dans la fiche :
   - **« Voir sur la carte »** dessine le tracé en aperçu, sans toucher à la trace ouverte, et cadre la carte dessus.
   - **« Préparer cette sortie »** le charge comme une trace importée : onglet Trace, statistiques, profil, puis le bouton « Préparer » habituel, avec ses étapes, sa checklist et sa fiche imprimable.
   - Quand une trace est déjà ouverte, deux boutons remplacent celui-ci : **« Remplacer ma trace »** et **« En variante »**. Le second passe par le mécanisme de variante qui existe déjà.
   - *Mon appel* : « Remplacer ma trace » se comporte comme l'import d'un fichier, qui repart d'une préparation vide. Le bouton le dit avant le geste : « la préparation en cours repart de zéro ; « En variante » la garde ». Cela évite que des points de passage ou des refuges d'une autre trace restent accrochés.
5. *Mon appel* : un **filtre d'activité** est placé au-dessus du bouton de recherche. Il est réglé sur l'activité de la sortie si elle est choisie, sinon sur « toutes ». Les activités sont les cinq d'AlpiSafe, et chacune correspond à des activités camptocamp :
   - randonnée : `hiking`, `snowshoeing` ;
   - alpinisme : `mountain_climbing`, `snow_ice_mixed`, `ice_climbing` ;
   - ski : `skitouring` ;
   - escalade : `rock_climbing`, voies de plusieurs longueurs seulement (pas de voies d'une longueur en falaise) ;
   - via ferrata : `via_ferrata`.

   Les autres activités de camptocamp (VTT, parapente, cascade de glace seule, etc.) ne sont jamais cherchées. OpenStreetMap n'est interrogé que pour la randonnée ou pour « toutes ».

## La sécurité, règle par règle

- **Avertissement fixe** : « Tracé de contributeurs, approximatif, non vérifié par AlpiSafe. Il peut être ancien, faux, ou passer sur un terrain qui a changé (glacier, éboulement, sentier fermé). »
  - Il apparaît sur la fiche, dans l'onglet Trace tant que ce tracé est la trace principale, et sur la fiche imprimable.
  - Il ne se ferme pas.
- **Ce qui ne se dit jamais** : « sûr », « praticable », « recommandé » ou « ouvert », et rien en vert. La liste n'a pas de classement par qualité ou par popularité, seulement par distance.
- **Cotation** : recopiée telle quelle avec le nom de son échelle (par exemple « T3, échelle CAS », « AD », « 5c »). Quand la source n'en donne pas : « non coté ». AlpiSafe n'en déduit ni niveau ni couleur.
  - Toutes les cotations que camptocamp donne sont montrées, chacune avec son échelle : globale, libre, engagement, ski, T, via ferrata.
  - *Mon appel* : **aucun préremplissage**. La cotation de la sortie reste « saisie par toi », comme aujourd'hui. À l'étape Objectif, un rappel affiche « camptocamp indique : … » au-dessus des champs, et la personne recopie ce qu'elle retient.
    - Pourquoi : les échelles de camptocamp (Toponeige, Labande, engagement…) ne se rangent pas toutes dans celles d'AlpiSafe, et un préremplissage rendrait faux le texte « Saisie par toi ».
  - OpenStreetMap ne donne pas de cotation au niveau de l'itinéraire. Le `sac_scale` des chemins n'est pas agrégé en une note.
- **Date** : la date de dernière modification de la fiche source est toujours affichée. Si elle a plus de 5 ans, elle est signalée comme ancienne, avec le même seuil `OLD_AFTER_YEARS` que les cotations.
  - *Mon appel* : pour OpenStreetMap, c'est la date de la relation, avec un libellé qui dit ce qu'elle mesure : « liste des chemins modifiée le … (les chemins eux-mêmes peuvent l'avoir été depuis) ». Cela évite une requête par chemin.
- **Altitudes** : aucune des deux sources ne fournit d'altitude sur le tracé. Les géométries camptocamp observées sont en 2D. Au chargement, les altitudes viennent du relief (Mapterhorn, par l'échantillonneur `elevateFromRelief` déjà utilisé pour les tracés à la main) et portent la pastille « du relief ».
  - Si le relief échoue ou si la trace est trop étendue, elle se charge sans altitude, avec l'avertissement `no-elevation` existant.
- **Tracé incomplet** : un trou de plus de 20 m entre deux morceaux crée un nouveau segment. Le message « Tracé discontinu : vérifie sur la carte » s'affiche alors, et les morceaux ne sont jamais reliés en ligne droite.
- **Itinéraire « sans tracé »** : il est listé mais ne se charge pas. Seul le lien vers la source est proposé. Rien n'est inventé à partir des points de passage.

## Sources, licences, réseau

| | camptocamp | OpenStreetMap |
|---|---|---|
| Ce qu'on prend | Itinéraires (`/routes`) : faits courts et géométrie détaillée. Pas la description, pas les sorties, pas les récits, pas les images | Relations `route=hiking` et `route=foot` : nom, `ref`, réseau, distance déclarée, géométrie des chemins membres |
| Licence | Contenu collaboratif en CC BY-SA, coordonnées aussi en ODbL (article 106728, lu le 1er décembre). Sorties et récits en CC BY-NC-ND : **exclus**, liens seulement | ODbL |
| Conditions de l'API | **Aucune page de conditions trouvée** le 8 décembre (ni dans la doc `c2corg.github.io/v6_api`, ni par recherche). Le `robots.txt` ne vise que des robots d'indexation | Instances Overpass publiques : environ 10 000 requêtes par jour et 1 Go par jour et par utilisateur. Le manuel range parmi les usages problématiques « une appli pour plus que des cartographes qui s'appuie sur les instances publiques » |
| Chemin réseau | **Par le serveur** (`/api/itineraires/c2c`) : l'API refuse les en-têtes `Origin` étrangers (testé : `localhost:3201 not allowed`) | **Depuis le navigateur**, vers Overpass. Le quota s'applique par adresse IP : passer par le serveur Vercel ferait partager un même quota à tout le monde |
| Limites | Relais avec un User-Agent propre à AlpiSafe, 30 demandes par minute et par serveur (comme les webcams), réponses gardées 1 h en mémoire du serveur. 50 itinéraires au plus par recherche | Une requête pour la liste et une par fiche ouverte. Réponses gardées le temps de la page. 50 itinéraires au plus |
| Variable | `NEXT_PUBLIC_C2C_URL` (`off` coupe) | `NEXT_PUBLIC_OVERPASS_URL` (`off` coupe) |

Les deux sources sont à revoir **avant toute ouverture publique**, comme c'est déjà le cas pour Photon et Open-Meteo :

- **Overpass** : instance à soi ou fournisseur payant.
- **camptocamp** : écrire à l'association pour présenter l'usage et demander s'il existe des limites. Un brouillon de lettre sera ajouté à `docs/`, comme pour le CAS et la FFRandonnée.

**Attribution et partage à l'identique** :

- **Sur la fiche et dans l'onglet Trace** : « Itinéraire © contributeurs de camptocamp.org, CC BY-SA » avec lien, ou « © contributeurs OpenStreetMap, ODbL ».
- **Dans le GPX créé** : `<metadata>` porte le nom, un `<link>` vers l'original, un `<copyright>` avec l'auteur et la licence, la date de copie et l'avertissement dans `<desc>`. Le fichier exporté reste sous la licence de la source.
- **Après coup** : ces métadonnées sont relues par `parseGpx` et forment une nouvelle propriété facultative, `ParsedGpx.origin`.
  - *Mon appel* : seulement pour les fichiers écrits par AlpiSafe, reconnus à leur `creator="AlpiSafe"` et à un lien vers camptocamp.org ou openstreetmap.org. Un GPX venu d'ailleurs reste un fichier importé ordinaire, comme aujourd'hui. Une sortie enregistrée puis rouverte garde donc sa source, son avertissement et son attribution, sans changer le format d'enregistrement : le texte GPX y est déjà stocké.

## Comment c'est construit

- **Domaine** (`src/domain/routes/`), en fonctions pures testées :
  - lecture de la liste et de la fiche camptocamp ;
  - conversion EPSG:3857 vers WGS84 ;
  - lecture de la réponse Overpass ;
  - couture des chemins dans l'ordre des membres, avec un trou > 20 m qui ouvre un segment ;
  - découpe à la zone cherchée ;
  - fabrication du GPX avec ses métadonnées.
- **Zone cherchée** : un rectangle d'environ 10 km autour du centre de la carte, sur le modèle de `areaAroundCenter` des refuges. Une relation OpenStreetMap qui dépasse la zone (un GR, par exemple) n'est chargée que **sur la partie dans le rectangle élargi de 2 km**, avec la mention « seule la partie autour de la zone cherchée est chargée ».
- **Client** (`src/lib/routes.ts`) : même forme que `createRefuges` (un appel par zone ou par fiche, gardé le temps de la page, échecs non gardés).
- **Serveur** (`src/lib/routes-server.ts` et `src/app/api/itineraires/c2c/route.ts`) : même forme que le relais des webcams.
- **Interface** :
  - `RoutesSection.tsx` dans `PlacesPanel`, à côté de `RefugesSection` ;
  - l'aperçu est une couche de carte à part, en pointillés neutres, effacée à la fermeture de la fiche ;
  - le chargement passe par `loadGpx`, comme un fichier, puis par l'ajout d'altitudes du relief.
- **Tests d'abord** :
  - unitaires sur des réponses réelles, enregistrées en fixtures depuis les deux services ;
  - Playwright avec réseau simulé (`page.route`), sans appel réel.
  - Cas couverts : recherche, fiche, aperçu, chargement, avertissement présent partout, « sans tracé », tracé discontinu, échec réseau, service coupé.
- **Docs** : lignes dans `docs/sources-et-licences.md` ; point 9 de `docs/reste-a-faire.md` mis à jour ; page Sources du site.

## Pas dans ce projet

- Recopier les descriptions, les topos, les photos, les sorties ou les récits.
- Une couche « tous les itinéraires » chargée en permanence sur la carte.
- Une recherche lancée seule quand la carte bouge.
- Le hors ligne.
- D'autres sources.
- Une note de difficulté calculée par AlpiSafe.

## Ce qui ferait échouer le projet, même s'il marche

- Un itinéraire montré sans son avertissement ni sa source.
- Un mot ou une couleur qui laisse croire qu'il est sûr ou à jour.
- Un trou du tracé comblé en ligne droite.
- Une requête envoyée sans que la personne l'ait demandée.
- Un contenu NC-ND recopié.

## Laissé au constructeur

- La requête Overpass exacte.
- Les textes d'erreur.
- L'ordre des boutons dans la fiche.
- Le nombre de points au-delà duquel le tracé est simplifié pour l'affichage (le GPX garde tous les points, dans les limites `GPX_LIMITS`).
- Le découpage en commits.

## Conditions d’API de camptocamp (23/12/2026)

Publiées le 19/12/2026, relues le 23/12 (relevé dans `../../sources-et-licences.md`). La fiche nomme les contributeurs, lus dans l’historique déjà demandé (chaque nom une fois, versions masquées exclues, aucun appel en plus), lie le texte de la licence et porte le lien « Voir ou corriger sur camptocamp ». `User-Agent` du relais fixé à `AlpiSafe (+https://alpisafe.vercel.app)`.

## Instances Overpass de secours (22/12/2026)

Le relais `/api/osm` reçoit une liste ordonnée (`providers.routes.osm` : `url` puis `fallbacks`, réglable par `NEXT_PUBLIC_OVERPASS_URL`, adresses séparées par des virgules).

- Passage à la suivante sur refus, panne, délai dépassé, réponse illisible, hors délai d'Overpass ou liste vide sans date de données.
- Liste vide datée : une seconde instance est consultée (8 s au plus) ; des éléments l'emportent, sinon la zone est dite vide.
- Toutes surchargées (429, 502, 503, 504) : second tour après 2 s.
- 18 s par essai, 40 s au total.

Conditions de chaque instance : `docs/sources-et-licences.md`, section « Instances Overpass de secours ».
