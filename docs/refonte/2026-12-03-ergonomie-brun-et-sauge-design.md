# Ergonomie « Brun et sauge » (conception)

Date : 3 décembre 2026. Demande de la personne : refaire l'ergonomie de toutes les pages sauf l'accueil, « un truc plus clair », en marron, beige et une couleur complémentaire, en s'inspirant d'une référence de style (fond sombre, carte claire posée dessus, libellés en monospace, boutons neutres).

## Choix de la personne (à ne pas redemander)
- Fond **brun profond**, puis, à la demande suivante (« suis les couleurs de ma réf »), **les couleurs de la référence** : fond `#101010` chaud, cartes claires, sauge `#a0ca92`, orange `#ee6018` pour l'alerte.
- Disposition **A** : quatre onglets en barre fixe en bas sur téléphone.
- Complémentaire **sauge**, essayée à la demande (« essaie sauge »), parmi ardoise, sauge et pétrole.

## Objectifs
- Chaque page : un en-tête sur le fond (libellé, titre, chapeau), puis une carte claire par sujet.
- Une seule voix pour les libellés (monospace majuscules) : navigation, onglets, têtes de tableau.
- Commandes neutres ; la couleur ne marque que de petits signaux.

## Contre-objectifs
- **La sauge ne dit jamais « tout va bien »** : pas d'état, pas de verdict, pas de remplissage de bouton. Elle marque l'onglet ou l'étape ouverts, un point de libellé, les liens.
- Aucun calcul métier, aucune information, aucun texte de sécurité ne change.
- L'accueil, la carte, la trace violette, les cotations bleues et le fil rouge ne bougent pas.

## Approches
1. Retoucher seulement les couleurs : écarté, l'ergonomie était la demande.
2. **Refonte par couches (retenue)** : jetons de couleur, puis style des pages de texte, puis panneau de la carte et barre d'onglets.
3. Tiroir unique avec étapes en haut (maquette B) : écarté, les onglets sont déjà quatre et se touchent au pouce.

## Lots
1. Palette et jetons : `releve` devient « Brun et sauge », classe `.paper` (palette du jour dans une carte), tests de contraste et de garde-fou.
2. Pages de texte (`.page`, `.paper`), en-tête et pied en monospace, boutons neutres.
3. Barre d'onglets en bas sur téléphone, panneau posé au-dessus, commandes de la carte remontées.

## Réalisé le 3/12
Lot 1 : `releve` devient « Brun et sauge » (`tokens.ts`), classe `.paper`, deux tests ajoutés (papier, sauge distincte des alertes). Lot 2 : `.page` et `.paper` sur Sécurité, Sources, Marketplace et 404 ; en-tête, onglets du panneau et têtes de tableau en monospace majuscules ; bouton principal neutre (encre sur papier). Lot 3 : sur téléphone, `.tabs` est une barre fixe en bas (`--tabs-h`, 3,5 rem), le panneau se pose au-dessus (`bottom: var(--tabs-h)`) et sa hauteur totale avec la barre reste celle d'avant (48 %), donc les commandes de la carte ne bougent pas ; replié, il ne montre que sa poignée. Le nom du lien d'accueil est un lien de 44 px de haut.
Pièges : `innerText` suit `text-transform` (le test des libellés compare sans la casse) ; sans réduire la hauteur du panneau de la hauteur de la barre, les commandes de la carte se chevauchent sur un écran de 700 px.
Reste : revoir le panneau de bureau (carte, étapes) avec le même style si la personne le demande ; voir le rendu en ligne après envoi.

## Deuxième passe, 3/12 (« suis les couleurs de ma réf, et il doit y avoir l'accès ordi »)
Palette sombre alignée sur la référence ; pages de texte toujours sur fond sombre (`pageCss`, test e2e : même rendu en thème clair) ; titres de page très grands ; panneau de la carte sur ordinateur en blocs à trait fin avec libellés monospace (`@media (min-width: 768px)` dans `globals.css`). Vu en capture sur ordinateur, clair et sombre.
