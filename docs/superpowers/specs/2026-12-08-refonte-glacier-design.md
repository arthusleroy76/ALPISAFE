# Refonte « Glacier » (toutes les pages, scène 3D gardée)

## Demande, mot pour mot (7/12/2026)
« fait en sorte d'abord d'ameliorer le site et faire une refonte de tout sauf l'accueil 3d mais sinon change tout meme les couleurs de l'accueil ou la disposition, inspire toi beaucoup de ca » (référence de style « monopo saigon », collée dans la discussion) ; « il faut que ca soit plus ludique vrqiment bcp plus et lisible » ; puis « le mouvement la composition des pages la couleur et je veux pas un resultat ia donc inspire toi de la ref donné ». Le 8/12 : « ajoute des eclaires qui dechire le ciel en fond et un chengement de meteo dans la durée » ; « met une petite ombre legere de couleur pour mieux voir les textes ».

## Décisions de la personne (à ne pas redemander)
- **Tout est refait sauf la scène 3D de l'accueil** (relief, rotation, fil rouge, défilement de la caméra). Couleurs et disposition de l'accueil changent.
- **Ludique par le mouvement, la composition des pages et la couleur**, lisible, **sans air « fait par une IA »** : suivre la référence.
- **Nappe irisée « Glacier »** (choisie le 7/12 face aux couleurs de la référence) : bleu glacier `rgb(150 206 236)`, lilas `rgb(196 182 242)`, bleu profond `rgb(72 96 178)`. Raison : le dégradé de la référence (vert, ambre, rouge sang) imite l'échelle d'avalanche.
- **Météo illustrative sur la scène** (validée sur la vraie scène le 8/12, « Oui, continue ») : cycle de 4 min (dégagé, nuages, orage avec éclairs et pluie, neige, éclaircie), ombre légère teintée glacier derrière les textes.
- Maquette de référence : `docs/maquettes/2026-12-07-refonte-glacier.html` (accueil, carte et préparation, page de texte).

## Ce qui est déjà fait (essai du 7-8/12, non committé à l'écriture de cette note)
- **Météo, à garder** : `src/domain/home/weather.ts` (cycle, éclairs espacés d'au moins 2,5 s, éclat plafonné, forme des éclairs ; 12 tests dans `tests/unit/home-weather.test.ts`), branchée dans `mountain-scene.ts` (voûte nuageuse derrière le relief, pluie, neige qui tombe, éclair et lueur sur les pentes ; rien avec « réduire les animations » ; voûte retirée sans carte graphique), couleurs dans `scene-colors.ts`, mention « Météo illustrative, pas la météo réelle » dans `HomeExperience.tsx`. Vu sur la vraie scène : éclair ramifié sur un sommet, nuages éclairés, pluie ; au plus deux flashs par seconde.
- **Habillage de l'accueil, essai à réécrire proprement** : bloc « ESSAI JETABLE » à la fin de `src/app/[lang]/accueil.css` (nappe sur le ciel en CSS, en-tête transparent, titre géant léger, lettres qui prennent du poids sous la souris, plus de cartes de verre, pilules, ombre des textes) et badge « DÉFILE » dans `src/app/[lang]/page.tsx`.

## Système visuel retenu
- **Fond** blanc `#fff` (pages, panneau de carte), encre `#000`, gris `#6d6d6d` (aides, ≥ 4,5:1), `#181818` pour les longs textes ; bandes noires pleine largeur pour les moments forts. Thème sombre : l'inverse (fond `#000`, encre `#fff`, gris `#9a9a9a`). L'accueil reste de nuit.
- **Couleur d'interface : aucune.** L'accent devient l'encre (onglet ou étape ouverts en noir plein). La nappe Glacier est un fond décoratif, une fois par page, jamais derrière une donnée ni dans une commande. Restent les couleurs qui portent une information : trace violette, cotations bleues, orange « à vérifier » et alertes, rouge danger, rouge du fil (accueil seulement).
- **Police** : Inter Variable (licence OFL, `@fontsource-variable/inter`) à la place de Roobert (payante) et d'Archivo ; chiffres tabulaires ; plus de monospace. Poids 300 seulement à partir de 29 px.
- **Échelle** : titres d'affiche 94 à 225 px (interligne 0,76 à 0,8), titres de section 45 à 78 px en poids 300, texte 16 à 18 px (interligne 1,5), étiquettes 11 à 12 px en capitales espacées.
- **Formes** : angles 0 partout ; 75 px (pilule) pour boutons, étiquettes, cases et sélecteurs ; aucune ombre portée (sauf l'ombre légère des textes posés sur la scène) ; traits fins de 1 px.
- **Composition** : en-tête transparent de 66 px (logo en minuscules à gauche, menu à droite en 11 px capitales), contenu à 1078 px de large, colonnes décalées (étiquette à gauche, texte large à droite), listes numérotées 01, 02… en pleine largeur au lieu de grilles de cartes, sommaire collant à gauche sur les pages de texte, pied de page en petits blocs gris.
- **Mouvement** : courbe `cubic-bezier(.19, 1, .22, 1)`, 0,8 à 1,25 s. Lettres qui prennent du poids sous la souris, pilules aimantées dont l'interlettrage s'ouvre, lignes de liste qui se remplissent de la nappe au survol, cases qui s'étirent quand on les coche, badge « DÉFILE » qui tourne, apparitions au défilement. Tout s'arrête avec « réduire les animations » ; aucun détournement du défilement.

## Par page
- **Accueil** : scène 3D et météo derrière ; titre géant ; une phrase-manifeste en poids 300 ; quatre lignes numérotées (carte, préparer, météo et avalanche, matériel « pas encore ouvert ») ; bande noire avec une grande phrase sur les limites ; pied de page. Les étapes du fil (une vue par étape de caméra) restent, sans cartes de verre.
- **Carte et préparation** : panneau blanc à angles vifs ; étapes en gros chiffres 01 à 05, l'étape ouverte en noir ; grands chiffres légers pour l'horaire, la montée, la distance, avec leur statut en pilule (« estimé », « à vérifier ») ; boutons en pilule ; cartes MapLibre inchangées. Téléphone : barre d'onglets en bas gardée (décision du 3/12), restylée.
- **Météo, Explorer, panneaux** : même grammaire (étiquettes, traits fins, tableaux sans fond).
- **Pages de texte** (Sécurité, Sources, Marketplace, 404) : nappe en tête de page sous un titre géant, sommaire collant, texte de 18 px, citations entre deux traits.
- **Fiche imprimable** : inchangée.

## Garde-fous (inchangés)
Contrastes vérifiés par `tests/unit/tokens.test.ts` (texte ≥ 7:1, autres ≥ 4,5:1) ; le test « la sauge n'est qu'un signal » devient « l'accent est neutre » ; cibles de 44 px ; clavier ; jamais un verdict, ni vert ni coche finale « prêt » ; éclairs au plus trois flashs par seconde.

## Hors champ
Pas de nouvelle fonction, pas de changement du style de carte MapLibre ni des données ; `/fr/design` peut rester tel quel.

## Lots proposés
1. Tokens (palette, police, formes), en-tête, pied, pages de texte. 2. Accueil (réécrire l'essai proprement, garder la météo). 3. Carte : panneau, étapes, préparation. 4. Météo, Explorer, téléphone. 5. Mouvement fin et documentation (`design-system.md`). Chaque lot : tests d'abord, `npm run check`, Playwright aussi avec `CI=1`, captures sur le build, un commit.

## Laissé au constructeur
Valeurs exactes de l'échelle sur téléphone, ordre des apparitions, réglage de l'éclat du flash (la personne n'a rien demandé de plus).
