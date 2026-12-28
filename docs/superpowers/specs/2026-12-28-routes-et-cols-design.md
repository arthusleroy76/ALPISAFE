# Routes et cols près du départ (lot 26, 28/12/2026)

## Besoin

L'accès est cherché à chaque sortie. AlpiSafe montre ce que des gestionnaires ont publié près du départ. Il ne dit jamais qu'une route est ouverte.

## Où

Onglet Sortie, sous « Parkings près du départ » : ligne repliée « Routes et cols », affichée quand une trace est chargée. Le titre court tient sous le plafond de mots du panneau (`panneau.spec.ts`, 120). Le composant `RoutesSection` reçoit un point, pour que la synthèse (lot 30) puisse le reprendre.

## Sources et envoi

Voir `sources-et-licences.md`, « Routes et cols ». Seules les sources du secteur sont demandées.

| Secteur du départ | Sources | Ce qui part |
|---|---|---|
| France, ou à moins de 30 km | Bison Futé, BD TOPO | Rien à AlpiSafe (le relais `/api/routes/bison` n'a aucun paramètre) ; à l'IGN, un rectangle arrondi à 0,01° |
| Province de Bolzano et abords | Open Data Hub | Aucun point : toutes les annonces en cours sont lues, filtrées sur l'appareil |
| Ailleurs | aucune | Rien ; l'écran le dit |

## Règles

- Rayon de 30 km à vol d'oiseau : choix d'AlpiSafe, écrit à l'écran.
- Événements finis écartés ; ceux à venir marqués « Prévu » ; tri par distance ; 10 affichés, les autres à un clic.
- Fichier Bison Futé : cache serveur de 15 min ; « ancien » après 2 h ; liste cachée après 6 h. Choix d'AlpiSafe, non sourcés (avis `mountain-expert` du 28/12/2026).
- Deux enregistrements d'une même situation, même route et mêmes jours, ne font qu'un événement ; chaque texte différent reste, un texte contenu dans un autre ne se répète pas.
- Un enregistrement que l'émetteur déclare terminé ou annulé (`lifeCycleManagement`) est écarté, même sans date de fin.
- Texte d'émetteur gardé jusqu'à 1 500 caractères, puis coupé au mot avec « … (texte coupé) ».
- « La date de réouverture est prévisionnelle » seulement quand une date de fin est publiée.
- Après la lecture, une zone d'état résume chaque source : nombre, liste vide avec sa réserve, fichier ancien ou caché, panne. Elle seule annonce une panne : le message du bloc n'est pas une seconde alerte.
- La nature se lit aussi dans le texte : coupures de Bison Futé codées « mesure de circulation ». À Bolzano, « Fermeture hivernale » et « Fermeture de nuit » exigent l'étiquette `closure` ou `mountain-pass` ; sinon le texte est un bulletin de plusieurs cols (« État de plusieurs cols »), gardé entier.
- Bolzano : date écrite « Modifié le » ; annonces commençant par une piste cyclable non reprises, et l'écran le dit ; une annonce sans fin, commencée il y a plus d'un an et qui n'est pas une fermeture (nature, bulletin de plusieurs cols ou mot du texte), passe en fin de liste ; doublons reconnus au texte, au lieu, au début et à la fin.
- Annonces « aucune limitation » non relayées : elles se liraient comme un feu vert.
- BD TOPO : routes seulement, péages écartés, une ligne par numéro de route et période, texte libre repris tel quel quand sa forme n'est pas reconnue. Les codes en `H…` et `J…` sont écrits tels quels avec « (code de l'IGN) » ; le champ `activite` (« sauf riverains ») suit la période.
- Liens : Bison Futé en France ; un site départemental (Savoie, Haute-Savoie, Isère, Hautes-Alpes) seulement si le départ est dans son rectangle ou à moins de 30 km ; partout en France, la phrase « cherche son site d'information routière », car un voisin relié ne couvre pas le département du départ ; province de Bolzano ; cols du TCS en Suisse.
- Liste vide : « Ça ne veut pas dire que la route est ouverte ». Une source en panne n'efface pas les autres.

## Limites

- Ni autoroutes concédées, ni la plupart des routes départementales et communales.
- Fermetures saisonnières sans date le plus souvent ; des routes qui ferment l'hiver n'ont aucune mention.
- Bolzano : ni numéro de route ni commune dans les champs ; des restrictions permanentes anciennes figurent dans le flux, avec leur date, ainsi que quelques annonces sur des trains ou des rues de ville.
- Aucun événement posé sur la carte.
