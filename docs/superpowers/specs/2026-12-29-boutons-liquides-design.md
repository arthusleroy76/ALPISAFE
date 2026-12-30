# Boutons liquides (29/12/2026, rendu à valider par la personne)

Les tons, la lueur et le mouvement à l'appui décrits ici ont changé le 30/12/2026 : voir `2026-12-30-boutons-sens-pincement-design.md`. Le contour qui suit le pointeur, les calques, la fusion, le « i » et « Aller à » restent valables.

## Demande
Tous les boutons d'action deviennent des pilules liquides, jamais soulignées ni réduites à un cadre nu, dans la charte noir, os et braise. Trois tons rares : `data-tone="danger"` (action destructrice), `"valide"` (action faite ou validée, jamais « sûr » ni un feu vert sur une sortie), `"normal"` (action courante mise en avant). Deux références vidéo : des filtres à contour qui ondulent et fusionnent, et un bouton plein dont le contour suit le pointeur en une seule silhouette.

## Décidé
- **Au repos**, une pilule CSS ordinaire : aucun calque, aucun attribut.
- **Sous la souris ou le stylet**, un contour calculé remplace la pilule : 64 points du bord, tirés vers le pointeur selon une cloche (large et basse dedans, étroite et pincée dehors, jusqu'à 26 px), lissés en `path()`. Seul le côté tourné vers le pointeur bouge. Un ressort amorti par bouton fait l'arrivée et le retour, avec rebond ; les variantes à contour et discrètes ondulent d'environ 1 px tant que le pointeur bouge. La boucle s'arrête quand rien ne bouge.
- **Géométrie** pure et testée (`src/ui/composants/contour-liquide.ts`), pilotage dans `boutons-liquides.ts`, chargé au premier survol.
- **Deux calques** `::before` et `::after`, découpés, sans texte. Leur fond passe par `border-image`, qui déborde sans créer de défilement : les calques plus larges que le bouton élargissaient le panneau de la carte de 11 px à 375 px.
- **Lueur** : seulement sur les boutons principaux, un peu autour de la forme, et elle se rétracte avec elle.
- **Styles à la demande** : les calques et la fusion des groupes à bascule sont posés par leur script (`adopter.ts`), pour ne pas peser sur la feuille commune.
- **Couleurs** lues sur le bouton au moment du survol : une fonctionnalité qui surcharge le fond ou le trait est suivie.

## Le « i » et « Aller à » (second lot, 29/12/2026)
- **« i »** (`More.tsx`) : disque de 24 px dans une cible de 44 px. Écrasement à l'appui seulement. Le contour liquide est calculé sur la boîte du bouton, donc sur la cible invisible de 44 px, et sa pointe de plusieurs pixels recouvrirait le mot voisin.
- **« Aller à »** (`AllerAButton.tsx`) : `button button-rond` partout, sauf sur l'accueil où il ne porte que `aller-a-open`. L'en-tête est hors de `.accueil` : sans cette distinction, l'exclusion de l'accueil ne l'atteindrait pas.

## Pourquoi pas un filtre ni des rayons
La première ébauche déformait les quatre rayons et soudait une perle à la pilule par un filtre SVG. On voyait le bouton déformé sous la goutte, un disque collé et un halo coupé au bord. Le filtre ne sert plus qu'à la fusion des groupes à bascule.

## Limites
- Rien ne se déforme au doigt, au clavier (pilule régulière, contour de 3 px), avec « réduire les animations », en contraste forcé, sur un bouton désactivé ni sur l'accueil.
- Un voisin proche prend la main dès que le pointeur arrive sur lui : la pointe ne s'étire jusqu'à 26 px que là où il y a de la place.
- Un panneau qui défile peut rogner la pointe d'un bouton collé à son bord.
- Sans le script (pas encore chargé ou en échec), le survol change seulement le trait ou le voile.
- Essais faits dans Chromium simulé, pas sur Safari, Firefox ni un vrai appareil.

## Aligner l'accueil
L'accueil garde ses boutons (aimantés, interlettrage au survol). Pour l'aligner : retirer l'exclusion `.accueil` dans `boutons-liquides.ts` et `globals.css`, et celle d'« Aller à » dans `AllerAButton.tsx`, choisir entre aimant et contour liquide (les deux ensemble se gêneraient), vérifier les contrastes sur la scène 3D et remplacer le parcours « l'accueil garde ses boutons ». C'est à décider par la personne.
