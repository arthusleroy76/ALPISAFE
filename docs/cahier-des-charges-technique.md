# Cahier des charges technique (livrable 6)

Écrit le 22/12/2026, à partir de l'audit (`docs/analyse-questionnaire-2026-12.md`, sections 4 et 5), de `docs/architecture-fonctionnelle.md`, `docs/architecture.md`, `docs/sources-et-licences.md` et `docs/suivi-questionnaire.md`. Ce document complète ces sections en un cahier des charges ; il ne refait pas l'audit ni le registre des sources, il y renvoie.

Rien n'est inventé : ce qui n'a pas été lu dans le dépôt est marqué **« à vérifier »**.

---

## 1. Périmètre

**Dans le périmètre** : préparation d'une sortie en montagne (itinéraire, météo, avalanche, neige, refuges, accès, équipe, fiche), centralisation de données ouvertes avec source et date, mode hors ligne pour les sorties déjà préparées, partage en direct de position, comptes personnels, marketplace de matériel (vitrine, sans paiement), contenus climat/glaciers, pages de référencement.

**Hors périmètre, explicitement** (`docs/analyse-questionnaire-2026-12.md`, section 6) : assistant conversationnel, heatmap communautaire et forum (dépendent des comptes et de la modération), toute fonction qui donnerait un verdict de sécurité ou classerait un itinéraire comme « adapté » sans le dire explicitement source par source.

**Cible de lancement** (section 6 de l'analyse) : encadrants de club et experts autonomes d'abord ; intermédiaires ensuite, avec prudence sur « adapté au niveau » ; débutants non mesurés par le questionnaire, à recruter en bêta avant de concevoir pour eux.

## 2. Exigences fonctionnelles par lot

Reprend la matrice besoins/fonctionnalités (analyse, section 7) et l'état réel (`docs/suivi-questionnaire.md`, 22/12/2026). Priorités : P0 lancement, P1 forte valeur, P2 après validation, P3 long terme.

### 2.1 Lots en ligne (fusionnés dans `main` le 22/12/2026)

| Lot | Fonctionnalité | Exigence | État |
|---|---|---|---|
| 1 | Synthèse de la sortie | Une vue en tête de l'étape Préparer assemble météo, BERA rapporté au tracé, neige, refuges, webcams, liens vers les récits ; chaque ligne porte sa source et sa date ; une liste « à vérifier par toi » reste visible | En ligne, repliable et fermée par défaut depuis le 22/12 (PR #20) |
| 2 | Météo par étages d'altitude | Vallée, mi-parcours, point haut d'un tracé ; température, vent, rafales, isotherme, neige ; heure du calcul et modèle affichés ; écart entre modèles signalé au-delà d'un seuil | En ligne ; pas de limite pluie-neige (le modèle ne la fournit pas) |
| 3 | Neige mesurée et modélisée | Mesure et modèle jamais mélangés ; chaque valeur dit sa nature, sa station ou sa maille, sa date | En ligne ; mesures SLF Suisse seulement, aucune mesure française faute de source vérifiée |
| 5 | Application installable et hors ligne | Sortie, fiche et synthèse déjà gardées s'ouvrent sans réseau, avec la date des données | En ligne ; cartes hors ligne non comprises (licences des tuiles à reconfirmer) |
| 6 | Liens datés vers les retours récents | Lien direct vers les sorties du secteur ; « aucun retour connu » écrit quand c'est le cas | En ligne ; aucune date affichée tant que camptocamp n'a pas répondu à la demande d'accord (lettre prête, envoi par la personne) |
| 7 | Refuges : ouverture et réservation reliées | Lien vers la réservation ; disponibilité seulement si une source ouverte la publie | En ligne (OpenStreetMap, période d'ouverture déclarée) ; aucune disponibilité jour par jour, jamais testé contre le vrai service Overpass |
| 8 | Filtres d'itinéraires | Filtres par activité, cotation dans son échelle d'origine, dénivelé, altitude ; aucune note de niveau déduite | En ligne |

### 2.2 Lot 4 — Alertes (bloqué, à spécifier dès l'ouverture des comptes)

**Problème** : 71 % des répondants citent les alertes avalanche et météo comme fonctionnalité utile (analyse, section 1.4) ; aucune alerte n'existe aujourd'hui.

**Exigences fonctionnelles** :
- Une sortie enregistrée (compte connecté) peut être suivie pour alerte.
- Déclencheurs : nouveau bulletin d'avalanche publié pour la zone de la sortie, ou variation de prévision au-delà d'un seuil à définir (température, vent, neige).
- Fréquence réglable par la personne, au plus une alerte par jour par sortie suivie (contrainte du frein « trop de notifications », 2 % des répondants mais cité comme motif d'abandon).
- Désactivable en un clic depuis l'alerte elle-même ou depuis le compte.
- Chaque alerte reprend la règle de fiabilité : source, date du bulletin ou de la prévision qui la déclenche, jamais de verdict de sécurité dans le texte envoyé.

**Bloqué par** : ouverture des comptes en ligne (Supabase Pro, DPA, e-mails, CAPTCHA — `docs/reste-a-faire.md`), choix du canal d'envoi des notifications (e-mail, push navigateur : **à vérifier** lequel), tâche planifiée côté serveur (mécanisme non choisi à cette date).

**Agents concernés** : `partage-comptes` (comptes, abonnement à une sortie) et `meteo` (détection de variation, lecture du bulletin).

### 2.3 Lots futurs de la matrice (P1 à P3), non commencés

Repris de la matrice (analyse, section 7) et du tableau de suivi (lots 9 à 20 non encore « En ligne ») :

| Lot | Fonctionnalité | Priorité | Dépend de |
|---|---|---|---|
| 9 | Accès et parking (parkings OSM, temps d'accès, fermetures si source ouverte) | P1 | Source des fermetures de routes à vérifier |
| 10 | Comparateur de 2 à 4 itinéraires, sans classement | P1 | Lots 1 et 2 |
| 11 | Lien de lecture de la sortie pour le groupe, contact d'urgence | P1 | Version sans compte faite le 26/12/2026 (programme dans le lien) ; lien qu'on éteint : ouverture des comptes |
| 12 | Pentes et orientations croisées avec le BERA | P1 | — |
| 13 | Checklist par activité et saison (affiner l'existant) | P1 | — |
| 14 | Partage en direct de position (existe, éteint en ligne) | P1 | Comptes ouverts ; essai sur appareils physiques |
| 15 | Tableau de bord et carnet de courses | P2 | Version sans compte faite le 27/12/2026 (`/fr/sorties`, sur l'appareil, copie en fichier) ; synchronisation : comptes |
| 16 | Retours datés AlpiSafe, modérés, séparés des données officielles | P2 | Comptes, modération |
| 17 | Recherche de partenaires | P2 | Comptes, modération |
| 18 | Restrictions d'accès (sites d'escalade, faune, chasse) | P2 | Sources à rechercher |
| 19 | Espace club | P2 | Comptes, rôles |
| 20 | Conditions hors neige (débit, glace) | P2 | Sources à rechercher |
| — | Assistant conversationnel, heatmap communautaire, modèle 4D | P3 | À valider par la personne avant tout développement |

## 3. Exigences non fonctionnelles

### 3.1 Poids des pages

Vérifié par `tests/e2e/performance.spec.ts` (budget déclaré dans ce fichier, relevé à chaque changement et dit dans le commit). Budgets lus le 22/12/2026, JavaScript/CSS/polices compressés servis par AlpiSafe (tuiles et services tiers exclus) :

| Page | JavaScript | CSS | Polices |
|---|---:|---:|---:|
| `/fr` (accueil) | 420 Ko | 24 Ko | 64 Ko |
| `/fr/carte` | 640 Ko | 36 Ko | 64 Ko |
| `/fr/sources` | 300 Ko | 24 Ko | 64 Ko |
| `/fr/securite` | 300 Ko | 24 Ko | 64 Ko |

Seules quatre pages ont un budget déclaré à cette date ; les autres pages (`/fr/outils/*`, `/fr/massifs`, `/fr/climat`, `/fr/compte`, `/fr/marketplace`, `/fr/hors-ligne`) n'en ont **pas encore** — à ajouter si elles grossissent. Seuil de décalage de mise en page (CLS) : 0,1 (seuil « bon » des Core Web Vitals).

### 3.2 Hors ligne

Application installable (manifeste, service worker) depuis le lot 5 (en ligne, PR #12). Couvre : sortie, fiche, synthèse et trace déjà enregistrées, avec la date des données affichée. Ne couvre pas : les tuiles de carte (IGN, OpenFreeMap, Mapterhorn), dont les licences de mise en cache hors ligne sont **à reconfirmer** avant tout développement (`docs/sources-et-licences.md`, colonnes « cache, hors ligne, redistribution »). Un coupe-circuit (`NEXT_PUBLIC_SW=off` — **à vérifier le nom exact dans le code**) permet de désactiver le service worker.

### 3.3 Accessibilité

Aucune suite de tests d'accessibilité automatisée (axe, a11y) n'a été trouvée dans `tests/e2e/` à cette date. Police dédiée à la lisibilité intégrée au design system (Atkinson Hyperlegible Next, `docs/design-system.md` — **à vérifier le détail de son usage**). Un mode « terrain, gants et plein soleil » (cibles agrandies, contraste maximal, 3D coupée) est une idée notée dans `docs/roadmap.md`, non développée. **À faire** : mesure d'accessibilité réelle avec la skill `web-design-guidelines`, prévue par l'audit (analyse, section 4.3) et non encore menée.

### 3.4 Sécurité : CSP

Politique de sécurité du contenu posée sur toutes les pages par `next.config.ts`, construite dans `src/shared/securite/csp.ts` à partir des origines réellement configurées dans `src/shared/providers/index.ts` (`browserOrigins`). Sans nonce (pages rendues à l'avance) ; deux scripts en ligne (thème, données structurées) nécessitent `'unsafe-inline'`. Le navigateur ne peut parler qu'aux fournisseurs déclarés, aucun objet ni cadre, page non encadrable ailleurs. Les appels à camptocamp, au SLF, à Météo-France et à Windy passent par le serveur d'AlpiSafe (jamais directement depuis le navigateur), ce qui réduit la surface déclarée dans la CSP et protège les clés tierces.

### 3.5 Données personnelles

Comptes Supabase Auth (`@supabase/ssr`), derrière un drapeau (`NEXT_PUBLIC_ACCOUNTS_ENABLED`) **éteint en ligne** tant que l'offre Supabase Pro, le DPA et la page de confidentialité ne sont pas en place (`docs/reste-a-faire.md`, `docs/confidentialite-brouillon.md`). Préférences d'affichage en `localStorage`, sans trace ni position. Une sortie (trace comprise) n'est écrite en IndexedDB que sur demande explicite, et se supprime (`docs/architecture.md`). Le partage en direct de position est un lien privé, limité dans le temps, révocable (`SharePanel.tsx`) — code présent, éteint tant que les comptes ne le sont pas. Aucune adresse e-mail de répondant au questionnaire n'est versée dans le dépôt (analyse, en-tête).

### 3.6 Internationalisation (i18n)

Le routage prévoit un segment `[lang]`, mais `generateStaticParams` ne renvoie que `{ lang: "fr" }` et toute autre valeur donne une page 404 (`src/app/[lang]/layout.tsx`) : **seul le français est actif à cette date** (depuis le 27/12/2026, la page Refuges & Abris est écrite en quatre autres langues, fermées jusqu'à leur relecture), malgré la structure prête à accueillir d'autres langues. L'anglais et d'autres langues alpines sont une échéance à 12 mois (`docs/roadmap.md`), non commencée.

## 4. Sources et licences

Le détail (fournisseur par fournisseur, licence, quota, fraîcheur, ce qui peut être mis en cache ou redistribué) est tenu dans `docs/sources-et-licences.md`, dernier contrôle général le 29/11/2026, dernière vérification des sites cités par le questionnaire le 22/12/2026 (24 sites notés, `docs/suivi-questionnaire.md`). Ce cahier des charges renvoie à ce registre plutôt que de le dupliquer. Points qui conditionnent le développement :

- **Aucune source n'est branchée sans licence et coût lus et notés** dans ce registre (méthode `.claude/skills/verifier-une-source/SKILL.md`).
- Offre gratuite d'Open-Meteo réservée au non commercial : offre payante nécessaire avant toute ouverture publique commerciale.
- Vercel Hobby non commercial : offre Pro nécessaire au même moment.
- Sorties et récits camptocamp (CC BY-NC-ND) : liens seulement, jamais recopiés, en attendant un accord écrit (lettre prête, section 9 de l'analyse).
- Quota du relais camptocamp et des instances publiques Overpass/Photon : sans garantie de disponibilité, limite par IP à poser côté serveur AlpiSafe (**à faire**, noté dans l'audit).

## 5. Hébergement et coûts

| Poste | État lu dans le dépôt | Coût |
|---|---|---|
| Hébergement applicatif | Vercel (mentionné dans `docs/analyse-questionnaire-2026-12.md` section 8 et `docs/deploiement.md`) | Offre Hobby actuelle ; Vercel Pro nécessaire avant usage commercial — montant **à vérifier** |
| Base de données et comptes | Supabase (Auth, Postgres avec RLS) | 25 USD/mois lu le 4/12/2026 (offre Pro), nécessaire avant ouverture des comptes |
| Dépôt de code / CI | GitHub, passé en public le 22/12/2026 pour obtenir des minutes de CI gratuites (contournement temporaire de la facturation) | Gratuit en public ; à revoir si le dépôt doit redevenir privé |
| Météo-France (clé API) | Clé à créer par la personne, en attente | Tarif **à vérifier** sur le portail des API |
| Open-Meteo, offre payante | Non souscrite | Tarif **à vérifier**, nécessaire avant ouverture publique commerciale |
| Windy Webcams | Clé gratuite utilisée ; offre sans publicité à 9 990 €/an lue sur la page des tarifs (`docs/sources-et-licences.md`) | Gratuit tant que la limite n'est pas atteinte |
| Envoi d'e-mails, CAPTCHA | Non souscrits, nécessaires avant ouverture des comptes | Fournisseur et tarif **à vérifier** |

**Modèle économique** (analyse, section 8, aucun chiffre d'adoption inventé) : 39 % des répondants refusent de payer, 58 % des budgets donnés sont sous 3 €/mois : le cœur du service reste gratuit. Leviers envisagés, non chiffrés : offre club, offre « Plus » à petit prix, marketplace à commission, partenariats éditoriaux (`docs/business-model.md` — **à vérifier le détail chiffré**).

## 6. Critères d'acceptation

Repris des critères de vérification de la matrice (analyse, section 7) et des règles permanentes du projet :

- Aucune donnée affichée dans un parcours sans sa source et sa date (vérifié par les parcours e2e existants, à étendre à chaque nouveau lot).
- Toute valeur de neige dit si elle est **mesurée** ou **modélisée**, avec sa station ou sa maille.
- Un itinéraire filtré par cotation n'affiche que des itinéraires portant cette cotation dans la source ; aucune note de niveau n'est déduite par AlpiSafe.
- Un retour absent (« aucun retour connu depuis... ») est écrit, jamais simplement tu.
- Le budget de poids de chaque page couverte par `tests/e2e/performance.spec.ts` reste sous son seuil déclaré.
- Les parcours e2e du domaine touché par un lot passent (`CI=1 npx playwright test <fichiers>`), ainsi que `npm run typecheck`, `npx eslint . --ignore-pattern '.claude/**'`, `npx vitest run` et `npm run build`.
- Une alerte (lot 4, une fois développée) se désactive en un clic et ne dépasse pas une par jour par sortie suivie.

## 7. Contraintes permanentes (toutes fonctionnalités)

Ces règles s'appliquent à chaque lot de la feuille de route, sans exception, et sont déjà celles du projet (`AGENTS.md`) :

- **Ne jamais écrire « sûr »**, ni donner un feu vert, un verdict de risque ou un classement de sécurité, quelle que soit la fonctionnalité (itinéraires « adaptés au niveau », comparateur, alertes compris).
- **Toujours dire la source, la date et les limites** d'une donnée affichée ; une absence de donnée se dit, elle ne se devine pas.
- Aucune source branchée sans licence et coût vérifiés et notés dans `docs/sources-et-licences.md`.
- Aucune lettre, aucun achat, aucun compte créé, aucune action sur un service extérieur sans l'accord explicite de la personne.
- Jamais de force push, jamais d'auto-merge, jamais de déploiement direct dans `main` sans son accord.

## 8. Points à vérifier avant de considérer ce cahier complet

- Montant exact des offres Vercel Pro et Open-Meteo payante pour l'usage attendu.
- Canal d'envoi retenu pour les alertes (lot 4) : e-mail, notification push navigateur, ou les deux.
- Nom exact de la variable de coupe-circuit du service worker (vue dans `docs/suivi-questionnaire.md` comme `NEXT_PUBLIC_SW=off`, non relue directement dans le code pour ce lot).
- Détail chiffré du modèle économique au-delà des pistes de `docs/business-model.md`.
- Mesure d'accessibilité réelle (aucune mesure automatisée trouvée à cette date).
- Budgets de poids à définir pour les pages qui n'en ont pas encore (`/fr/outils/*`, `/fr/massifs`, `/fr/climat`, `/fr/compte`, `/fr/marketplace`, `/fr/hors-ligne`).
