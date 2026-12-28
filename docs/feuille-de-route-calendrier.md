# Feuille de route P0 à P3, avec calendrier (22/12/2026)

**Statut : proposition, pas un engagement.** Calendrier daté à titre indicatif à partir de janvier 2027, construit sur la matrice besoins/fonctionnalités de `analyse-questionnaire-2026-12.md` (section 7) et l'état des lots de `suivi-questionnaire.md` (lu le 22/12/2026). Toute date qui dépend d'une décision de la personne (compte, clé, lettre) est marquée « sous réserve » et glissera si la décision tarde. Jusqu'à **3 agents en parallèle**, sur des fichiers distincts autant que possible (règle de `AGENTS.md`).

Les dix agents de domaine : `meteo`, `itineraires-refuges`, `carte-trace`, `sortie`, `climat-glaciers`, `partage-comptes`, `marketplace`, `communaute`, `seo-contenu`, `design`.

## P0 — déjà en ligne le 22/12/2026

Les six premiers lots de la matrice (B1, B2, B4, B6, B3/B11, B8) sont fusionnés dans `main` :

| Lot | Fonctionnalité | Agent | État |
|---|---|---|---|
| 1 | Synthèse de la sortie | `sortie` | En ligne (PR #9) |
| 2 | Météo par étages d'altitude | `meteo` | En ligne (PR #7) |
| 3 | Neige : stations SLF mesurées + modélisée | `meteo` | En ligne (PR #11) |
| 5 | Application installable et hors ligne | `implementer` | En ligne (PR #12) |
| 6 | Liens datés vers les retours récents | `itineraires-refuges` | En ligne (PR #10) |
| 7 | Refuges : ouverture et réservation déclarées | `itineraires-refuges` | En ligne (PR #15) |
| 8 | Filtres d'itinéraires | `itineraires-refuges` | En ligne (PR #10) |

Restent attachés au P0, non encore levés : la clé Météo-France (BRA France construit, attend la clé — décision demandée section 9.3 de l'analyse) ; l'inscription à data@slf.ch avant toute ouverture publique (lot 3, `suivi-questionnaire.md` ligne 13) ; la réponse de camptocamp pour afficher les dates des retours (lot 6, lettre envoyée le 14/12/2026, `demandes-en-attente.md` 2.3).

## Décisions de la personne qui conditionnent la suite

| Décision | Débloque | État au 22/12/2026 |
|---|---|---|
| Clé Météo-France | BRA France (reste du P0) | En attente |
| Réponse de camptocamp à la lettre du 14/12/2026 | Dates des retours (lot 6), demandes similaires à Skitour/Skitourenguru | En attente |
| Abonnement data@slf.ch | Ouverture publique du lot 3 (neige SLF) | En attente |
| Ouverture des comptes (Supabase Pro, e-mails, CAPTCHA) | Lots 4, 11, 14, 15, 16, 17, 19 | En attente |
| Recontacter les 25 volontaires de la bêta | Jalon « bêta fermée » | En attente |
| Offre payante Open-Meteo et Vercel Pro | Ouverture publique | En attente, `business-model.md` |
| Politique de modération, catégories, statut juridique, prestataire de paiement | Lot 21 (marketplace) | Aucun des quatre n'existe, `business-model.md` |
| Analyse de l'enquête « besoins guides de haute montagne » (Drive) | Persona guide (3.2) | En attente |

## P1 — forte valeur, janvier à mars 2027 (sous réserve des décisions ci-dessus)

| Lot | Fonctionnalité | Agent | Estimation | Dépendances | Période visée |
|---|---|---|---|---|---|
| 9 | Accès et parking (OSM, temps d'accès) | `carte-trace` | 3 à 4 jours | Source des fermetures de routes à vérifier (recherche propre à l'agent) | Semaines 1-2 de janvier 2027 |
| 10 | Comparateur de 2 à 4 itinéraires, sans classement | `sortie` | 3 à 4 jours | Lots 1 et 2 (en ligne) | Semaines 1-2 de janvier 2027 |
| 12 | Pentes et orientations croisées avec le BERA | `carte-trace` | 2 à 3 jours | Pentes/orientations existantes | Semaines 3-4 de janvier 2027 (après lot 9) |
| 13 | Checklist par activité et saison, affinée | `sortie` | 1 à 2 jours | Checklist existante | Semaines 3-4 de janvier 2027 (après lot 10) |
| 4 | Alertes sur une sortie enregistrée | `partage-comptes` + `meteo` | 5 à 8 jours (les deux agents) | **Ouverture des comptes** ; choix du canal de notification | Février 2027, sous réserve de la décision comptes |
| 11 | Lien de lecture de la sortie pour le groupe : version sans compte faite le 26/12/2026 (`sortie`) ; reste le lien qu'on éteint | `partage-comptes` | 3 à 5 jours | **Ouverture des comptes** | Février 2027 |
| 14 | Partage en direct : allumage en ligne, essai sur appareils physiques | `partage-comptes` | 2 à 3 jours de code + essais réels | **Ouverture des comptes** ; vrais téléphones | Mars 2027 |

Parallélisme janvier : `carte-trace` (lot 9 puis 12) et `sortie` (lot 10 puis 13) tournent en même temps sur des fichiers distincts — 2 agents sur 3 possibles. Parallélisme février : `partage-comptes` et `meteo` sur le lot 4 — 2 agents. `seo-contenu` peut tourner en continu à côté (contenu éditorial, sprint 7 de `roadmap.md`), ce qui reste sous la limite de 3.

**Jalon — bêta fermée (20 à 50 personnes, dont les 25 volontaires déjà recrutés)** : cible fin mars 2027, sous réserve de : comptes ouverts et sécurisés (CAPTCHA, confirmation d'e-mail), mentions légales et brouillons (`confidentialite-brouillon.md`, `conditions-brouillon.md`, `moderation-policy.md`, `safety-policy.md`, `responsibility.md`) relus par un juriste (`demandes-en-attente.md` 1.6), lots 1 à 14 disponibles. Protocole détaillé dans `plan-de-tests-par-profil.md`.

## P2 — après validation de la bêta, avril à septembre 2027

| Lot | Fonctionnalité | Agent | Estimation | Dépendances | Période visée |
|---|---|---|---|---|---|
| 18 | Restrictions d'accès (sites d'escalade, faune, chasse) | `carte-trace` | 3 à 5 jours | Sources à rechercher (aucune connue au 22/12) | Avril 2027 |
| 15 | Tableau de bord et carnet de courses (version sans compte faite le 27/12/2026 ; reste la synchronisation) | `design` + `partage-comptes` | 1 à 2 jours pour la synchronisation | Comptes ouverts (lot 11 terminé) | Avril-mai 2027 |
| 19 | Espace club | `partage-comptes` | 5 à 8 jours | Comptes ouverts, rôles à concevoir | Mai-juin 2027 |
| 16 | Retours datés AlpiSafe, modérés | `communaute` | 5 à 8 jours | Comptes, `moderation-policy.md` relu et activé | Juin-juillet 2027 |
| 17 | Recherche de partenaires | `communaute` | 4 à 6 jours | Comptes, modération (même prérequis que le lot 16) | Juillet 2027 |
| 20 | Conditions hors neige (débit, glace) | `meteo` | 3 à 5 jours | Sources hydrométriques et de glace à rechercher | Août 2027 |
| 21 | Marketplace sans paiement réel (mise en relation) | `marketplace` | 6 à 10 jours | `moderation-policy.md`, catégories autorisées/restreintes/interdites, mentions légales, statut juridique de la plateforme, prestataire de paiement en mode test — **aucun des quatre n'existe au 22/12/2026** (`business-model.md`) | Non daté : débute seulement après ces quatre décisions |

Parallélisme avril-juin : au plus `carte-trace`, `design`/`partage-comptes` et `communaute` (préparation du lot 16) en même temps, soit 3 agents.

**Jalon — ouverture publique progressive** : cible été 2027, sous réserve de : retours de la bêta corrigés (étape 3 de `launch-plan.md`, points bloquants d'abord), offre Open-Meteo payante et Vercel Pro activées, inscription data@slf.ch faite, textes légaux publiés après relecture juridique. Ordre proposé par `launch-plan.md` : carte et GPX, préparation, météo et bulletin, refuges, puis suivi GPS et marketplace après leurs décisions propres.

## P3 — long terme, 2028 et au-delà (non cadré)

Reprise de `roadmap.md` (sprint 8+) et des idées en fin de document : suivi inReach/Garmin, climat et glaciers au-delà du massif pilote (`climat-glaciers`, sprint 6 de `roadmap.md`, dépend d'archives comparables et autorisées), cartes hors ligne (licences des tuiles à vérifier), assistant conversationnel, heatmap de fréquentation, visualisation 4D, offres Plus/Pro, outils pour guides et gardiens (sous réserve de l'analyse de l'enquête guides), autres langues alpines. Aucune estimation : ces lots attendent un cadrage après la bêta et l'ouverture publique.

## Diagramme Gantt (indicatif, dates sous réserve des décisions)

```mermaid
gantt
    title Feuille de route AlpiSafe (dates sous réserve des décisions de la personne)
    dateFormat YYYY-MM-DD
    axisFormat %b %Y

    section P0 (en ligne 22/12/2026)
    Lots 1,2,3,5,6,7,8 (fusionnés) :done, p0, 2026-12-01, 2026-12-22
    Clé Météo-France / SLF / camptocamp (décisions) :crit, decis0, 2026-12-22, 2027-01-31

    section P1 (janv.-mars 2027)
    Lot 9 Accès et parking (carte-trace) :p1a, 2027-01-05, 10d
    Lot 10 Comparateur (sortie) :p1b, 2027-01-05, 10d
    Lot 12 Pentes/orientations x BERA (carte-trace) :p1c, after p1a, 6d
    Lot 13 Checklist affinée (sortie) :p1d, after p1b, 4d
    Lot 4 Alertes (partage-comptes + meteo) :crit, p1e, 2027-02-01, 20d
    Lot 11 Lien de lecture groupe (partage-comptes) :p1f, 2027-02-15, 10d
    Lot 14 Partage en direct, allumage + essais réels (partage-comptes) :p1g, 2027-03-01, 8d
    Jalon beta fermee 25 volontaires :milestone, jalon1, 2027-03-22, 0d

    section P2 (avril-sept. 2027)
    Lot 18 Restrictions d acces (carte-trace) :p2a, 2027-04-01, 10d
    Lot 15 Tableau de bord et carnet (design+partage-comptes) :p2b, 2027-04-15, 12d
    Lot 19 Espace club (partage-comptes) :p2c, after p2b, 15d
    Lot 16 Retours dates AlpiSafe (communaute) :p2d, 2027-06-01, 15d
    Lot 17 Recherche de partenaires (communaute) :p2e, after p2d, 10d
    Lot 20 Conditions hors neige (meteo) :p2f, 2027-08-01, 10d
    Lot 21 Marketplace sans paiement (marketplace) :p2g, 2027-06-01, 15d
    Jalon ouverture publique progressive :milestone, jalon2, 2027-07-15, 0d

    section P3 (2028+, non cadre)
    Climat massif pilote, hors ligne cartes, suivi Garmin, autres :p3, 2028-01-01, 180d
```

## Limites de ce calendrier

Les estimations sont indicatives, reprises ou extrapolées des lots déjà livrés (`suivi-questionnaire.md`) : aucune mesure de vélocité réelle sur plusieurs sprints n'existe encore. Les dates de P1 glissent d'autant que les décisions (comptes, clés, lettres) tardent. Le lot 21 (marketplace) n'a aucune date fiable tant que ses quatre prérequis ne sont pas réglés. Le P3 n'est volontairement pas daté : il attend les retours de la bêta et de l'ouverture publique.
