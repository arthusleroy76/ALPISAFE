# Architecture fonctionnelle (livrable 5)

**Lu dans le dépôt le 22/12/2026**, branche `worktree-agent-a99b55699e96936d5` (partie de `main` après la fusion de la PR #23). Sources : `src/app/[lang]/`, `src/ui/layout/nav.ts`, `src/features/carte/logique/panel-tab.ts`, `src/features/carte/composants/MapExplorer.tsx`, `src/features/preparation-sorties/logique/sortie/steps.ts`, `src/features/preparation-sorties/composants/atelier/OutingPanel.tsx`, `docs/analyse-questionnaire-2026-12.md` (section 3, personas), `docs/suivi-questionnaire.md`, `docs/architecture.md`.

Ce document décrit ce qui existe réellement dans le code à cette date. Tout ce qui n'y est pas encore est marqué **« prévu »**, avec le numéro du lot de `docs/suivi-questionnaire.md`. Rien n'est vérifié ici sur le site en ligne (pas de parcours lancé dans un navigateur pour ce lot) : seulement le code.

---

## 1. Arborescence des pages

Routage Next.js 16, App Router, un seul segment de langue `[lang]` qui n'accepte que `fr` (`generateStaticParams` ne renvoie que `{ lang: "fr" }` ; toute autre valeur donne une page 404, `src/app/[lang]/layout.tsx`). Exception : la page Refuges & Abris a aussi ses routes `src/app/{en,it,es,de}/refuges`, fermées tant que `NEXT_PUBLIC_REFUGES_LANGUES` ne les ouvre pas. Les adresses ci-dessous s'écrivent donc toutes `/fr/...`. L'**anglais et les autres langues alpines sont prévus** (`docs/roadmap.md`, échéance 12 mois) mais la structure `[lang]` n'est câblée que pour le français aujourd'hui.

```
/fr                         Accueil (scène 3D, défilement, présentation)
/fr/carte                   Carte plein écran + panneau à onglets (détail section 2)
/fr/outils/gpx              Page outil : import/export GPX, profil
/fr/outils/meteo-montagne   Page outil : météo de montagne (présentation, renvoie vers /fr/carte)
/fr/outils/refuges          Page outil : refuges (présentation)
/fr/outils/sac-et-checklist Page outil : checklist et sac (présentation)
/fr/massifs                 Liste des massifs
/fr/massifs/[slug]          Fiche d'un massif
/fr/climat                  Climat, présentation
/fr/climat/glaciers-suisses Avant/après des glaciers suisses (GLAMOS)
/fr/compte                  Création de compte / connexion (onglets) — actif seulement si NEXT_PUBLIC_ACCOUNTS_ENABLED
/fr/compte/retour           Retour des e-mails Supabase (confirmation, etc.)
/fr/compte/nouveau-mot-de-passe  Réinitialisation du mot de passe
/fr/marketplace             Vitrine « pas encore ouverte », hors index des moteurs (robots: noindex)
/fr/securite                Limites, confidentialité, ce qu'AlpiSafe ne remplace pas
/fr/comment-c-est-fait      Qui fait le site, calculs et limites, corrections datées, signaler une erreur
/fr/essai                   Cinq missions pour les volontaires, retour par leur messagerie ; hors menus, noindex, hors sitemap
/fr/sources                 Registre des sources, licences, fraîcheur (public, sert de preuve de fiabilité)
/fr/sorties                 Mes sorties : prochaine, à venir, faites, copie en fichier ; propre à l'appareil, hors index
/fr/hors-ligne              Page de repli du service worker : sorties gardées sur l'appareil, hors index
/fr/mentions-legales        Mentions légales
/fr/design                  Document de travail interne (directions visuelles), hors index
/fr/suivi                   Page privée de suivi, hors index
/fr/programme               Programme reçu par un lien, sans compte, hors index
/fr/[...rest]                Capture-tout : 404 propre pour toute autre adresse sous /fr
```

Pages prévues, non trouvées dans `src/app/[lang]/` à cette date :
- **Espace club** (lot 19) : aucune page.
- **Comparateur d'itinéraires** (lot 10) : aucune page ni composant dédié trouvé sous ce nom.
- **Lien de lecture qu'on peut éteindre** (suite du lot 11) : `/fr/programme` lit un programme écrit dans le lien lui-même, sans serveur ; le lien donné ne se reprend pas.
- **Communauté / forum / heatmap** : aucune page, prévu au sprint 8+ de `docs/roadmap.md`.

## 2. Menus et navigation

Deux groupes d'entrées, construits par `src/ui/layout/nav.ts` et rendus par `src/ui/layout/NavLinks.tsx` :

- **Navigation principale** (`mainNav`) : Carte, Préparer une sortie (libellé court « Préparer »), Météo (seulement si `providers.weather.enabled`), Marketplace. Les trois premières entrées mènent à `/fr/carte` avec un onglet de panneau différent (`panelHref`, section 3) ; Marketplace est une page à part.
- **Navigation secondaire** (`infoNav`) : Sources, Sécurité, Compte (seulement si les comptes sont allumés).

L'entrée active se déduit de l'adresse et, sur la carte, de l'onglet ouvert (`currentNavId`) : l'entrée « Préparer » s'allume sur l'onglet `sortie`, « Météo » sur l'onglet `meteo`, « Carte » sinon.

Les pages `/fr/outils/*` ne sont pas dans ces deux menus : ce sont des pages de présentation autonomes (probablement pour le référencement), qui renvoient vers `/fr/carte`. **À vérifier** : leur lien n'a pas été retrouvé dans `NavLinks.tsx` ni dans un pied de page lu pour ce lot.

## 3. Les onglets du panneau de la carte

Sur `/fr/carte`, l'onglet ouvert s'écrit dans l'adresse (`?onglet=...`, `src/features/carte/logique/panel-tab.ts`) et se restaure au chargement. Quatre onglets (`PANEL_TABS`), affichés par `MapExplorer.tsx` (`TABS`, ligne 86) :

| Onglet (code) | Libellé affiché | Condition | Contenu |
|---|---|---|---|
| `trace` | **Trace** | toujours ; adresse nue de la carte | Import/dessin de GPX, profil, recentrage, partage en direct (si comptes allumés), onglet par défaut |
| `sortie` | **Préparer** | toujours | Les cinq étapes de préparation d'une sortie (section 4) |
| `explorer` | **Explorer** | toujours | Deux vues : **chercher** (refuges, itinéraires de ski, webcams, massifs) et **couches** (météo animée, pentes, glaciers, topo) ; une adresse peut demander une ligne précise dépliée (`PANEL_SECTION_PARAM`) |
| `meteo` | **Météo** | seulement si `providers.weather.enabled` | Prévision heure par heure d'un point, comparaison de modèles, bulletins d'avalanche |

Les anciennes adresses `couches` et `lieux` sont conservées et redirigées vers `explorer` (compatibilité des liens déjà partagés). Si la météo est demandée par adresse mais non branchée, l'onglet `trace` s'ouvre à la place.

## 4. Les cinq étapes de « Préparer » (onglet `sortie`)

Définies dans `src/features/preparation-sorties/logique/sortie/steps.ts`, affichées par `StepBar` et pilotées par `OutingPanel.tsx` :

1. **Objectif** — activité, cotation saisie (jamais déduite), détails de la sortie.
2. **Conditions** — météo du tracé, BERA, neige : c'est l'onglet Météo rejoué dans le contexte de la sortie en cours.
3. **Itinéraire** — horaire par étapes, points de passage, demi-tour et plan B, refuges ajoutés, variante comparée, étapes multi-jours.
4. **Équipe** — participants, checklist de matériel par activité et jours, poids du sac.
5. **Fiche** — briefing (synthèse des changements, glaciers suisses proches), export GPX, fiche HTML imprimable, enregistrement de la sortie (sur l'appareil, et dans le compte si connecté).

Un bloc **Synthèse de la sortie** (`SynthesisSection`, lot 1) s'affiche au-dessus de ces cinq étapes dès qu'une trace est chargée ; repliable, fermé par défaut depuis la PR #20 du 22/12/2026. Il assemble météo, BERA rapporté au tracé, neige, refuges, webcams et liens vers les récits récents, chaque ligne sourcée et datée, avec une liste « à vérifier par toi ».

## 5. Parcours principaux par persona

Personas repris de `docs/analyse-questionnaire-2026-12.md`, section 3. Pour chacun : étapes attendues, page/composant qui y répond aujourd'hui, et ce qui manque.

### 5.1 P1 — Encadrant de club : préparer une sortie pour le groupe

| Étape | Page / composant | État |
|---|---|---|
| Choisir un itinéraire | Onglet Explorer → vue chercher → section itinéraires (`RoutesSection.tsx`, `RoutesFilters.tsx`) ; dans « Préparer », liste de la zone (`ZoneList.tsx`, `ZoneFilters.tsx`) | Présent ; filtres activité, cotation, dénivelé, altitude (lot 8, en ligne) ; les mêmes dans Préparer, pas en ligne |
| Charger le tracé dans la préparation | Bouton « Préparer » depuis Trace (`openTab("sortie")`, `MapExplorer.tsx:665`) | Présent |
| Voir la synthèse (météo, BERA, neige, refuges, récits) | `SynthesisSection` en tête de l'onglet Préparer | Présent (lot 1, en ligne) |
| Caler l'horaire, le plan B, les refuges | Étape Itinéraire (`ScheduleSection`, `TurnaroundSection`, `HutsSection`) | Présent |
| Préparer la checklist du groupe | Étape Équipe (`ChecklistSection`, `PackSection`, `PartySection`) | Présent |
| Partager la préparation aux participants sans compte | Bloc « Donner le programme » (`ShareProgramme.tsx`) sur « Relire », page `/fr/programme` | Présent (lot 11, version sans compte) ; le lien ne s'éteint pas |
| Imprimer / exporter une fiche pour le groupe | Étape Fiche (`ExportSection`, `BriefingSection`) | Présent (fichier HTML autonome, PDF vu en test manuel le 2/12, pas vérifié sur toutes les imprimantes) |

### 5.2 P2 — Expert autonome : vérifier les conditions la veille

| Étape | Page / composant | État |
|---|---|---|
| Comparer plusieurs modèles météo en altitude | Onglet Météo (`ModelComparison.tsx`, `WeatherTimeBar.tsx`) et étape Conditions de la préparation | Présent (lot 2, étages d'altitude, en ligne) |
| Lire le BERA rapporté aux orientations du tracé | `AvalancheSection.tsx`, pentes et orientations (`SlopesLegend.tsx`) | Présent pour le calcul des pentes ; le croisement BERA × orientation du tracé est **prévu** (lot 12, à faire) |
| Voir la neige mesurée (pas seulement modélisée) | `SnowDepth.tsx` | Présent, mesures SLF Suisse seulement (lot 3, en ligne) ; **aucune mesure en France faute de source vérifiée** |
| **Comparer deux à quatre itinéraires côte à côte** | — | **Manque** (lot 10, à faire) |
| **Recevoir une alerte si le bulletin change après la préparation** | — | **Manque** (lot 4, bloqué par l'ouverture des comptes) |

### 5.3 P1/P3 — Partager avec le groupe (hors club, un proche)

| Étape | Page / composant | État |
|---|---|---|
| Partager sa position en direct pendant la sortie | `SharePanel.tsx`, `useLiveShare.ts`, liens Garmin | Code présent, **éteint en ligne** (comptes désactivés en production) |
| Lien de lecture du programme pour un participant sans compte | `/fr/programme` (`ProgrammePage.tsx`) | Présent (lot 11, version sans compte) |
| Exporter une fiche imprimable à donner à un proche | Étape Fiche | Présent |

### 5.4 Consulter hors ligne sur le terrain

| Étape | Page / composant | État |
|---|---|---|
| Installer l'application | Service worker, manifeste (lot 5, en ligne, PR #12) | Présent |
| Ouvrir une sortie déjà gardée sans réseau | `/fr/hors-ligne`, `OfflineOutings.tsx`, sorties en IndexedDB (`outing-store.ts`) | Présent, avec la date des données gardées |
| **Voir la carte (tuiles) sans réseau** | — | **Manque** ; licences des tuiles IGN/OpenFreeMap/Mapterhorn à reconfirmer avant toute mise en cache hors ligne (`sources-et-licences.md`) |
| **Recevoir une alerte si une sortie gardée devient périmée** | — | Partiel : la date est affichée, mais aucune alerte active |

### 5.5 Encadrant de club multi-activités (espace club)

| Étape | Page / composant | État |
|---|---|---|
| Un outil commun pour escalade, randonnée, courses d'arête et grandes voies | Filtres d'itinéraires par activité (lot 8) | Partiel : la recherche existe, rien de spécifique à un club |
| **Sorties du club, participants, fiches partagées** | — | **Manque** (lot 19, à faire ; dépend des comptes et des rôles) |
| **Recherche de partenaires disponibles** | — | **Manque** (lot 17, à faire ; dépend des comptes et de la modération) |

## 6. Schéma Mermaid — pages

```mermaid
flowchart TD
  Accueil["/fr (accueil)"] --> Carte["/fr/carte"]
  Accueil --> Outils["/fr/outils/*\n(gpx, météo-montagne, refuges, sac-et-checklist)"]
  Accueil --> Massifs["/fr/massifs"]
  Accueil --> Climat["/fr/climat"]
  Accueil --> Marketplace["/fr/marketplace\n(vitrine, pas ouverte)"]
  Accueil --> Securite["/fr/securite"]
  Accueil --> Sources["/fr/sources"]

  Massifs --> MassifSlug["/fr/massifs/[slug]"]
  Climat --> Glaciers["/fr/climat/glaciers-suisses"]

  Carte --> OngletTrace["Onglet Trace"]
  Carte --> OngletPreparer["Onglet Préparer"]
  Carte --> OngletExplorer["Onglet Explorer"]
  Carte --> OngletMeteo["Onglet Météo\n(si branchée)"]

  OngletExplorer --> ExpChercher["Vue chercher\n(refuges, ski, webcams, massifs)"]
  OngletExplorer --> ExpCouches["Vue couches\n(météo, pentes, glaciers, topo)"]

  OngletPreparer --> EtapeObjectif["1. Objectif"]
  OngletPreparer --> EtapeConditions["2. Conditions"]
  OngletPreparer --> EtapeItineraire["3. Itinéraire"]
  OngletPreparer --> EtapeEquipe["4. Équipe"]
  OngletPreparer --> EtapeFiche["5. Fiche"]

  Compte["/fr/compte\n(si comptes allumés)"] --> CompteRetour["/fr/compte/retour"]
  Compte --> CompteMdp["/fr/compte/nouveau-mot-de-passe"]

  HorsLigne["/fr/hors-ligne\n(repli du service worker)"]
  MesSorties["/fr/sorties\n(sur l'appareil)"]
  Suivi["/fr/suivi\n(privé)"]

  classDef prevu stroke-dasharray: 5 5
  EspaceClub["Espace club (prévu, lot 19)"]:::prevu
  Comparateur["Comparateur d'itinéraires (prévu, lot 10)"]:::prevu
  LienGroupe["/fr/programme\n(reçu par un lien)"]
```

## 7. Schéma Mermaid — parcours « préparer une sortie puis la partager »

```mermaid
flowchart LR
  A[Chercher un itinéraire\nOnglet Explorer] --> B[Charger le tracé\nOnglet Trace]
  B --> C[Ouvrir Préparer\nSynthèse de la sortie]
  C --> D[Étape Objectif\ncotation saisie]
  D --> E[Étape Conditions\nmétéo + BERA + neige]
  E --> F[Étape Itinéraire\nhoraire, plan B, refuges]
  F --> G[Étape Équipe\nchecklist, sac, participants]
  G --> H[Étape Fiche\nbriefing, export, enregistrement]
  H --> I[Garder sur l'appareil\nou dans le compte]
  I --> J[Consulter hors ligne\n/fr/hors-ligne]
  H --> K[Lien de lecture\npour le groupe]
  E -.prévu, lot 4, bloqué.-> L[Alerte si le bulletin\nchange après coup]
```

## 8. Points à vérifier

- Lien des pages `/fr/outils/*` dans la navigation ou un pied de page : non retrouvé dans `NavLinks.tsx` pour ce lot.
- Rendu réel du site en ligne (ce document ne lit que le code de la branche, comme le fait l'audit de la section 4 de l'analyse du 21/12/2026).
- Compatibilité des anciennes adresses `?onglet=couches` et `?onglet=lieux` : relue dans le code (`panel-tab.ts`), pas rejouée dans un navigateur.
- Export PDF de la fiche : vu en test manuel une fois (2/12/2026) ; Safari, Firefox et impression physique non vérifiés (déjà noté dans l'analyse du 21/12).
