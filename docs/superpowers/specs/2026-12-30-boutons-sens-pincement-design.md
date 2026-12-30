# Boutons : couleur selon le sens et resserrement sur le pointeur (30/12/2026)

## Demande de la personne
Vert pour les validations et tout le positif, rouge pour les annulations et tout le négatif, orange pour les situations moyennes. Et, d'après une vidéo de référence, des boutons qui se resserrent sur le curseur de la souris.

## Ce que montre la vidéo
Relevé image par image (30 images par seconde) :
- **survol** : le haut et le bas de la pilule gonflent ensemble de 4 à 5 % de la hauteur, à l'abscisse du pointeur ;
- **appui** : le haut et le bas se pincent de 11 à 14 % chacun, à l'abscisse du pointeur, en 100 à 150 ms, et restent pincés tant qu'on appuie ;
- **relâchement** : une petite onde part du pointeur vers les bouts et s'éteint en un tiers de seconde environ.

Rien ne dépasse vers le pointeur : la pointe étirée du 29/12/2026 disparaît, avec son suivi hors du bouton.

## Décidé pour le mouvement
- `contour-liquide.ts` calcule un point tous les 5 px environ. Trois grandeurs : `gonfle`, `serre` et `onde`. Seule l'abscisse du pointeur compte.
- Le pincement ne dépasse pas 6,5 px, pour ne pas toucher un libellé sur deux lignes.
- Il remplace l'écrasement à 0,96, qui reste au doigt et au clavier.

## Sans surbrillance
Demande de la personne en cours de lot : la lueur sous le curseur, le halo autour du bouton et le voile plus dense au survol sont retirés. Le jeton `halo` des tons disparaît, et le script ne suit plus que l'abscisse du pointeur. Le focus au clavier garde son anneau et son voile dense.

## Décidé pour les couleurs
- Règle et liste des actions : `docs/design-system.md`, section « Boutons ».
- `normal` (braise) devient `moyen` (orange). En thème sombre, le texte braise et le texte rouge étaient presque confondus. Un test vérifie maintenant l'écart entre les deux.
- L'ouverture d'une suppression (« Supprimer ») et son annulation (« Annuler ») sont toutes deux rouges, comme demandé. La confirmation se distingue par son aplat plein.
- « Ta décision » reste neutre : règle du projet, jamais de feu vert sur une sortie.

## Limites
- Essais dans Chromium simulé seulement, pas sur Safari, Firefox ni un vrai appareil.
- Une personne qui distingue mal le rouge et le vert se fie au libellé : la couleur n'apporte rien de plus que lui.
- L'accueil garde ses boutons.
