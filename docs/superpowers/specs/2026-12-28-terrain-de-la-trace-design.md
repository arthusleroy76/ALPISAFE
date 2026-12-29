# Le terrain de ta trace (lot 65, 28/12/2026)

Dans « Préparer », étape Conditions, quand la sortie a une trace : dire en clair ce qu'elle traverse. Sous la trace seulement, à la demande, sans verdict ni score.

## Portions raides

- Seuil : 30°, constante `STEEP_SLOPE`. Avis `mountain-expert` du 28/12/2026 : SLF, « Caution Avalanches! » (2022), une plaque demande 30° ou plus, la partie la plus raide se lit sur environ 20 m × 20 m.
- Lecture : un point tous les 20 m au plus (les points du fichier sont gardés), `terrainAt` sur les tuiles Mapterhorn au zoom 12, pixel d'environ 13 m à 45° de latitude, plus fin que le pas. Au-delà de 120 km de trace, le pas s'élargit pour rester sous 6 000 intervalles ; l'écran dit le pas utilisé. `stepFor` ne change pas pour les autres écrans. Au-delà de 24 tuiles (`MAX_TILES`), rien n'est lu et l'écran le dit.
- Longueur minimale d'une portion : choix d'ingénierie, un point retenu suffit. Chaque portion est élargie d'un demi-pas de chaque côté, sans sortir de son segment : un point isolé a un début et une fin distincts (environ 20 m). Rien n'est écarté, pour que « aucun point à 30° ou plus » reste exact.
- La pente est lue sur environ 30 m (15 m de chaque côté) : un ressaut plus court est lissé, et l'écran le dit. Le relief n'est pas assez fin pour prétendre à 20 m.
- Le long de la trace, tout s'écrit en kilomètres (« km 0,35 à 0,38 ») ; les longueurs totales en mètres ou kilomètres.
- Fusion : un trou plus court que deux pas réunit deux portions, jamais à travers un relief non lu ni d'un segment à l'autre.
- Affiché : nombre, longueur totale à 30° ou plus (sans les trous fusionnés), km, altitudes à 10 m près, pente la plus forte lue au degré, orientations. Les dix plus raides d'emblée, les autres dépliables ; 100 au plus sont gardées, le reste est compté.
- Sous les chiffres, toute l'année : « Les pentes au-dessus et autour ne sont pas comptées. Une avalanche peut venir de plus haut. »
- Relief manquant : la longueur non lue est dite avant les chiffres, et « aucun point » ne vaut alors que pour la partie lue.

## Glaciers

- France : BD TOPO « Glacier, névé » (`sources-et-licences.md`), écrit « contour de glacier ou de névé ». Suisse : GLAMOS 2023. Haut-Adige : 2016 et 2017. Les deux derniers sont simplifiés à 25 m, et l'écran le dit.
- Une ligne par glacier (passages et longueur totale) ; les contours sans nom de même source et même année sur une seule ligne.
- La source suit le pays de chaque point, pas le rectangle d'un fichier. « Non disponibles » : aucune source n'est lue pour ce point. Une source lue mais un pays non lu à moins de 2 km : « Près de la frontière : si ta trace passe en Italie, AlpiSafe n'y lit pas les contours de glacier. »
- « Aucun contour lu ne coupe la trace » seulement quand une source a répondu, en la nommant. Jamais « pas de glacier ». Panne, réponse coupée et hors zone sont dites à part.
- Crevasses, séracs, corniches : AlpiSafe ne les repère pas, et le dit.

## Bulletin

- Croisé à midi, heure de Paris, le jour de la sortie (choix d'ingénierie). Sans jour précis (ni date, ou seulement une période), aucun bulletin n'est demandé ; une date notée après la lecture demande de relire.
- Les portions non comparées sont dites : pas de bulletin valable reçu ou lu pour ce secteur, bulletin sans orientation, massif sans réponse, point hors massif ou relief manquant. La borne « limite de la forêt » non évaluée est signalée.
- SLF pour la Suisse, Euregio pour le Tyrol, le Haut-Adige, le Trentin et la Carinthie, Météo-France pour les massifs que la trace traverse, chacun avec le contour de son massif. AINEVA et Val d'Aran ne sont pas croisés.
- Chaque bulletin est cité avec sa validité. Un bulletin qui ne couvre pas le jour est annoncé et ne sert pas.
- Seules les portions qui correspondent sont listées. Aucune phrase ne dit qu'une portion est « hors des orientations », aucune règle « un degré plus bas ».
- Le croisement existant (carte, `BulletinCrossing`) garde son instant « maintenant ».

## Données gardées

`prep.relief`, facultatif, `SAVED_VERSION` inchangé, gardé brut et relu défensivement par `readRelief` là où il sert (le lecteur pèserait sur `/fr/carte/outils`, au plafond de son budget) : empreinte du fichier GPX, heure de début de lecture, résultats (ni géométrie ni coordonnées). 200 lignes au plus par liste ; le total est gardé et la coupe est dite. Une autre trace périme la lecture. Entre deux lectures, la plus ancienne n'écrase pas la plus récente. Le résultat est écrit tout de suite, sans le délai de saisie. Une lecture où rien n'a répondu n'efface pas la précédente.

Dans « Relire », une lecture en échec ou partielle (relief, contour, bulletin sans réponse ou illisible) va dans « À vérifier ».

## Ce qui part

Au clic : numéros de tuiles de relief, rectangle arrondi à 0,01° vers l'IGN, demandes de bulletins au relais d'AlpiSafe. Les contours suisses et du Haut-Adige sont des fichiers du site.
