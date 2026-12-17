# Page outil « Préparer son sac et sa checklist de montagne » (17/12/2026)

## Intention

Cinquième ressource éditoriale du sprint 7 (SEO). Une page statique `/fr/outils/sac-et-checklist` décrit ce que l'étape « Équipe » de l'onglet Préparer fait déjà : le sac et son poids, la checklist et ses modèles, la déclaration DVA, pelle et sonde par participant. Aucune fonction nouvelle.

## Objectifs, non-objectifs

- Objectif : une page indexable (quand l'indexation sera ouverte) qui renvoie vers l'onglet Préparer.
- Non-objectifs : aucune liste de matériel recommandée, aucun poids conseillé, aucun texte recopié des listes du CAS ou de la FFRandonnée (liens seulement).
- Anti-objectif : laisser croire qu'AlpiSafe juge un sac, une liste ou une équipe, ou qu'une déclaration DVA vaut contrôle.

## Approches

1. Page statique sur le gabarit `TextPage`, comme les pages GPX, météo et refuges (retenue : même structure, textes déjà relus dans `fr.pack`, `fr.checklist`, `fr.party`).
2. Page avec une liste de matériel type : écartée, AlpiSafe ne sait pas ce qu'il faut emporter et la reprise des listes publiées attend l'accord de leurs éditeurs.
3. Section ajoutée à la page Sécurité : écartée, elle ne serait pas une ressource à part entière.

## Conception

- `src/app/[lang]/outils/sac-et-checklist/page.tsx`, toujours présente (rien ne dépend d'un service extérieur).
- Bouton « Ouvrir l'onglet Préparer » vers `panelHref("sortie")`.
- Sections : le sac ; la checklist (avec les listes publiées, en liens, depuis `PUBLISHED` de `src/domain/outing/checklist.ts`) ; le matériel d'avalanche (`PIECES` de `party-check.ts`) ; ce qu'AlpiSafe ne fait pas ; ce qui part de l'appareil (rien) ; sources.
- Les nombres viennent des constantes de `pack.ts` et `checklist.ts`.
- `PUBLIC_PATHS`, sitemap, lien du pied de page, liens croisés avec les autres pages outils.

## Laissé au constructeur

Formulation exacte des puces, dans le ton des autres pages outils.
