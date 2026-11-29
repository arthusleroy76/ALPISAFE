# Système visuel

## Décisions validées
- 29/11/2026, demandé par la personne : **accueil 3D** avec chaîne de montagnes interactive et **fil rouge lumineux** qui suit le défilement.
- 29/11/2026, second message de la personne : **accueil entièrement noir**, **3D soignée**, **lettres animées qui réagissent à la souris**, **point rouge qui avance avec la molette**, trait **lumineux et plus fin**. Réalisé ; réglages à confirmer (intensité des animations, aspect du relief, éclat du fil).

## Accueil de nuit
- Toujours sombre, quel que soit le thème : `data-nuit` dans l'en-tête de `/fr` applique `nightPalette` (fond `#000`), sans bouton de thème. Les autres pages gardent clair et sombre.
- Rouge `thread` réservé à l'accueil (`accueil.css` et la scène) : jamais sur la carte ni les données, où le rouge signale un danger. Mention « illustratif, pas un itinéraire » toujours visible.
- Relief : roche presque noire, neige et arêtes à la lune, courbes de niveau claires, vallées fondues dans le noir, neige en suspension, étoiles, onde qui remonte les altitudes ; le point rouge éclaire les pentes, la souris révèle les courbes.
- Mouvement : lettres soulevées, basculées et rougeoyantes près de la souris ; apparitions à la lecture ; cartes inclinées vers le pointeur ; boutons aimantés. Tout s'arrête avec « réduire les animations » (scène fixe, fil complet) ; sans JavaScript tout est visible.

## Provisoire (en attente de choix)
Direction appliquée : **A. Relevé**. Comparer sur `/fr/design`.

| | A. Relevé | B. Membrane | C. Cairn |
|---|---|---|---|
| Esprit | Carnet de terrain | Équipement technique | Carte papier |
| Titres / texte / chiffres | Archivo / Archivo / IBM Plex Mono | Barlow Condensed / Barlow | Bricolage Grotesque / Atkinson Hyperlegible |
| Accent clair | sapin `#12503a` | bleu signal `#1c37bd` | ardoise `#27455a` |
| Trace | violet `#86176f` | framboise `#a80c53` | prune `#74228a` |
| Angles | 6 px | 2 px, titres en capitales | 14 px |

Préférence proposée : A, pour le contraste en plein soleil, une carte calme qui laisse ressortir la trace et des chiffres alignés.

À valider ensuite : palette complète, couleurs des cotations (maquette : formes et motifs, pas la couleur seule), icônes, photos ou illustrations, densité, intensité des animations, logo (l'icône actuelle est provisoire).

## Règles
- Tokens dans `src/design/tokens.ts` ; contrastes vérifiés par `tests/unit/tokens.test.ts` (texte ≥ 7:1, trace ≥ 3:1 sur la carte).
- Vert, jaune, orange et rouge ne colorent jamais une trace (échelle avalanche). Pointillés : route planifiée ; trait plein : trace enregistrée.
- Cibles tactiles ≥ 44 px, clavier pour chaque action, « réduire les animations » respecté, aucun détournement du défilement.
