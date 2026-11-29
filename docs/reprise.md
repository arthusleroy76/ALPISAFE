# Note de reprise (29 novembre 2026, soir)

À lire en premier par la session suivante. Cahier des charges complet : « ALPISAFE, prompt maître » (fourni dans la première session ; les points utiles sont repris ici et dans `docs/`).

Relais du 29/11 au soir (contexte d'environ 620 k) : travail committé, rien en cours. La session suivante **attend les retours de la personne** sur l'accueil de nuit avant de modifier quoi que ce soit. Quota hebdomadaire Claude à 96 % (remise à zéro le 30/11 vers 07:00 UTC) : aller au plus court.

## Demandes de la personne (à respecter)
- Parler français. Ton « partenaires de cordée » (`docs/tone-of-voice.md`).
- Enregistrer sur GitHub au fil de l'eau : dépôt **privé** `ALPISAFE`, branche `main`, push après chaque lot, **jamais** de force push, ni PR ni déploiement sans accord.
- Passer à une nouvelle session vers **500 k** de contexte (mettre ce fichier à jour, committer, pousser, démarrer une session neuve).
- Valider les décisions visuelles par jalon, 1 à 3 questions ciblées, sans bloquer.

## Accueil de nuit (fait le 29/11/2026)
Deux demandes successives de la personne : un accueil 3D avec chaîne interactive et fil rouge au défilement, puis (mot pour mot) « met tout ca en noir et amime tout avec du motion design interactif de lettre de la souris, fait avancer le poiunt rouge glow au fur et a mesure de la descente de la molette, le trait dois etre lumineux et plus fin, tout dois etre sur fond noir et dans un 3d ultra buen fait et pro ».

En place sur `/fr` (détail : `design-system.md`, conception : `superpowers/specs/2026-11-29-accueil-3d-design.md`) : fond noir, relief des Écrins en 3D plein écran, fil fin lumineux dont le point avance à la molette de la Barre des Écrins à la Meije, caméra qui se pose à chaque étape, titres animés sous la souris, cartes inclinées, rotation à la souris, au doigt et au clavier. Replis : sans JavaScript, sans WebGL, « réduire les animations ».

Code : `src/components/home/` (contrôleur, scène, mouvement), `src/domain/home/` (parcours, caméra, relief, tracé, lettres), `src/app/[lang]/accueil.css`, relief cuit par `scripts/make-relief.mjs`. Réglages faciles : vues dans `journey.ts` (`HOME_JOURNEY`), éclat dans `mountain-scene.ts` (`UnrealBloomPass`, `THREAD`, `EXAGGERATION`), force des lettres dans `motion.ts` (`RADIUS`) et `accueil.css` (`.lettre`).

Pièges rencontrés : dans les shaders, jamais de `pow()` sur un nombre qui peut être négatif (écran noir sur puce Apple ; le test « sur la puce graphique d'un Mac » le vérifie, il ne tourne que sur macOS). Un décor qui déborde élargit la page sur téléphone (`overflow-x: clip` et test mobile).

## État au passage de relais
Vérifié le 29/11/2026 : lint et types sans erreur, 150 tests unitaires, 51 parcours Playwright (fournisseurs simulés). Accueil vu avec la vraie puce graphique du Mac, dans le navigateur intégré et en captures (ordinateur et format téléphone) ; 60 images/s mesurées sur ce Mac. Poids ajouté à l'accueil (compressé) : 138 Ko (Three.js et effets), 73 Ko (relief), 6 Ko (page).
Pas vérifié : appareils physiques (surtout téléphones modestes : halo et anticrénelage coûtent), Safari et Firefox, Lighthouse, résultat de la CI sur GitHub.

## En attente de la personne
1. GitHub : dépôt privé publié par la personne, `origin` = `https://github.com/arthusleroy76/ALPISAFE.git`. Le terminal n'a pas d'identifiants (`gh` non connecté) : pousser avec GitHub Desktop, déjà connecté (« Push origin »). Jamais de force push, ni PR ni déploiement sans accord. Résultat de la CI GitHub Actions : à lire sur le site (connexion requise).
2. Retours sur l'accueil de nuit : intensité des animations, aspect du relief, éclat du fil. Étendre le noir aux autres pages ?
3. Direction visuelle réglée : **A, « Relevé »**, choisie par la personne le 29/11/2026 (ne pas reposer la question). Restent à valider plus tard : palette détaillée, couleurs des cotations, icônes, logo.

## Ensuite (sprint 2)
Recherche, cotations et codes couleur à valider, variantes et plan B, points de passage, horaire estimé avec méthode, première sortie enregistrable. Dettes : analyse GPX dans un worker, altitude manquante complétée par le modèle (étiquetée), en-tête CSP, budget de performance, textes légaux.

## Environnement
- Dépôt : `ALPISAFE/ALPISAFE`. Node 26.13.1 (`/usr/local/bin/node`, installé par la personne ; copie identique dans `~/.local/node`). `gh` : `~/.local/bin/gh`.
- Port 3000 occupé par un autre projet : aperçu `alpisafe-dev` sur 3123 (`.claude/launch.json`, aussi copié dans le dossier parent), parcours sur 3200.
- Connexion probablement mobile (partage d'iPhone) : éviter les gros téléchargements inutiles.
- Next.js 16 a ses propres règles (voir `AGENTS.md` et `node_modules/next/dist/docs/`) ; MapLibre 6 est en ES modules (`setWorkerUrl`).
- Dans un onglet en arrière-plan, la carte reste « loading » tant qu'aucune image n'est demandée : normal.
