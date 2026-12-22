# Carte en fenêtre flottante (22/12/2026)

## Demande

Sur ordinateur, la carte doit être « encore plus petite et amovible ». Choix retenu : une fenêtre flottante posée sur le panneau.

## Comportement (à partir de 768 px ; le téléphone garde sa feuille du bas)

- État « latéral » devenu « flottant » : le panneau prend toute la largeur ; la carte (`.map-area`) est une fenêtre en bas à droite, environ 30 % × 45 % de la page, minimum 280×220 px, maximum 70 % × 80 %, bord 1 px à l'encre, ombre légère, au-dessus du panneau et sous l'en-tête.
- Déplacement : la barre de titre « Carte » (44 px) est un bouton « Déplacer la carte », glissable à la souris et au doigt (événements de pointeur, capture), ou aux flèches (24 px, Maj 96 px). La fenêtre reste entièrement dans l'écran, sous l'en-tête.
- Redimensionnement : bouton « Redimensionner la carte » en haut à gauche (zone de 44 px, repère de 24 px). Le coin bas droit reste en place : s'éloigner du coin agrandit. Flèches gauche et haut agrandissent, droite et bas réduisent (Maj : 96 px). MapLibre se redimensionne seul (observateur de taille du conteneur), la carte n'est jamais démontée ; centre et zoom sont gardés.
- Mémoire : `alpisafe:carte`, champ `float` `{x, y, w, h}` en pixels, écrit au relâchement du glissé ou à chaque appui de flèche. Relu au chargement et ramené dans l'écran à chaque mesure (la valeur mémorisée n'est pas réécrite quand l'écran rétrécit : elle revient si l'écran regrandit). Sans valeur : position et taille par défaut.
- Agrandie (panneau fermé) et masquée : inchangées, mêmes boutons, même rendu du focus (le focus suit le bouton « Agrandir » même quand il change de place).
- Commandes de la carte : tout est dans la fenêtre. « Agrandir » et « Masquer » passent dans la barre de titre (textes courts « Agrandir », « Masquer », noms accessibles inchangés). Sous 560 px de hauteur de fenêtre, rotation, inclinaison, nord et recentrage se replient ; sous 300 px de hauteur, zoom en ligne ; sous 300 px de largeur, le repère de centre disparaît ; avec une couche météo animée, la barre de temps garde la place et la clé d'état et le zoom se replient sous 480 px de hauteur. Le panneau d'état défile plutôt que de déborder.
- Mouvement réduit : aucune animation de déplacement ni de taille (le glissé est direct, aucune transition).
- Limite connue : la fenêtre couvre une partie du panneau (en bas à droite) ; on la déplace ou on la masque pour lire dessous.

## Retiré

La séparation réglable entre panneau et carte (`PanelResizer`, clé `alpisafe:panneau` pour la largeur, `--panel-user`) : elle n'a plus de sens quand le panneau est pleine largeur. La hauteur de la feuille du bas sur téléphone reste.

## Fichiers

`src/domain/map/float-window.ts` (géométrie pure, testée), `src/components/map/useFloatWindow.ts` (glissé, flèches, mesure), `MapExplorer.tsx`, `src/lib/preferences.ts`, `globals.css` (bloc de mise en page de la carte), `fr.ts` (`mapSize.*`).

## Essais

`tests/unit/float-window.test.ts`, `tests/unit/preferences.test.ts`, `tests/e2e/carte-etats.spec.ts` (largeur du panneau, fenêtre en bas à droite, aucun chevauchement dans la fenêtre à 1280×800, 1024×768 et 768×1024, glissé, clavier, redimensionnement, écran qui rétrécit, rechargement, mouvement réduit, canvas jamais démonté).
