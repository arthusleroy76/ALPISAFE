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

## Fenêtre épurée (suite du 22/12/2026, branche `carte-trace/fenetre-epuree`)

Constat sur les captures : dans la fenêtre (432×375 à 1440×900), fond, 2D/3D, « Fond affiché », zoom, sources sur deux lignes, échelle et repère de centre ne laissaient voir que 49,5 % de la carte ; sur téléphone la carte prenait la moitié haute avec les mêmes commandes.

- Carte « petite » (`compact`) : la fenêtre sur ordinateur, ou le téléphone dont la feuille n'est pas en « peek ». Agrandie sur ordinateur et feuille repliée sur téléphone gardent toutes les commandes.
- Un bouton « Vue » (nom accessible « Fond de carte et vue 2D ou 3D », `aria-expanded`) ouvre un menu qui contient le fond de carte, 2D/3D, le rappel « Fond affiché » et la ligne « Centre … · zoom ». Dans la fenêtre il est dans la barre de titre ; sur téléphone il est en haut à gauche de la carte. Échap le ferme et rend le focus au bouton, un appui ailleurs le ferme. Ouvert, il défile plutôt que de déborder. Le repère de centre reste dans la page (`data-testid="map-center"`) mais n'est lu que sous forme de texte masqué quand la carte est petite.
- Zoom : une seule pastille verticale, cibles de 44 px gardées, sans espace entre les boutons.
- Sources : `AttributionControl({ compact: true })`, repliées derrière le bouton « i » (zone tactile de 44 px). MapLibre les ouvre au départ et les rouvre au chargement du style : on les replie à la pose et à l'inactivité de la carte. Les mentions (MapLibre, Mapterhorn, OpenFreeMap, OpenMapTiles, OpenStreetMap, IGN) restent inchangées et séparées ; seul l'affichage est replié.
- Téléphone : la feuille du bas prend 64 % de la hauteur par défaut (maximum 72 %), la carte environ 36 % (elle en prenait 52 %). Les flèches de la poignée l'agrandissent toujours ; le pouce peut la tirer comme avant.
- Vue de départ : Alpes françaises du Nord, centre 45,55 N / 6,55 E, zoom 8 (`CARTE_VIEW` dans `src/content/massifs.ts`), du Mont-Blanc aux Écrins. L'ancienne vue (46,0 / 9,6, zoom 5,6 ; Lombardie) tombait là où aucun bulletin d'avalanche n'est branché et reste celle du bouton « Toutes les Alpes » et du suivi. Aucune préférence de vue n'est gardée dans `alpisafe:carte` (elle ne mémorise que fond, couches, taille et fenêtre) : il n'y a donc rien à garder en priorité.
- Trait en double au-dessus de « Chercher un endroit ou un itinéraire » : le bord haut de la barre de recherche (premier bloc de l'onglet Trace) double celui des onglets ; il est retiré pour ce bloc.
- Mesure (1440×900, trace montee-fictive.gpx, hors barre de titre) : carte visible dans la fenêtre 49,5 % → 82 % ; téléphone 375×812, hauteur de la carte sous l'en-tête 330 px → 200 px (52 % → 33 % de la hauteur).

## Retiré

La séparation réglable entre panneau et carte (`PanelResizer`, clé `alpisafe:panneau` pour la largeur, `--panel-user`) : elle n'a plus de sens quand le panneau est pleine largeur. La hauteur de la feuille du bas sur téléphone reste.

## Fichiers

`src/domain/map/float-window.ts` (géométrie pure, testée), `src/components/map/useFloatWindow.ts` (glissé, flèches, mesure), `MapExplorer.tsx`, `src/lib/preferences.ts`, `globals.css` (bloc de mise en page de la carte), `fr.ts` (`mapSize.*`).

## Essais

`tests/unit/map-default-view.test.ts`, `tests/unit/float-window.test.ts`, `tests/unit/preferences.test.ts`, `tests/e2e/carte-etats.spec.ts` (largeur du panneau, fenêtre en bas à droite, aucun chevauchement dans la fenêtre à 1280×800, 1024×768 et 768×1024, glissé, clavier, redimensionnement, écran qui rétrécit, rechargement, mouvement réduit, canvas jamais démonté).

Parcours ajouté : `carte.spec.ts`, « la fenêtre de carte : fond et 2D/3D dans le menu Vue, sources derrière « i », au moins 70 % de carte ». L'aide `choose` de `support.ts` ouvre le menu « Vue » quand la carte est petite.
