# Briefing à l'écran : « Ce qui a changé » et « À vérifier » (15/12/2026)

## Intention
La fiche imprimable porte déjà ces deux rubriques (`2026-12-15-fiche-ce-qui-a-change-design.md`). La personne doit aussi les lire dans l'application, au moment de relire sa sortie avant de partir, sans télécharger la fiche.

## Décidé avec la personne
- Place : un bloc « Briefing » en haut de l'étape « Fiche », avant « Emporter la sortie ».
- Même texte à l'écran et sur la fiche : une seule fonction calcule les deux listes.

## Approches envisagées
1. **En haut de l'étape « Fiche » (retenue)** : c'est la relecture finale ; « À vérifier » rassemble des manques de toutes les étapes.
2. Dans l'étape « Conditions », à côté de la météo et des avalanches : « Ce qui a changé » y irait bien, mais « À vérifier » (cotation, date, point de demi-tour) y serait hors sujet.

## Construction
- `src/domain/outing/briefing.ts` : `buildBriefing(...)` rend `{ changes, toVerify }` ; `sheet.ts` l'utilise au lieu de son calcul en ligne.
- La lecture des contours GLAMOS sort de `ExportSection` vers un hook partagé ; le Briefing et l'export reçoivent les mêmes données. Toujours lus seulement si la trace touche le Valais.
- Écran : listes simples, la source et l'avertissement « observation récente » sous les glaciers, la phrase finale de « À vérifier ». Pas de couleur seule pour porter l'information.

## Ajouté en vérifiant le rendu
- Les glaciers sont triés du plus proche au plus éloigné du tracé (avant : ordre des fichiers GLAMOS, le glacier traversé pouvait arriver en dernier). Vaut aussi pour la fiche imprimable.
- Pendant la lecture des contours, l'écran dit « Lecture des contours des glaciers… » au lieu d'annoncer un échec.

- À l'écran, seuls les 3 glaciers les plus proches sont listés ; les autres sont repliés sous « Voir les N autres glaciers » (jamais supprimés). La fiche imprimable garde toute la liste.

## Hors champ
Autres massifs, rayon de 2 km (toujours à faire valider), tri ou priorité des manques.
