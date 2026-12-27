# Refontes d'AlpiSafe

Tout ce qui concerne les refontes de l'interface est ici, dans l'ordre où elles ont été demandées. Une conception plus récente prime sur les précédentes ; les anciennes restent pour retrouver une décision.

**En vigueur** : la section 24 du prompt maître, avec le [parcours guidé](2026-12-23-parcours-guide-design.md) (`/fr/preparer`) et la [carte réduite](2026-12-24-carte-simple-design.md) (`/fr/carte`). Couleurs actuelles, palette « Braise » : [`design-system.md`](../design-system.md).

| Date | Refonte | Ce qu'il en reste |
|---|---|---|
| 30/11/2026 | [Carte à même la page](2026-11-30-carte-a-meme-la-page-et-preparation-design.md) | Dépassée par les dispositions suivantes |
| 03/12/2026 | [Ergonomie « Brun et sauge »](2026-12-03-ergonomie-brun-et-sauge-design.md) | Couleurs remplacées par Glacier |
| 08/12/2026 | [Refonte « Glacier »](2026-12-08-refonte-glacier-design.md) et sa [maquette](2026-12-07-refonte-glacier.html) | Couleurs remplacées par les nuances de gris, sauf sur l'accueil |
| 18/12/2026 | [Préparer à gauche, carte à droite](2026-12-18-preparation-carte-laterale-design.md) | Reprise dans l'atelier `/fr/carte/outils` |
| 21/12/2026 | [Trace et Explorer, une question par écran](2026-12-21-trace-explorer-design.md) | Rangement repris dans l'atelier |
| 22/12/2026 | [Carte en fenêtre flottante](2026-12-22-carte-flottante-design.md) | Retirée le jour même par le configurateur |
| 22/12/2026 | [Configurateur de sortie](2026-12-22-configurateur-carte-design.md) | Disposition de `/fr/carte/outils` ; remplacé par le parcours guidé pour préparer une sortie |
| 23/12/2026 | [Parcours guidé en six pages](2026-12-23-parcours-guide-design.md) | **En vigueur** |
| 24/12/2026 | [Carte réduite et accès direct à la météo](2026-12-24-carte-simple-design.md) | **En vigueur** |

## Suivi

- [Journal de relecture](refonte-relecture.md) : ce qui a été relu et corrigé après chaque fusion, tenu par l'agent [`refonte`](../../.claude/agents/refonte.md).
- Textes d'origine des anciens prompts (brief du 18/12, sections 23 et 24 d'avant) : [`ALPISAFE-refonte-archives.md`](../../../ALPISAFE-refonte-archives.md), dans le dossier parent du projet, hors du dépôt.

## Où est le code

Le code n'est pas ici : il est rangé par fonctionnalité, voir « Où modifier quoi ? » dans le [README](../../README.md). Les conceptions qui portent sur une seule fonctionnalité (météo, refuges, checklist…) restent dans `docs/superpowers/specs/`.
