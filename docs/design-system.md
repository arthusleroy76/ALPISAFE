# Système visuel

## Décisions validées
- 29/11/2026, choix de la personne (après les captures de A et B) : **direction visuelle A, « Relevé »**, appliquée (`ACTIVE_DIRECTION = "releve"`).
- 29/11/2026, demandé par la personne : **accueil 3D** avec chaîne de montagnes interactive et **fil rouge lumineux** qui suit le défilement.
- 29/11/2026, second message de la personne : **accueil entièrement noir**, **3D soignée**, **lettres animées qui réagissent à la souris**, **point rouge qui avance avec la molette**, trait **lumineux et plus fin**. Réalisé ; réglages à confirmer (intensité des animations, aspect du relief, éclat du fil).
- 29/11/2026, troisième message : « met les trace encire plus realiste sur le relief et fait en sorte que ca suive exactementn le relief ». Réalisé le 30/11 (fil collé au relief, trace calculée) ; à valider.
- 30/11/2026 : « fait aussi en sorte que quand on descend ca soit pas desagreable a l'oeil, plus smooth ». Réalisé (caméra qui glisse, mouvement amorti) ; adouci encore le 30/11 à sa demande (« Encore plus doux ») et **validé** par la personne (« Oui, parfait »).
- 30/11/2026 : « le plan integre le direct a la page je veux pas un plan encadré ». Réalisé (carte à même la page) ; à valider.

- 2/12/2026, demandé par la personne : « revoit les couleurs du site pour créer quelque chose de plus chaleureux avec les mêmes infos mais plus simplement indiqué, fais des anims motion design aussi ». Trois ambiances montrées (A Chalet, B Alpage, C Crépuscule) ; **choix : C, « Crépuscule »**. L'identifiant `releve` est gardé (nom affiché « Crépuscule »). Sombre : brun chaud `#1f1712`, surfaces `#2c211a`, lueur dorée `#f0b45a` ; clair : crème miel `#f8efdc`, accent ambre brun `#8a4b00`. Angles 10 px. Alerte `warn` passée à l'orange (`#ff9f5a` / `#a63a00`) pour ne pas se confondre avec le doré de l'action. Trace violette, cotations bleues, fil rouge de l'accueil et carte inchangés (carte sombre réchauffée). Mouvement (fin de `globals.css`, sous `prefers-reduced-motion: no-preference`) : blocs d'étape qui montent en cascade, ressort sur les choix DVA, anneau sur l'étape courante, pastille qui sonne, lignes de listes et tableaux qui glissent, repères de carte qui tombent, boutons qui se soulèvent. Deux parcours dédiés vérifient les deux modes ; les messages d'alerte (`.notice`) montent sans fondu, car un fondu fausse la mesure de contraste (constaté par axe). À valider : la personne n'a vu que les maquettes et deux captures.
- 3/12/2026, demandé par la personne : « refais l'ergonomie du site, modifie tous les emplacements de toutes les pages pour un truc plus clair (garde juste l'accueil), niveau couleurs marron, beige et une couleur complémentaire », puis, avec une référence de style collée (« Factory ») : « inspire-toi de ça pour refaire toutes les pages », puis « inspire-toi plus encore de ma réf et suis les couleurs, et il doit y avoir l'accès ordi aussi ». **Choix : disposition A** (barre d'onglets en bas sur téléphone), **complémentaire sauge** (« essaie sauge »), et **couleurs de la référence** : fond `#101010`, surfaces `#1d1a18`/`#2a2523`, trait `#3d3a39`, texte `#eeeeee`/`#b8b3b0`, sauge `#a0ca92` (le vert de la référence), orange `#ee6018` pour l'alerte (`warn`). Clair : fond `#e6e0d5`, papier `#f1ede6`, sauge `#3d6b3a`. Nom affiché « Brun et sauge » (identifiant `releve` gardé). Règles retenues : **pages de texte toujours sur fond sombre** (`pageCss`, quel que soit le thème) avec des cartes claires « papier » (`.paper` = palette claire) ; boutons neutres (le principal est encre sur papier, la sauge ne remplit jamais une commande) ; libellés d'en-tête, d'onglets, de têtes de tableau et de sections du panneau en monospace majuscules ; titres en poids 500 à interlettrage serré, très grands sur les pages de texte (jusqu'à 4,5 rem) ; angles 3 px (boutons), 6 px (champs), 10 px (cartes) ; aucune ombre ajoutée. **Carte sur ordinateur** (≥ 768 px) : un bloc par carte à trait fin, libellés de section en monospace ; le panneau reste sans cadre (un voile le fond dans la carte). **Téléphone** : barre d'onglets fixe en bas. **Garde-fou sur la sauge** : le vert évoque « tout va bien », donc il ne marque jamais un état ni un verdict, seulement l'onglet ou l'étape ouverts, le point d'un libellé et les liens (un test vérifie que l'accent est vert et distinct de l'alerte, de la trace et du fil rouge). Trace violette, cotations bleues, fil rouge de l'accueil et carte inchangés ; l'accueil n'a pas changé. À valider : la personne n'a vu que des captures locales.
- 7-8/12/2026, refonte **« Glacier »** (conception : `superpowers/specs/2026-12-08-refonte-glacier-design.md`, validée le 8/12, « Oui, lot 1 »). Remplace « Brun et sauge » partout sauf la scène 3D de l'accueil. **Lot 1 fait (8/12)** : fond blanc `#fff` et encre `#000` (sombre : `#000`, `#fff`, gris `#9a9a9a`), gris des aides `#6d6d6d`, **aucune couleur d'interface** (l'accent est l'encre ; un test le vérifie à la place de « la sauge n'est qu'un signal »), Inter Variable (OFL) seule police, chiffres tabulaires, plus de monospace, angles 0 et pilules de 75 px pour les boutons ; en-tête transparent de 66 px (logo en minuscules, menu en capitales de 12 px à droite, trait fin qui se tire sous l'entrée survolée ou courante) ; pied de page en quatre petits blocs gris ; pages de texte (`TextPage`) : titre géant, **nappe sous le titre** (jamais derrière un texte : choix du constructeur pour la lisibilité), sommaire collant à gauche, phrase d'ouverture entre deux traits, texte de 18 px ; elles suivent le thème (plus de fond sombre imposé ni de cartes « papier »). Nappe : `NAPPE` dans `tokens.ts`, variables `--as-nappe-1..3`, trois taches floues qui dérivent (arrêtées avec « réduire les animations », cachées en contraste forcé). Restent les lots 2 (accueil), 3 (carte), 4 (Météo, Explorer, téléphone), 5 (mouvement fin, cette page).
- 30/11/2026 : code couleur des cotations, **option B** (« B, bleu ardoise »). Appliqué : voir `codes-couleur.md`.

## En-tête et onglets (validés le 1er/12)
- 1er/12 : les onglets du haut sont **validés** dans leur ensemble (« Oui, parfait », à « Les onglets du haut te conviennent ? »). Ne pas reposer la question.
Demande : « fait en sorte d'avoir les onglets important en haut genre meteo market place etc ». Quatre entrées mises en avant (Carte, Préparer une sortie, Météo, Marketplace), soulignées quand elles sont courantes ; « Sources » et « Sécurité » à droite, en gris et en plus léger. Sur téléphone : deux lignes, les quatre entrées sur la seconde. Cibles de 44 px au moins. Une entrée sans fonction n'est pas ajoutée sans demande.
- 1er/12 : les onglets sur une seconde ligne au téléphone sont **validés** (« Oui, garde »). Ne pas reposer la question.

## Accueil de nuit
- Toujours sombre, quel que soit le thème : `data-nuit` dans l'en-tête de `/fr` applique `nightPalette` (fond `#000`), sans bouton de thème. Les autres pages gardent clair et sombre.
- Rouge `thread` réservé à l'accueil (`accueil.css` et la scène) : jamais sur la carte ni les données, où le rouge signale un danger. Mention « illustratif, pas un itinéraire » toujours visible.
- Relief : roche presque noire, neige et arêtes à la lune, courbes de niveau claires, vallées fondues dans le noir, neige en suspension, étoiles, onde qui remonte les altitudes ; le point rouge éclaire les pentes, la souris révèle les courbes.
- Mouvement : lettres soulevées, basculées et rougeoyantes près de la souris ; apparitions à la lecture ; cartes inclinées vers le pointeur ; boutons aimantés. Tout s'arrête avec « réduire les animations » (scène fixe, fil complet) ; sans JavaScript tout est visible.

## Carte à même la page (`/fr/carte`)
- La carte fait toute la fenêtre, en-tête compris : ni colonne, ni trait, ni ombre de bloc. L'en-tête et le panneau (à gauche ; en bas sur téléphone) sont posés dessus, sur un voile qui se fond dans la carte.
- Densité du voile (`--veil` dans `globals.css`) : 72 % avec Topo Alpes, qui suit le thème ; 90 % avec le Plan IGN, toujours clair. Sur téléphone, 88 % et 94 %. Le dégradé se règle avec `--fade`.
- Le cadrage vise la partie dégagée (`visiblePadding` dans `src/domain/map/frame.ts`). Les sources de la carte restent visibles.

## Directions comparées (A retenue)
B et C restent visibles sur `/fr/design` pour mémoire.

| | A. Relevé | B. Membrane | C. Cairn |
|---|---|---|---|
| Esprit | Carnet de terrain | Équipement technique | Carte papier |
| Titres / texte / chiffres | Archivo / Archivo / IBM Plex Mono | Barlow Condensed / Barlow | Bricolage Grotesque / Atkinson Hyperlegible |
| Accent clair | sapin `#12503a` | bleu signal `#1c37bd` | ardoise `#27455a` |
| Trace | violet `#86176f` | framboise `#a80c53` | prune `#74228a` |
| Angles | 6 px | 2 px, titres en capitales | 14 px |

Atouts de A : contraste en plein soleil, carte calme qui laisse ressortir la trace, chiffres alignés.

## Encore à valider
Palette détaillée, icônes, logo (l'icône actuelle est provisoire), photos ou illustrations, densité, intensité des animations.

## Règles
- Tokens dans `src/design/tokens.ts` ; contrastes vérifiés par `tests/unit/tokens.test.ts` (texte ≥ 7:1, trace ≥ 3:1 sur la carte).
- Vert, jaune, orange et rouge ne colorent jamais une trace (échelle avalanche). Pointillés : route planifiée ; trait plein : trace enregistrée.
- Carte des pentes : ses couleurs (jaune, orange, rouge, mauve) sont celles des images de l'IGN, pas les nôtres. Elles ne s'affichent que sur demande, toujours avec les degrés écrits, sur la carte et dans la légende, et la mention « une pente, pas un danger d'avalanche ».
- Cibles tactiles ≥ 44 px, clavier pour chaque action, « réduire les animations » respecté, aucun détournement du défilement.
