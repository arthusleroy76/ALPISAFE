# Page « Outils pour préparer une sortie en montagne » (17/12/2026)

## Intention

Les quatre pages outils (GPX, météo, refuges, sac et checklist) n'ont pas de page parente : `/fr/outils` répond 404 et le fil d'Ariane saute de l'accueil à chaque outil. Une page `/fr/outils` les rassemble et relie entre elles les ressources du sprint 7.

## Objectifs, non-objectifs

- Objectif : une page statique qui liste les outils publiés, avec le titre en lien et l'accroche de chacun.
- Non-objectif : aucun nouvel outil, aucun texte promotionnel.
- Anti-objectif : lister un outil dont le service n'est pas branché (météo, refuges).

## Approches

1. Une liste unique des outils dans le code, lue par la page `/fr/outils` et par le pied de page (retenue : un futur outil s'ajoute à un seul endroit).
2. Page qui écrit les liens à la main, pied de page inchangé : écartée, deux listes à tenir d'accord.
3. Pas de page, fil d'Ariane inchangé : écartée, la hiérarchie des pages reste plate pour les moteurs.

## Conception

- `src/domain/outils.ts` : liste des outils (chemin, titre, accroche), filtrée selon `providers.weather.enabled` et `providers.refuges.enabled`.
- `src/app/[lang]/outils/page.tsx` sur le gabarit `TextPage`.
- Pied de page : les liens des outils viennent de cette liste, plus « Tous les outils ».
- Fil d'Ariane des quatre pages : Accueil › Outils › outil.
- `/fr/outils` dans `PUBLIC_PATHS` et le sitemap.

## Laissé au constructeur

Phrase d'introduction, dans le ton des pages outils.
