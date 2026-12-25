---
name: verifier-une-source
description: Vérifie les conditions d'une source de données (site, API, jeu de données) avant de la brancher dans AlpiSafe ou d'en reprendre le contenu : licence, coût, quotas, droit de reprise, hors ligne, attribution, puis note le tout daté dans docs/sources-et-licences.md et choisit entre reprendre, recalculer ou relier. À utiliser dès qu'on parle de brancher, reprendre, importer, centraliser, « aspirer » ou afficher les données d'un site tiers (camptocamp, Skitour, meteoblue, Skitourenguru, Snowmap, Whympr, IGN, Météo-France, SLF, OpenStreetMap…), dès qu'un agent propose une nouvelle API, et avant tout lot qui ajoute un fournisseur dans src/shared/providers ou une adresse dans la CSP, même si la personne ne dit pas « licence ».
---

# Vérifier une source

AlpiSafe affiche des informations dont dépend la décision de partir en montagne. Une source branchée sans conditions lues fait courir trois risques : une donnée reprise illégalement (droit d'auteur, droit des bases de données, conditions d'utilisation), un service coupé ou facturé du jour au lendemain, et une donnée affichée sans sa provenance ni ses limites. La règle du projet (AGENTS.md) : **aucune source branchée sans licence et coût vérifiés et notés dans `docs/sources-et-licences.md`**. Cette skill dit comment faire cette vérification, toujours de la même façon.

## 1. Lire, pas supposer

Ouvre les pages de la source elle-même (WebFetch, navigateur). N'écris jamais une licence de mémoire. À lire, dans cet ordre :

1. Page **licence** ou **conditions d'utilisation** (CGU, Terms, Licence des contenus, mentions légales).
2. Page **API** ou **données ouvertes** : existe-t-elle vraiment ? Documentation, authentification, clé, quotas.
3. Page **tarifs** : offre gratuite, ce qu'elle exclut (usage commercial, volume), prix des offres.
4. `robots.txt` et toute mention sur la collecte automatique.
5. Fiche sur data.gouv.fr, opendata.swiss ou équivalent si la donnée est publique.

Note pour chaque page : l'adresse exacte et la date de lecture. Si une page n'existe pas ou ne répond pas, écris-le (« aucune page de conditions trouvée, recherches : … ») : l'absence est une information, pas un feu vert.

## 2. Remplir la grille

| Question | Ce qu'il faut écrire |
|---|---|
| Données | Ce que la source fournit, couverture géographique, format |
| Accès | API documentée, fichier téléchargeable, ou seulement des pages web |
| Licence | Nom exact (CC BY 4.0, CC BY-SA, CC BY-NC-ND, ODbL, Licence Ouverte 2.0, propriétaire…) et à quoi elle s'applique (textes, géométrie, photos, sorties d'utilisateurs : souvent différentes) |
| Reprise permise | Copier ? modifier ? usage commercial ? obligation de partage à l'identique ? |
| Attribution | Texte et lien exacts demandés |
| Coût et quotas | Gratuit / payant, limites chiffrées, ce qui est interdit dans l'offre gratuite |
| Hors ligne et cache | Cache permis ? durée ? redistribution ? |
| Fraîcheur | Fréquence de mise à jour, date lisible dans la réponse ? |
| Données personnelles | La source reçoit-elle la position ou le texte tapé par la personne ? |
| Fiabilité du service | Garantie de disponibilité, service bénévole, instance publique « sans garantie » |

## 3. Décider le mode d'intégration

Choisis le plus haut mode que les conditions permettent, et justifie-le en une phrase :

1. **Reprendre** : la licence permet la reprise (avec attribution, source et date affichées).
2. **Recalculer** : la donnée peut être produite à partir d'une source ouverte (exemple : pentes et orientations calculées sur un modèle de terrain ouvert, plutôt que copier une carte propriétaire). Étiqueter « calculé » ou « modèle », avec la méthode.
3. **Relier** : lien direct vers la bonne page de la source, au bon endroit de la préparation. C'est le mode par défaut quand rien d'autre n'est permis ou quand les conditions sont introuvables.
4. **Demander** : si la reprise apporterait beaucoup, rédiger une demande d'accord dans `docs/demandes-autorisation.md` (section numérotée, même forme que les autres). **La personne l'envoie elle-même** : ne jamais écrire à un service extérieur.

Ne propose jamais de contourner une restriction : pas de collecte de pages (scraping) d'un site qui ne l'autorise pas, pas de faux en-tête `Origin` ou `User-Agent`, pas de clé d'un tiers, pas de réutilisation des sorties d'utilisateurs sous licence NC-ND au-delà du lien.

## 4. Écrire dans le registre

Dans `docs/sources-et-licences.md` :

- Source **non branchée** : une ligne dans le tableau « Non branchées » (`| Source | Constat au JJ/MM/AAAA | Statut |`), avec les adresses lues.
- Source **branchée** dans le lot : une ligne dans le tableau « Branchées » (fournisseur, donnée et couverture, fraîcheur, coût et quota, attribution, cache et redistribution, repli), plus une section `## Nom (branché le JJ/MM/AAAA)` qui cite les pages lues, les règles retenues et ce qui reste à faire avant l'ouverture publique.
- Si une action de la personne est nécessaire (clé à créer, lettre, achat), ajoute-la à `docs/demandes-en-attente.md`.

Écris en prose française simple, dates absolues, et distingue « lu sur la page » de « à vérifier ».

## 5. Rapport

Termine par un tableau court, une ligne par source :

| Source | Licence lue (date) | Coût / quota | Mode retenu | Ce qui dépend de la personne |
|---|---|---|---|---|

Ne dis jamais qu'une source est « sûre » ni qu'une donnée est « vérifiée » si elle ne l'est pas. Si une condition est ambiguë ou contradictoire (exemple : CC BY sur une page et « non commercial » dans un fichier), écris les deux et classe la source « à faire confirmer par l'éditeur ».
