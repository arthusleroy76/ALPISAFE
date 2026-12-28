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
- Deux enregistrements d'une même situation, même route et mêmes jours, ne font qu'un événement.
- La nature se lit aussi dans le texte : fermetures d'hiver de Bolzano codées en simple gêne ou alternat, coupures de Bison Futé codées « mesure de circulation ».
- Annonces « aucune limitation » non relayées : elles se liraient comme un feu vert.
- BD TOPO : routes seulement, péages écartés, une ligne par numéro de route et période, texte libre repris tel quel quand sa forme n'est pas reconnue.
- Liste vide : « Ça ne veut pas dire que la route est ouverte ». Une source en panne n'efface pas les autres.

## Limites

- Ni autoroutes concédées, ni la plupart des routes départementales et communales.
- Fermetures saisonnières sans date le plus souvent ; des routes qui ferment l'hiver n'ont aucune mention.
- Bolzano : ni numéro de route ni commune dans les champs ; des restrictions permanentes anciennes et des pistes cyclables figurent dans le flux, avec leur date.
- Aucun événement posé sur la carte.
