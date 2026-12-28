# Restrictions d'accès : couches ajoutées à « Zones protégées » (lot 28, 28/12/2026)

Suite de `2026-12-22-zones-protegees-design.md`. Même bloc, même geste : au clic, sur la trace importée ou tracée. Licences et conditions : `docs/sources-et-licences.md`.

## Sources

Dix sources indépendantes, demandées seulement si le rectangle de la trace recoupe le rectangle large de leur pays : API Carto (réserves nationales, cœurs de parcs), quatre couches PatriNat de la Géoplateforme, zones de tranquillité, districts francs, avis de tir, Vorarlberg, Tyrol du Sud. Chacune répond, échoue ou reste hors rectangle pour son compte ; un échec nomme la couche et n'efface rien.

Envoyé : le rectangle arrondi à 0,01°. Pour le Vorarlberg, dont le service n'ouvre pas le CORS, le serveur d'AlpiSafe demande la couche entière (route `/api/zones/vorarlberg`, sans paramètre, gardée 24 h) : rien de la trace ne part.

## À l'écran

- Une fois, au-dessus de la liste : le contour est indicatif, l'arrêté et les panneaux font foi.
- Par zone : nom, type, lien officiel, bouton vers la carte. Statut, règle et période se lisent sans geste quand la source les donne ; source, date, précision et mentions « non fournie » sont repliés (« Détail et source »).
- Restent visibles : la période du Vorarlberg, recopiée telle quelle ; les jours de tir annoncés, le dernier jour publié pour la place, tous emplacements réunis (« Un jour non annoncé ne veut pas dire sans tir »), leur date de lecture et le téléphone.
- Liste vide : les couches qui ont répondu sont nommées, « Ça ne veut pas dire que l'accès est libre ».
- Limites communes : une fois, en bas (escalade, rapaces, battues, arrêtés, pays non couverts).

## Choix de lecture

- Avis de tir : un contour par emplacement, réunis par place de tir. Seuls les jours `kein_schiessen: false` sont annoncés ; des listes qui ne concordent pas ne donnent aucune date.
- Vorarlberg : « – » seulement entre deux dates jour.mois, sinon « ; ».
- Réserves biologiques de même nom : le code du site est affiché, sans dire « intégrale » ni « dirigée ».
- Envoi : les rectangles des pays sont larges, une trace part souvent aussi vers le service d'un autre pays, même loin de sa frontière (Berne et Zurich vers l'IGN, le Vorarlberg vers geo.admin.ch). La page des sources le dit.
- Districts francs : les périmètres de dégâts de gibier sont écartés.
- Vorarlberg : une couche vide est traitée comme une panne.
- Aucune traduction d'un type de protection en permission ou interdiction.

## Non fait

Contours dessinés sur la carte, filtre selon la date de la sortie, Tyrol, Salzbourg, Biodiv'Sports, fermetures de falaises, chasse, essai sur un vrai téléphone. Les textes d'écran reprennent les phrases de l'avis `mountain-expert` du 28/12/2026, sans relecture juridique.
