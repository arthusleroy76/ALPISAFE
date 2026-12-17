# Profil coloré par raideur du chemin (conception, 17/12/2026)

Objectif : voir d'un coup d'œil, sur le profil altimétrique, où le chemin monte ou descend fort — sans jamais le confondre avec la pente du terrain qu'il traverse.

## Pourquoi pas la pente du terrain

La couche des pentes de la carte (`domain/map/slopes.ts`, IGN et calculée) dit la pente du relief à un endroit, pour l'avalanche. Un sentier peut couper une pente à 40° en restant presque plat, à flanc ou en lacets. Le profil, lui, dit la raideur du *chemin lui-même* : dénivelé sur distance horizontale parcourue, le long de la trace. Les deux informations répondent à des questions différentes ; les mélanger laisserait croire qu'un profil « doux » veut dire un terrain sûr autour. D'où une règle stricte : classes et couleurs propres au profil, jamais celles de la couche des pentes (jaune, orange, rouge, mauve), jamais de rouge « danger » ni de vert « sûr », et une phrase rappelée dans la légende.

## Calcul (`src/domain/track/gradient.ts`)

`trackGradient(samples, windowM = 100)` : raideur signée (%) à chaque point du profil, sur une fenêtre glissante de 100 m — même principe que `steepestSlope` (`slope.ts`, qui réutilise désormais `trackGradient`), étendu à chaque point plutôt qu'au seul maximum. Positif en montée, négatif en descente. Jamais à travers une coupure de segment (`seg` différent) : chaque segment est traité seul. `null` sans assez de recul (bout de segment, trace trop courte) ou sans altitude.

`trackSteepness(samples, windowM)` : comme `trackGradient`, mais comble les points sans valeur propre (bouts de segment) avec la valeur valide la plus proche dans le même segment, pour colorer le tracé sans coupure visuelle et pour lire une valeur à chaque point du curseur. `null` seulement quand tout le segment en manque (trop court, ou sans altitude) — dans ce cas, aucune couleur n'est posée et la légende ne s'affiche pas.

Classes, en valeur absolue (`GRADIENT_CLASSES`) : moins de 10 %, 10 à 20 %, 20 à 30 %, 30 % et plus.

## Profil (`ElevationProfile.tsx`, `chart.ts`)

Le tracé (pas l'aire, laissée dans la teinte habituelle de la trace) prend la couleur de sa classe : `buildGradientRuns` découpe la ligne en tronçons à chaque coupure de segment, trou d'altitude ou changement de classe, un `<path>` par tronçon et par classe CSS (`gradient-mild`, `gradient-moderate`, `gradient-steep`, `gradient-extreme`). Palette séquentielle d'une seule teinte, celle de l'encre du thème (`color-mix(in srgb, var(--as-ink) …%, var(--as-surface))`, de 35 % à 100 %) : s'adapte au clair comme au sombre sans jeu de couleurs séparé, et se double d'une épaisseur de trait croissante (1,75 à 3,25 px) pour rester lisible sans distinguer les teintes.

Légende sous le profil, seulement quand une raideur a pu être calculée : « Raideur du chemin », les quatre classes avec leur pastille, puis « C'est la raideur du chemin le long de la trace, pas la pente du terrain autour. ».

La lecture au curseur (`aria-valuetext` et texte affiché, `profile-readout`) ajoute la raideur au point choisi, ex. « montée de 18 % » (`formatGradient`, `domain/track/format.ts`).

## Hors lot

Calcul des distances, du dénivelé et de l'horaire : inchangés (`gradient.ts` est un module de lecture en plus, `steepestSlope` produit exactement les mêmes valeurs qu'avant). Aucune note de risque associée aux classes.
