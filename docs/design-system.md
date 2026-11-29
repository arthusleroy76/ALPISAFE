# Système visuel

## Décisions validées
- 29/11/2026, demandé par la personne : **accueil 3D** avec chaîne de montagnes interactive et **fil rouge lumineux** qui suit le défilement. À réaliser (voir `reprise.md`). Le rouge de ce fil reste décoratif et propre à l'accueil.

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
