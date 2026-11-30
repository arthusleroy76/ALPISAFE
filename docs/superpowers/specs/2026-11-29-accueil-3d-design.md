# Accueil 3D avec fil rouge (conception, 29/11/2026)

Demande de la personne : « je veux que l'on face une interface d'accueil 3d avec une chaine de montagne interactive et plus on descend puis on suis une trace (fil rouge glow qui suit le fil de descente de la page) ».
Cadre : `docs/reprise.md`. Approbation directe non demandée en amont (la session a été lancée avec ce cadre) : réglages à confirmer sur captures.

## But
Donner envie de lire la page jusqu'au bout et dire en un coup d'œil ce qu'AlpiSafe fait, sans jamais faire croire à un itinéraire vérifié.

Non-buts : carte interactive sur l'accueil, itinéraire réel, effets qui détournent le défilement, photos.

## Approches
- **A (retenue) : scène 3D collante dans le héros, puis fil prolongé en SVG le long de la page.** Défilement natif, texte rendu côté serveur, WebGL utilisé seulement en haut de page.
- B : toile 3D fixe derrière toute la page. Rendu permanent (batterie), lecture gênée, le fil SVG demandé disparaît.
- C : séquence d'images ou vidéo calculée à l'avance. Pas de chaîne interactive, lourd en données mobiles.

## Conception
- **Héros** : la scène (`position: sticky`, hauteur de l'écran) reste en place pendant que titre, trois entrées, puis une réserve de « vol » défilent par-dessus. Progression p = position de défilement dans le héros, de 0 à 1.
- **Relief** : grille 256 × 232 (secteur de la Barre des Écrins, ~105 m par point) cuite par `scripts/make-relief.mjs` depuis Mapterhorn (zoom 11), stockée en différences entières, chargée à la demande. Rendu stylisé comme la carte : teintes par altitude et pente, courbes de niveau tous les 100 m, ombrage, brume, bords fondus. Couleurs des directions visuelles (clair et sombre).
- **Caméra** : deux positions clés (vue large, puis vue rapprochée vers le bas du fil), interpolées par p. Souris : léger parallaxe. Glisser horizontal (doigt ou souris) et boutons « Tourner » : rotation bornée, qui revient à zéro en fin de vol pour que le raccord du fil soit exact.
- **Fil rouge** : tracé lissé, courbe choisie à la main sur le relief (illustration, pas un itinéraire), dessiné selon p, halo additif et tête lumineuse. À la fin du vol, un tracé SVG part du même point et serpente entre les sections ; sa tête suit la ligne de lecture (62 % de la hauteur d'écran). Sur téléphone, il longe la marge gauche.
- **Sections** : explorer (disponible), préparer (en partie), partager (en préparation), acheter ou vendre (en préparation), puis les limites. Aucun faux bouton.
- **Rouge** : token `thread`, réservé à l'accueil (`accueil.css`), jamais sur la carte ni les données.

## Replis
| Cas | Rendu |
|---|---|
| Sans JavaScript | Courbes de niveau SVG, fil fixe, tout le texte |
| Sans WebGL 2, ou contexte perdu | Idem, `data-scene="fallback"` |
| « Réduire les animations » | Scène 3D fixe (une image), fil complet, ni caméra mobile ni rotation |
| Hors écran ou onglet masqué | Rendu en pause |

Ratio de pixels plafonné à 2, rendu seulement quand quelque chose change, plus une pulsation lente de la tête.

## Vérification
Tests unitaires des fonctions pures (relief, caméra, progression, tracé), parcours Playwright (3D, mouvement réduit, sans WebGL, sans JavaScript, molette et doigt, fil qui progresse, pause, chargement à la demande, axe, mobile), puis navigateur intégré sur ordinateur et mobile.

## Révision du 29/11/2026 : version nuit
Message de la personne : « met tout ca en noir et amime tout avec du motion design interactif de lettre de la souris, fait avancer le poiunt rouge glow au fur et a mesure de la descente de la molette, le trait dois etre lumineux et plus fin, tout dois etre sur fond noir et dans un 3d ultra buen fait et pro ».

Remplace la conception ci-dessus sur ces points :
- Approche B finalement retenue : la scène occupe tout l'écran derrière toute la page (« tout dans la 3D »). Le prolongement SVG disparaît ; un seul fil en 3D, de la Barre des Écrins à la Meije.
- Six vues (`HOME_JOURNEY`) : la molette avance le point au même rythme, la caméra se pose à chaque étape, finit sur une vue de tout le fil.
- Rendu : relief de nuit, fil très fin (0,017 km de rayon à l’échelle de la scène) avec halo (`UnrealBloomPass`), poussière et étoiles. Piège corrigé : aucune puissance d'un nombre négatif dans les shaders (écran noir sur puce Apple, test dédié).
- Lettres (`motion.ts`) : transformations seules, aucun reflux du texte ; texte complet pour les lecteurs d'écran.
- Poids sur l'accueil (compressé) : Three.js et effets 138 Ko, relief 73 Ko, page 6 Ko. Rendu à 30 images/s au repos, 60 en mouvement, en pause si l'onglet est masqué.
- 30/11/2026, trace réaliste : le fil ne plane plus. `trail.ts` calcule un cheminement au moindre coût (parois évitées, pente de marche, lacets) de la Barre à la Meije, cuit par `make-trace.mjs` ; il est posé à 14 m de la surface triangulée dessinée, et rapproché de l'œil de 120 m dans le shader pour ne pas être mangé par le sol. Rayon 0,014 km, halo 0,05 km. Vues 3 et 5 réglées ; un test vérifie que le point reste visible aux six vues.
- 30/11/2026, sans carte graphique (`quality.ts`) : image à 0,6, sans halo ni lissage, 4 images/s au repos. Les lettres suivent le temps écoulé, pas le nombre d'images.
- 30/11/2026, défilement plus doux : la caméra suit le fil moyenné sur environ 2 km (`cameraTrack`), un ressort amorti sans rebond (`glide`) remplace le lissage exponentiel, les vues changent d'au plus 12° en hauteur et 30° en angle entre deux étapes de lecture, décalage latéral ramené à ±0,16 ; le point reste en vue à chaque étape et entre elles.
- 30/11/2026, « Encore plus doux » : ressort `rate` 4, caméra à au plus 1,25 fois sa vitesse moyenne, vues à 13 km (22 au départ, 34 à la fin) sans changement d'angle de plus de 20°, décalage ±0,11, apparitions des textes plus lentes et plus courtes.
