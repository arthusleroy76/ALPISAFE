# Sortir de l'ancienne carte (29/12/2026)

L'ancienne carte (`/fr/carte/outils`) est sortie du menu. En y arrivant, la personne croit tomber sur une vieille version du site. Elle reste en ligne pour les anciens liens, les alertes et les sorties enregistrées. Plan validé par la personne le 29/12/2026.

## Les six lots

1. Recherche « Aller à » et page d'outil Refuges.
2. Profil sous la trace dans Préparer.
3. Parkings et transports dans Préparer, étape Organisation.
4. Radar et cartes animées sous `/fr/meteo/cartes`.
5. Pentes, bouton et légende sur la carte de Préparer ; `/fr/carte` reste nue.
6. Contours des glaciers dans la page Glaciers, puis sac pesé et déclaration DVA dans Organisation.

## Lot 1

- « Aller à » ne propose plus « Outils de la carte » ni « Lieux et couches ». « Itinéraires », « ski », « ski de rando » et « raquettes » mènent à `/fr/preparer`. « Parking », « pentes », « radar », « 3D », « calques », « tracer » et « dessiner » ne donnent aucun résultat tant que leur écran n'existe pas (lots 3 à 5).
- `/fr/outils/refuges` mène à `/fr/refuges` et décrit ce catalogue (OpenStreetMap, fiches d'organismes publics). La note dans la sortie, les commentaires de refuges.info, la recherche le long de la trace et la fiche imprimable n'existent que dans l'ancienne carte : ils sortent du texte.
- Catalogue éteint (`NEXT_PUBLIC_CATALOGUE_ENABLED=false`) : la page garde l'ancien texte et ses liens vers l'ancienne carte, seule voie restante.

## Lot 2

- Sous la trace jointe, à l'étape Lieu et date : distance, montée, descente (calculées), point haut (« du fichier » ou « du relief »), nombre de points et de segments, seuil du dénivelé, avertissements du fichier. Une altitude absente s'écrit « Inconnue » et aucun profil n'est dessiné. Une trace gardée devenue illisible est dite.
- Profil lié à la carte de la page : au doigt, à la souris et au clavier sur le profil, et par un appui sur la trace. Cet appui ne propose pas « Prendre ce point ». Sans altitude, l'appui sur la carte garde son comportement d'avant.
- Ordinateur et tablette (768 px et plus) : le profil est dans le bandeau, sous les chiffres. Téléphone : il suit la carte, pour que le point choisi reste visible.
- Le code des chiffres et du profil (`TrackBlock`) se charge quand une trace existe.
- Les chiffres et les avertissements sont communs avec l'ancienne carte (`TrackFigures`), dont l'affichage ne change pas.
- `/fr/outils/gpx` mène à `/fr/preparer` par un seul bouton et ne décrit que ce que fait Préparer. Variante, horaire estimé, météo aux heures de passage, « Ce qui a changé » près des glaciers et pente la plus forte sur 100 m sortent du texte.
- « Aller à » : « profil » et « dénivelé » mènent aussi à `/fr/preparer`.
- Hors lot : comparaison au relief, variante, croisement avec le bulletin, altitudes à ajouter sur un tracé sans altitude.

### Corrections après relecture (29/12)

- Un appui sur la trace retire « Prendre ce point » et son repère, posés par un appui hors trace.
- Le profil n'est recalculé que si la trace ou la largeur change.
- Au clavier, flèches et Page haut/bas avancent ou reculent d'au moins un point, ici et dans l'ancienne carte. Sans point choisi, le relevé dit « Choisis un point sur le profil. ».
- Tant que le code du profil n'est pas à l'écran, un appui sur la trace propose le lieu, comme ailleurs sur la carte. Son échec de chargement ne dit pas que recharger ferme la trace : elle est enregistrée.
- Comptes allumés, `/fr/outils/gpx` dit que « Garder aussi dans mon compte » copie la sortie et sa trace chez Supabase, et ne reprend plus « AlpiSafe ne l'envoie nulle part ». **Reste** : les pages d'outils météo, sac et refuges, et le bas de l'ancienne carte, reprennent encore cette phrase.

## Lot 5

- Un bouton « Pentes » sur la carte de l'étape Lieu et date, éteint à l'arrivée : aucune image de pente ni calcul avant qu'on le touche. L'état reste tant que la page reste en mémoire ; il n'est pas enregistré.
- Une seule couche à la fois, choisie d'après le centre de la carte (`carte/logique/slopes-choice.ts`). En France (contour simplifié, le même que pour le choix du fond) : la carte des pentes de l'IGN, dès le zoom 10,5. Ailleurs : la pente calculée sur le relief, dès le zoom 12. Source IGN ou relief coupée : l'autre est montrée. L'ancienne carte n'avait pas de règle : deux cases, l'IGN par-dessus quand les deux sont cochées.
- À la frontière, le choix suit le centre : une partie de l'écran peut rester sans couleur côté étranger. « France seulement » est dans les limites de la légende.
- Pas de repli automatique sur le calcul quand une image de l'IGN échoue : la panne est dite avec « Recharger les pentes ». Une couche qui change seule de finesse serait moins lisible.
- Sur la carte : le message (zoom, zone, image en échec) ou la clé en degrés. La phrase « Sans couleur : moins de 30°… » n'est affichée que quand les couleurs sont là. Source et limites dans un bloc repliable, avec les légendes de l'ancienne carte ; la ligne « quand la carte de l'IGN est aussi allumée » n'y est pas reprise.
- Ordinateur et tablette : tout est sur la carte, à côté du bandeau. Téléphone : la clé sur la carte, le reste dessous.
- L'échec d'une image est oublié quand la couche ou le lieu change et quand la carte est reconstruite (retour sur la page).
- Le code des légendes (`SlopesInfo`) se charge au premier allumage.
- `MapCanvas` signale désormais aussi les échecs de la pente calculée ; l'ancienne carte n'affiche rien de plus.

À faire relire par `mountain-expert` (textes repris, non modifiés) : la légende de l'IGN « Sans couleur : moins de 30°, ou rien de calculé à cet endroit » ne dit pas « hors de France » ; « Une pente, pas un danger d'avalanche » ne dit pas sur la carte qu'une zone sans couleur n'est pas sans risque (la phrase est dans le bloc replié).
