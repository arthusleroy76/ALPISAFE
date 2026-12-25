# Préparer à gauche, carte à droite : pilote météo et carte (conception)

Date : 18 décembre 2026. Demande de la personne : refondre les pages du site sans toucher à l'accueil, en commençant par la météo et la place de la carte. La sortie est le fil conducteur ; l'interface aide à décider, y compris à ne pas partir.

## Ce que montre l'audit

Observé dans le navigateur, à 1440 × 900, avec la trace de démonstration :
- la carte occupe 72 % de la largeur à l'étape Conditions, la préparation tient dans 400 px ;
- cette étape fait 3 985 px de haut pour 676 px visibles, soit environ six écrans : la prévision, ses limites, la comparaison et trois bulletins ont le même poids ;
- le titre « Carte des Alpes en 2D et 3D » reste en haut de la préparation : ni le nom de la sortie, ni sa date, ni son secteur ne sont visibles ;
- la date de la sortie et le jour affiché par la prévision sont indépendants : rien ne dit que la prévision montre aujourd'hui alors que la sortie est samedi.

Déduit du code :
- masquer le panneau le retire de la page, la position de lecture n'est pas restaurée explicitement ;
- le jour choisi et la comparaison sont perdus quand on change d'onglet ;
- enregistrer n'est possible qu'à la dernière étape, et reporter n'existe pas.

À garder tel quel : les sources datées, les états de panne, le bulletin d'avalanche sans couleur maison, l'absence de score, le style Glacier (encre, traits fins, pilules, une seule police).

## Plan par branche

| Branche | Question | Visible d'emblée | Secondaire | Action principale | États particuliers | Carte |
|---|---|---|---|---|---|---|
| Objectif | Quel projet ? | nom, activité, date, jours | échelles de cotation | Enregistrer la préparation | date passée, jours illisibles | latérale |
| Conditions, Météo | Quelles conditions ? | lieu, altitude, jour, phénomènes écrits, limites | tableau horaire, modèles, comparaison | Demander la prévision | panne, quota, ancienne, autre point, date hors prévision | latérale, choix du point |
| Itinéraire | Quel itinéraire, quel horaire ? | horaire estimé, passages, demi-tour | méthode, variante | Ajouter un point de passage | sans altitude, coupure, plusieurs jours | latérale, curseur partagé |
| Équipe | Qu'est-ce qu'il nous manque ? | ce qui n'est pas noté | modèles de liste, poids | Ajouter | rien de noté | masquée par défaut |
| Fiche | Qu'est-ce qu'on emporte et partage ? | briefing, export | sorties enregistrées | Enregistrer | échec d'enregistrement | masquée par défaut |
| Trace, Explorer | Où ? | import, recherche | couches | Importer, chercher | inchangés | la carte reste l'espace principal |

Ce lot traite Conditions, Météo, l'en-tête de la sortie, la carte, puis Itinéraire, Équipe et Fiche.

## Décisions

### Carte : trois états
- `side` : le panneau prend 60 % de la largeur sur Préparer et Météo (`clamp(25rem, 60%, calc(100% - 23rem))`), 25 rem ailleurs. `large` : le panneau s'efface. `hidden` : le panneau prend tout, seulement sur Préparer et Météo.
- Sans choix de la personne, la carte est latérale, sauf à Équipe et Fiche où elle est masquée. Un choix vaut ensuite pour toutes les étapes.
- La carte n'est jamais démontée : trace, centre, zoom, couches et 2D/3D restent. Quand elle est couverte, on ne change pas son cadrage.
- Commandes écrites, au clavier comme à la souris : « Agrandir la carte », « Masquer la carte », « Rouvrir la carte », « Revenir à la préparation » (ou « à la météo », « à la trace », « à la recherche »).
- ~~Pas de séparateur à faire glisser~~ : remplacé le 21/12 par un séparateur réglable (voir `docs/refonte/2026-12-21-trace-explorer-design.md`).
- La position de lecture est gardée par vue (onglet et étape).
- Téléphone : Préparer et Météo s'ouvrent en grand, avec une bascule « Voir la carte » / « Revenir à la préparation » dans la poignée.
- Carte agrandie : un bandeau court garde les alertes de la sortie, avec « Voir le détail ».

### Météo : trois niveaux
1. À lire d'abord : jour affiché et lien avec la date de la sortie, lieu, altitude de la prévision, heure de la demande, phénomènes écrits dans la prévision, limites.
2. À comparer : une frise heure par heure ; l'heure choisie montre ses valeurs et l'écart avec l'heure choisie juste avant. Les heures de la sortie et les passages y sont marqués quand la date, le départ et l'horaire le permettent.
3. À approfondir : tableau complet, comparaison des modèles, modèles et mises à jour, repliés.
- « Phénomène » : un code météo de précipitation, brouillard ou orage écrit par le modèle. Aucun seuil de vent, de froid ou de neige n'est inventé ; les extrêmes sont donnés avec leur heure.
- La date de la sortie choisit le jour affiché. Hors de la prévision, aucune valeur n'est montrée avant que la personne choisisse un autre jour, et c'est écrit.
- La prévision d'un ancien point est repliée et nommée comme telle.

### Sortie : en-tête et report
- En-tête compact : nom, secteur (écrit par la personne, sinon coordonnées du départ), date, étape, état d'enregistrement.
- « Enregistrer la préparation » à toutes les étapes. États : jamais enregistrée, changements non enregistrés, enregistrement en cours, enregistrée à telle heure, échec.
- « Reporter ou annuler » : choisir une autre date, reporter sans date, annuler, laisser en brouillon. L'état est gardé dans la sortie enregistrée (`status`, absent des anciennes). Aucune autre course n'est proposée.

#### Réalisation (18/12/2026, branche `sortie/entete-et-report`)
- `SavedOuting.status` (`preparation`, `reportee`, `annulee` ; absent ou inconnu : préparation) et `Details.area` (80 caractères) ; `SAVED_VERSION` reste 1. Logique dans `src/domain/outing/status.ts` (lecture, issues du report, empreinte pour « changements non enregistrés »).
- `useSaveOuting` partage entre l'en-tête et « Garder la sortie » un seul envoi à la fois et une même version de référence (la dernière enregistrée ou ouverte). La comparaison ne relit pas les GPX : les textes sont comparés tels quels.
- Les issues du report enregistrent d'abord sur l'appareil ; l'état à l'écran ne change qu'après la fin de la transaction, donc un refus laisse l'état d'avant. « Rétablir » remet l'état et la date d'avant, et enregistre.
- Secteur et état (reportée, annulée) ajoutés à « Ta sortie » dans la fiche. Le briefing à l'écran n'en parle pas : il liste ce qui a changé et ce qui reste à vérifier, pas l'identité de la sortie.
- Exemple de la demande corrigé : le 20 décembre 2026 est un dimanche.

### Assemblage et contrôle du rendu (18/12/2026)
Les écrans ont été regardés en 1440, 1024 et 375 pixels, en clair et en sombre, avec une prévision réelle sur la trace fictive. Cinq corrections en sont sorties :
- l'alerte de la carte agrandie réunit tous les phénomènes des heures de la sortie ; avant, elle ne citait que le premier (« Neige faible »), alors que des averses fortes suivaient ;
- les phénomènes et les extrêmes passent avant le lieu, l'altitude et la source ;
- la bande horaire s'ouvre sur l'heure choisie, sinon sur le départ, et non sur 0 h ;
- l'en-tête tient sur deux lignes dès 1100 pixels de large (116 pixels de haut au lieu de 144) ;
- les boutons d'étape restent sur une ligne sur téléphone.

Reste à régler : à 375 pixels de large, la clé des pentes calculées passe en partie sous les boutons de vue (les mots « orange » et « mauve » sont cachés). Ce défaut existait avant ce lot.

### Itinéraire, Équipe et Fiche (18/12/2026)
- Itinéraire : horaire, points de passage, puis plan B ; les refuges, les étapes et la variante viennent après. La durée se lit à côté de l'heure de départ quand la largeur le permet.
- Équipe et Fiche : deux colonnes quand la carte est masquée, une seule sinon.
- Les modèles de liste et le matériel gardé sont repliés, avec leur nombre dans le titre. Les alertes d'échec restent hors du repli.
- Fiche : « À vérifier » passe avant « Ce qui a changé » à l'écran. La fiche imprimable garde son ordre.
- Un seul bouton principal d'enregistrement, celui de l'en-tête. Celui de Fiche reste, en secondaire, avec le nom de la sortie.

## Suite
Trace et Explorer, puis les pages de texte et la page de suivi. L'accueil reste tel quel.

## Pages de texte (21/12)

Le gabarit `TextPage` mangeait le premier écran : titre de 252 px, nappe de 16 rem, puis 6 rem de marge, soit un texte qui commençait à 796 px sur `/fr/securite` (1440×900) et à 1039 px sur `/fr/outils`. Maintenant : titre de 2,25 à 4,5 rem (poids 400, interlettrage −0,05 em gardés), nappe de 3 à 4,5 rem toujours sous le titre et arrêtée avec « réduire les animations », phrase d'ouverture plus petite. Un corps qui contient un tableau passe sur une seule colonne, le sommaire devient un bandeau collant au-dessus ; sur téléphone, le sommaire est une ligne qui défile dans son bandeau (cibles de 44 px). Premier texte à 1440×900 / 1280×800 / 375×812 : securite 327 / 311 / 332 px (avant 796 / 633 / 663), sources 388 / 372 / 332 (avant 796 / 746 / 789), outils 395 / 374 / 355 (avant 1039 / 971 / 628). Parcours : `tests/e2e/pages-texte.spec.ts`.

## Recherche : ce qui a changé une décision
- Ryan, Rigby et Przybylski (2006), autonomie et compétence → étapes libres, état factuel de la préparation, report réversible → limite : étude sur le jeu, pas sur la montagne ; à observer avec de vraies personnes.
- Nielsen Norman Group, limites de 0,1, 1 et 10 secondes → l'appui répond tout de suite, « Enregistrement en cours » ne dit jamais « enregistré » → test : réponse lente simulée.
- W3C, WCAG 2.3.3 (niveau AAA) → aucune information portée par le mouvement → test : `prefers-reduced-motion`.
- Open-Meteo, altitude tirée d'un modèle de terrain à 90 m → altitude de la prévision toujours affichée à côté du point haut de la trace, sans correction maison → limite : la documentation ne dit pas comment le vent est ajusté.
- Outer Wilds, journal de bord (sources de joueurs) → distinguer ce qui est noté de ce qui reste à vérifier → on n'emprunte ni quête ni récompense.

## À faire relire par une personne qualifiée avant publication
Le résumé des phénomènes, le texte des limites de la prévision, les textes de report.
