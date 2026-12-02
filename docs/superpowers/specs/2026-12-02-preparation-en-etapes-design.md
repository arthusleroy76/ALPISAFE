# Préparer une sortie en étapes (conception)

Date : 2 décembre 2026. Demande de la personne : « trop de petits endroits où répondre, d'onglets… tout mieux positionné par rapport au regard humain et à un pro de l'alpinisme », interface « plus ludique et compréhensible ». Maquette A choisie (une étape à la fois, tout y est).

## Pourquoi
L'onglet « Sortie » est une pile de dix sections dans l'ordre où nous les avons codées, pas dans celui où une course se prépare. Rien ne dit où l'on en est ni ce qu'il reste à renseigner. Les réponses sont de petits ronds et de petits champs.

## Objectifs
- Un parcours dans l'ordre d'un guide : ① Objectif, ② Conditions, ③ Itinéraire, ④ Équipe, ⑤ Fiche.
- Une étape à la fois, avec la progression en haut et « Précédent / Suivant » en bas, sous le pouce.
- Pour chaque étape : ce qu'il reste à renseigner, écrit en clair.
- Grosses cibles à toucher (au moins 44 px), libellés en mots simples.

## Hors objectifs, et contre-objectifs
- **Aucun score, aucun feu vert, aucune barre qui se remplit vers « prêt ».** « Rien à renseigner ici » ne veut pas dire « sûr » : le texte le dit. Le ludique porte sur l'usage (repères, pictos, phrases courtes), jamais sur le jugement du danger.
- Aucun calcul métier ne change (horaire, cotation, sac, fiche).
- Pas de question à la fois (maquette B écartée : trop long, on perd la vue d'ensemble).

## Approches (retenue : 1)
1. **Parcours en étapes** (choisi) : le panneau « Sortie » devient « Préparer », découpé en cinq étapes.
2. Page de cartes repliables avec bandeau d'état : tout reste visible, page longue. Écartée.
3. Retouche légère (5 onglets → 3, réordonner) : le défaut de fond reste. Écartée.

## Où va chaque section actuelle
| Étape | Contenu |
|---|---|
| ① Objectif | Ta sortie (activité, date, jours), Cotation |
| ② Conditions | Bulletin d'avalanche et météo (les mêmes blocs que l'onglet Météo, qui reste) |
| ③ Itinéraire | Horaire estimé, Points de passage, Plan B, Variante |
| ④ Équipe | Participants avec DVA, pelle, sonde (gros boutons), Checklist, Sac et poids |
| ⑤ Fiche | Fiche, GPX, enregistrement sur l'appareil |

Refuges et webcams restent dans « Lieux » pour ce chantier.

## Conception
- **Domaine pur** `src/domain/outing/steps.ts` : `STEPS`, `stepGaps(outing)` rend, par étape, la liste de ce qui reste à renseigner (activité non précisée, date vide, aucun participant, DVA non renseigné pour N personnes, etc.). Elle ne rend jamais de score ni de booléen « prêt ».
- **Interface** : `OutingPanel` affiche l'étape courante, une barre d'étapes (boutons, `aria-current="step"`) et un pied « Précédent / Suivant ». L'étape est dans l'adresse (`?onglet=sortie&etape=equipe`) et dans l'état de la sortie (`useOuting.step`), donc elle reste la même quand on change d'onglet. Comme pour les onglets, l'adresse est réécrite (`replaceState`) : le bouton « retour » du navigateur ne parcourt pas les étapes.
- **Participants** : une carte par personne ; DVA, pelle et sonde en trois boutons-bascule (`role=radiogroup` conservé pour les lecteurs d'écran), même modèle de données qu'aujourd'hui.
- **Vocabulaire** : « Ta sortie » devient « Objectif », « Sortie » devient « Préparer » (onglet et adresse acceptent l'ancien nom).
- **Conditions** : les blocs météo et bulletin sont extraits en composants réutilisables et montrés dans l'étape ②.

## Lots (un commit chacun, tests d'abord)
1. Cadre en étapes, réordonnancement, `stepGaps`, étape dans l'adresse. Sections inchangées.
2. Participants en cartes à gros boutons ; pictos et phrases simples par étape.
3. Étape « Conditions » (météo et bulletin intégrés).
4. Ensuite seulement : regrouper « Couches » et « Lieux », puis la fiche imprimable (impression à vérifier).

## Risques
- Les parcours e2e actuels cherchent les sections dans « Sortie » : à mettre à jour lot par lot. Les ancres (`région « Ta sortie »`) peuvent rester les mêmes pour limiter les casses.
- Écran de téléphone : le panneau est déjà une feuille ; le pied fixe ne doit pas cacher le dernier champ.
- Les textes d'état doivent passer le contrôle « pas de verdict » (test sur les mots `prêt`, `sûr`, `complet`, `OK`).

## Laissé au réalisateur
Pictos exacts, libellés des boutons, animations discrètes (respect de `prefers-reduced-motion`).

## Mes appels (à relire)
Le découpage des cinq étapes et la place de chaque section ; garder l'onglet Météo ; refuges et webcams hors chantier ; ordre des lots.

## Réalisé le 2/12 (lot 1)
Cadre en cinq étapes, barre d'étapes collée sous les onglets, pied « Précédent / Suivant » collé en bas, liste « À renseigner ici » par étape, adresse `?etape=`. `DetailsSection` est coupée en deux : « Ta sortie » (étape Objectif) et « Participants » (étape Équipe, `PartySection`). L'étape Conditions renvoie vers l'onglet Météo (l'intégration viendra au lot 3). L'onglet garde son nom « Sortie » jusqu'au lot 2 : renommer en « Préparer » casserait inutilement les parcours.
Écarts avec la note : pas d'« Objectif » renommé dans la section (elle reste « Ta sortie »).

## Réalisé le 2/12 (lot 2)
Participants en cartes (`PartySection`) : nom, « N sur 3 renseigné(s) » (un compte de saisie, jamais un verdict, `describeProgress`), puis DVA, pelle et sonde en trois gros boutons (`?` non renseigné, `✔` déclaré, `✖` non fait), 52 px de haut, choix marqué par la bordure, le gras et le symbole, pas par une couleur de feu vert. Les boutons sont de vrais boutons radio (clavier et lecteur d'écran inchangés). L'onglet « Sortie » devient « Préparer » (l'adresse garde `onglet=sortie`). Pas de pictos par étape : les pastilles numérotées suffisent ; à reprendre seulement si la personne le demande.

## Réalisé le 2/12 (lot 3)
L'étape Conditions montre le même panneau « Météo d'un point » et le bulletin d'avalanche que l'onglet Météo (un seul `WeatherPanel`, donné à `OutingPanel` par `MapExplorer`). Le point choisi est le même dans les deux endroits. Le repère du point et le choix en touchant la carte ne valent que dans l'onglet Météo ou dans l'étape Conditions (`weatherShown`). Rien ne part sans un geste : parcours dédié. Sans météo branchée, l'étape ne montre que le texte.

## Réalisé le 2/12 (lot 4)
Quatre onglets au lieu de cinq : Trace, Préparer, Explorer, Météo. « Explorer » réunit « Lieux » (recherche, refuges, webcams, massifs) puis « Couches de la carte » (pentes et légende), sur un seul défilement. Les anciennes adresses `?onglet=couches` et `?onglet=lieux` ouvrent Explorer (`OLD_ADDRESSES` dans `panel-tab.ts`) ; l'adresse écrite est `?onglet=explorer`. La recherche reste en haut : c'est le premier geste sur téléphone. Les couches viennent après, car elles ne servent qu'une fois la carte lue.
