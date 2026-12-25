# Prompt maître évolué (document de travail)

Rédigé le 25/12/2026, d'après le prompt maître d'origine et les fichiers du projet lus ce jour-là. Ce document ne remplace pas l'original et le site ne l'utilise pas.

**Original, laissé intact** : [`ALPISAFE-prompt-maitre.md`](../../../ALPISAFE-prompt-maitre.md), dans le dossier parent du projet, hors du dépôt. Le lien fonctionne depuis le dossier principal du projet ; depuis un worktree git, ouvre le fichier directement dans le dossier parent. Il n'est pas copié ici, car le dépôt est public et l'original contient l'adresse du formulaire d'enquête. Les anciens prompts de refonte sont à côté, dans [`ALPISAFE-refonte-archives.md`](../../../ALPISAFE-refonte-archives.md).

**Pourquoi ce fichier est bien la référence** : son titre est « ALPISAFE — Prompt maître pour Claude Code », et `docs/reste-a-faire.md`, `docs/reprise.md` et neuf fiches d'agents le citent par ce nom ou par ses numéros de section (§).

Les conceptions de refonte successives sont réunies dans [`docs/refonte/`](../refonte/README.md).

Les priorités qui découlent de ce document sont dans la [feuille de route](feuille-de-route.md).

## 1. Ce que demande le prompt maître d'origine

La section 24 (23/12/2026) prime sur les anciens prompts de refonte. Les règles de sources, de sécurité, de budget et de fusion des autres sections restent valables.

| Sujet | Exigence | § |
|---|---|---|
| Vision | Comprendre un itinéraire, préparer une sortie, partager sa progression, acheter et vendre du matériel ; à long terme, un « jumeau numérique vivant des Alpes » | 2 |
| Carte | Tout l'arc alpin, 2D et 3D sur un vrai relief, fond IGN ou Topo Alpes, couches avec source et couverture | 4 |
| Sortie | Activité, date, topo, GPX ou tracé, profil, variante, plan B, étapes, fiche exportable | 5, 8 |
| Cotations | Référentiel publié par activité, avec source et date ; « non coté » n'est pas « facile » | 5 |
| Météo | Source, mise à jour, validité ; prévision, mesure, calcul et témoignage distincts | 6 |
| Avalanches | Bulletins officiels ; jamais de niveau régional projeté sur une pente, jamais d'estimation pour combler un manque | 6 |
| Climat | « Qu'est-ce qui a changé depuis la publication de ce topo ? » | 7 |
| Suivi GPS | Action explicite, liens révocables, âge du dernier point, jamais présenté comme un secours | 9 |
| Marketplace | Annonces et mise en relation, sans paiement réel ; règles sur le matériel sensible avant l'ouverture | 10 |
| Communauté | Signalements datés, préparation partagée, outils pour clubs, guides et gardiens | 11 |
| SEO et ressources | Pages utiles, pas de pages creuses, sources et dates visibles | 12, 13 |
| Sources | Licence, coût et quota vérifiés avant tout branchement | 14 |
| Parcours « Préparer » | Six pages, une décision par page, toutes ouvertes à tout moment | 24 |
| Direction artistique | Nuances de gris hors accueil, couleur réservée à l'information, peu de texte | 24.5 |

**Non négociable (§ 16, 22.6 et 24.6)** : jamais « sûr », « validé » ni « prêt à partir » ; ni feu vert, ni score, ni classement de risque. Chaque donnée affiche sa source, sa date et ses limites. Une donnée absente est dite absente. Aucune information officielle ou de sécurité derrière un paiement.

## 2. Ce qui existe, et ses limites

« En place » veut dire : présent dans le code et couvert par des tests automatiques. Cela ne dit rien d'un essai sur le terrain ou sur un vrai téléphone.

| Module | En place | Limites constatées |
|---|---|---|
| [Carte](../../src/features/carte/) | Carte simple `/fr/carte` ; atelier complet `/fr/carte/outils` : 2D/3D, fonds, couches, pentes et orientations calculées | Pentes, photo aérienne, traces hivernales et relief LiDAR de l'IGN : France seulement. Pas de carte hors ligne |
| [Météo](../../src/features/meteo-avalanches/meteo/) | Prévision par point, étages d'altitude, comparaison de modèles, nuages et orage, couches animées, mesures de neige en France et en Suisse | Offre gratuite d'Open-Meteo, réservée à un usage non commercial |
| [Avalanches](../../src/features/meteo-avalanches/avalanches/) | Bulletins SLF, Euregio et Carinthie, Météo-France ; croisement avec les pentes de la trace | Le bulletin français demande une clé. Autres pays et versant espagnol des Pyrénées : aucun bulletin branché |
| [Préparation](../../src/features/preparation-sorties/) | Six pages (Lieu, Météo, Conditions, Organisation, Repli, Relire), atelier détaillé, GPX, horaire, variante, sac, checklist, fiche imprimable, enregistrement sur l'appareil | Import GPX seulement (ni KML ni FIT). L'ordre des six pages est une hypothèse, pas encore testée avec des pratiquants |
| [Itinéraires](../../src/features/itineraires/) | camptocamp, sentiers OpenStreetMap, filtres, comparateur sans classement ; Skitour si une clé est posée | Dates des retours camptocamp non reprises, faute d'accord. Skitour jamais essayé avec une vraie clé |
| [Refuges](../../src/features/refuges/) | refuges.info, période d'ouverture déclarée dans OpenStreetMap, lien de réservation | Aucune disponibilité jour par jour |
| [Climat](../../src/features/climat-glaciers/) | Glaciers suisses et du Haut-Adige, recul des fronts, « ce qui a changé » dans la fiche | France, Autriche et reste de l'Italie non couverts |
| [Alertes](../../src/features/alertes/) | Suivi d'une sortie sur l'appareil, changements montrés à l'ouverture du site | Rien en arrière-plan, pas d'e-mail |
| [Hors ligne](../../src/features/hors-ligne/) | Site installable, sorties gardées relues sans réseau | Pas de fond de carte |
| [Comptes](../../src/features/comptes/) et [partage GPS](../../src/features/partage-gps/) | Code et migrations écrits | Éteints par défaut ; attendent l'offre Supabase, la relecture juridique et un essai sur appareils |
| Marketplace | Une page qui dit qu'elle n'est pas ouverte | Aucun catalogue, aucune annonce |
| Communauté | Rien | Dépend des comptes et de la modération |

**Questionnaire** : c'est une enquête externe auprès de pratiquants (53 réponses). Le site n'a ni formulaire d'enquête ni écran de résultats. L'analyse est dans [`analyse-questionnaire-2026-12.md`](../analyse-questionnaire-2026-12.md), le lien entre besoins et fonctionnalités dans [`suivi-questionnaire.md`](../suivi-questionnaire.md).

À ne pas confondre avec le parcours « Préparer », où la personne saisit sa sortie. Son écran de synthèse est la page « Relire » : règles dans `src/features/preparation-sorties/logique/parcours/review.ts`, affichage dans `src/features/preparation-sorties/composants/relecture/`. Il classe les réponses en « à vérifier », « pas évalué » et « renseigné », sans score.

## 3. Écarts entre le brief et le projet

| Brief | Projet | Nature de l'écart |
|---|---|---|
| Partage de la progression (§ 9) | Code présent, éteint | Décision et accès extérieurs |
| Marketplace (§ 10) | Page d'attente | Non commencé |
| Signalements et préparation partagée (§ 11) | Absents | Dépend des comptes |
| Bulletins de tous les pays alpins (§ 6) | Suisse, Euregio, Carinthie, France | Couverture partielle |
| KML et FIT « ensuite » (§ 5) | GPX seulement | Prévu plus tard dans le brief |
| Heatmap de fréquentation (§ 4) | Absente | Aucune source ouverte vérifiée |
| Traces GPX ouvertes gardées en stock (§ 5) | Absentes | Licences à vérifier une par une |
| Autres langues (§ 12) | Français seulement | Prévu plus tard dans le brief |
| Essais sur vrais appareils (§ 19) | Mesures de laboratoire et téléphone simulé | Vérification manquante |
| Enquête : 53 réponses (§ 24.2) | Les § 22.2 et `suivi-questionnaire.md` citent encore 51 réponses | Chiffres à accorder |

## 4. Propositions d'évolution

**Ce sont des propositions. Aucune n'est validée ni développée.** Chacune attend ta décision.

1. **Tester le parcours « Préparer » avec des volontaires de l'enquête** avant d'ajouter des fonctions. Le brief dit lui-même que l'ordre des pages est une hypothèse.
2. **Rendre visibles les trous de couverture** : une page qui dit, par pays, quels bulletins, mesures et refuges sont branchés, et lesquels manquent.
3. **Résultats de l'enquête sur le site** : une page publique avec les chiffres agrégés, la taille de l'échantillon et ses biais. Elle irait dans `src/features/resultats-questionnaire/`. Aucune adresse ni réponse libre identifiable.
4. **Alléger `MapExplorer.tsx`** (plus de 1 100 lignes), le composant qui relie presque toutes les fonctionnalités de l'atelier. Un découpage rendrait la carte plus facile à modifier.
5. **Lecture seule d'une sortie pour le groupe**, avant la préparation partagée complète : la plupart des répondants encadrent des sorties.

## 5. Tenir ce document à jour

- L'original reste la source des exigences. Une nouvelle demande s'écrit d'abord dans l'original, puis ici.
- Quand une fonctionnalité arrive ou change, corrige la section 2 et retire l'écart de la section 3.
- Une proposition acceptée passe dans la [feuille de route](feuille-de-route.md), avec un critère de fin.
