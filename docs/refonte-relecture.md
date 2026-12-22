# Journal de relecture de la refonte

Tenu par l'agent `refonte` (`.claude/agents/refonte.md`). Chaque passage part du dernier commit relu ci-dessous et relit ce qui est entré dans `main` depuis.

## Dernier commit de `main` relu

`43e2678` (22/12/2026, alertes locales, #28).

## Passages

### 22/12/2026 (chef d'orchestre, avant la création de l'agent)

Écrans vus à 1440×900 et 375×812, avec les données factices des tests :

- `/fr/hors-ligne` (#12) : titre de la liste réduit par `.stack h2`, puces héritées, avertissement sur l'âge des données placé après les fiches. Corrigé (#23).
- Filtres d'itinéraires (#10) : formulaire ouvert d'office entre « Chercher » et la liste, premier résultat à 627 px sur téléphone. Bloc replié par défaut (#26).
- Parkings (#24) : lien coupé sur deux lignes, bouton décalé, pas de trait entre deux parkings, pas d'heure de demande. Corrigé (#27).
- Ouverture déclarée des refuges (#15), hauteur de neige (#11), synthèse de la sortie (#9, repliée en #20), météo par étages (#7) : conformes.

Non vérifiable ici : Safari, Firefox, vrais téléphones, vraie imprimante, vrai compte Supabase, testeurs, relecture qualifiée des textes météo, avalanche et neige.

### 22/12/2026 (agent `refonte`), de `290ad5d` à `43e2678`

Relu : #28 alertes locales (suivre une sortie sans compte), #29 tests, #30 agent. Écrans vus à 1440×900 et 375×812 (onglet Préparer, avis de suivi et alerte en tête de page, données factices de `tests/e2e/alertes.spec.ts`).

- Avis de suivi sous chaque sortie suivie : mur de gris de 8 à 10 lignes (comparaison, ce qui part, seuils), « Suivre les changements » aussi appuyé que « Ouvrir », « Ne plus suivre » coupé sur deux lignes sur téléphone. Corrigé : deux lignes visibles, le reste replié sous « Ce qui est comparé et ce qui part » (rien retiré), action de suivi discrète, boutons discrets alignés sur le texte, une ligne à 375 px.
- Alerte : « depuis ta dernière visite » répété dans chaque ligne, heure de demande sans « à » (« le 22/12/2026 12 h 29 », la règle demande « à HH h MM »), lignes de 1 200 px de large à 1440 px, « isotherme 0 °C maximale » mal accordé, boutons décalés. Corrigé.
- Laissé : l'alerte s'affiche en haut de toutes les pages et pousse le contenu de 180 px (1440) à 323 px (375) quand elle est là ; elle ne mène pas à la sortie concernée (aucun lien). **Traité le 23/12/2026** (`meteo/alertes-place-et-lien`) : bandeau d'une ligne de 40 px (rien sur l'accueil), détail à côté de chaque sortie gardée avec un bouton « Ouvrir cette sortie ».
- Non vérifiable ici : vrai téléphone, Safari et Firefox, durée de vie du stockage local sur iOS.

### 22/12/2026 (agent `refonte`, demande de la personne : « un i entouré pour les infos supplémentaires, et moins d'infos »)

Le « dernier commit relu » ci-dessus ne bouge pas : ce passage ne relit pas les fusions récentes, il applique la demande.

Écrans vus à 1440×900 (mesure des mots) et 375×812 (bulle) : `/fr/carte` (Trace sans et avec trace, Préparer étape Objectif, Explorer, Météo), `/fr/sources`, `/fr/securite`, `/fr/suivi`, `/fr/hors-ligne`. `/fr/compte` n'existe que comptes allumés : textes raccourcis, écran non vu.

- Défaut : les explications secondaires étaient des liens soulignés « Ce qui part + » qui ouvraient un pli sous le texte, ou des paragraphes toujours ouverts. Corrigé : `More` est devenu un bouton « i » entouré (cible 44 px), qui ouvre une bulle (attribut HTML `popover`, Échap, clic ailleurs, second clic ; focus au bouton). Placé en fin de la phrase qu'il complète, ou à droite d'un champ (`.field-tip`).
- Défaut : trop de texte par écran. Mots visibles sans clic, avant puis après (même compteur, texte affiché seulement, hors options de liste et texte réservé aux lecteurs d'écran) : Trace sans trace 83 → 59, Trace avec trace 144 → 100, Préparer (étape Objectif) 182 → 125, Explorer 60 → 43, Météo avant demande 138 → 89, Météo avec résultat 642 → 593 (non retouchée : trois niveaux de l'agent `meteo`), `/fr/sources` 2234 → 2003, `/fr/securite` 352 → 266, `/fr/hors-ligne` 111 → 85, `/fr/suivi` 60 → 60 (déjà minimal). Un test (`panneau.spec.ts`) garde les plafonds par onglet.
- Laissé en clair, jamais mis dans une bulle : « Couleurs : raideur du chemin, pas la pente du terrain », « Ne dit rien du danger de ta sortie », « Non coté… ne veut pas dire facile », le 112, les limites des cotations et des bulletins, la source et la licence de Météo-France.
- Laissé : `RoutesSection.tsx` et la fiche d'itinéraire (autre agent) gardent leur `<More>`, qui prend la nouvelle forme sans autre changement ; la table de `/fr/sources` garde ses quatre colonnes (source, usage, producteur, licence : rien à retirer sans perdre une source) ; les `<details>` de contenu (méthode et vitesses, détail heure par heure, modèles) restent des plis, ce ne sont pas des notes.
- Point d'attention : un texte ancré dans un `<p>` contient aussi le texte de la bulle fermée ; les tests qui cherchent un paragraphe entier utilisent `exact: false`.

