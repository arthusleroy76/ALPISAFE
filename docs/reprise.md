# Note de reprise (30 novembre 2026, fin d’après-midi)

À lire en premier par la session suivante, avec `docs/reste-a-faire.md`. Cahier des charges complet : « ALPISAFE, prompt maître », copie locale hors dépôt `../ALPISAFE-prompt-maitre.md`.

30/11/2026, dernier message de la personne : « continue dans l’ordre alors », après la liste des manques par rapport au prompt maître. **Reprendre au point 1.1 de `reste-a-faire.md`** (recherche de lieux).

30/11/2026 (après-midi) : demande mot pour mot « continu la prepa de sorties, et le plan integre le direct a la page je veux pas un plan encadré ». Fait : carte à même la page et préparation de sortie (voir ci-dessous). Défilement doux de l’accueil **validé** (« Oui, parfait ») : ne pas le retoucher sans demande. Les retours sur l’aspect restent attendus : ne pas le changer sans demande.

## Demandes de la personne (à respecter)
- Parler français. Ton « partenaires de cordée » (`docs/tone-of-voice.md`).
- Enregistrer sur GitHub au fil de l'eau : dépôt **privé** `ALPISAFE`, branche `main`, push après chaque lot, **jamais** de force push, ni PR ni déploiement sans accord.
- Passer à une nouvelle session vers **500 k** de contexte (mettre ce fichier à jour, committer, pousser, démarrer une session neuve).
- Valider les décisions visuelles par jalon, 1 à 3 questions ciblées, sans bloquer.

## Accueil de nuit (fait le 29/11/2026)
Deux demandes successives de la personne : un accueil 3D avec chaîne interactive et fil rouge au défilement, puis (mot pour mot) « met tout ca en noir et amime tout avec du motion design interactif de lettre de la souris, fait avancer le poiunt rouge glow au fur et a mesure de la descente de la molette, le trait dois etre lumineux et plus fin, tout dois etre sur fond noir et dans un 3d ultra buen fait et pro ».

En place sur `/fr` (détail : `design-system.md`, conception : `superpowers/specs/2026-11-29-accueil-3d-design.md`) : fond noir, relief des Écrins en 3D plein écran, fil fin lumineux dont le point avance à la molette de la Barre des Écrins à la Meije, caméra qui se pose à chaque étape, titres animés sous la souris, cartes inclinées, rotation à la souris, au doigt et au clavier. Replis : sans JavaScript, sans WebGL, « réduire les animations ».

Trace (30/11, demande mot pour mot : « met les trace encire plus realiste sur le relief et fait en sorte que ca suive exactementn le relief ») : cheminement au moindre coût (`src/domain/home/trail.ts`), cuit par `node scripts/make-trace.mjs` (à relancer si les points de passage ou les coûts changent, un test le vérifie), posé à 14 m de la surface triangulée. **Illustratif, pas un itinéraire** : réaliste, il peut être pris pour un vrai chemin, garder la mention.

Défilement (30/11, « quand on descend ca soit pas desagreable a l'oeil, plus smooth ») : caméra sur un trajet moyenné (`cameraTrack`), ressort amorti (`glide`, réglage `rate`, 4), vues calmes à 13 km. Adouci une seconde fois à sa demande (« Encore plus doux ») : apparitions des textes dans `accueil.css` (`.revele`, `.kinetic`).

Code : `src/components/home/` (contrôleur, scène, mouvement), `src/domain/home/` (parcours, caméra, relief, tracé, lettres), `src/app/[lang]/accueil.css`, relief cuit par `scripts/make-relief.mjs`. Réglages faciles : vues dans `journey.ts` (`HOME_JOURNEY`), éclat dans `mountain-scene.ts` (`UnrealBloomPass`, `THREAD`), exagération et hauteur du fil dans `route.ts` (`EXAGGERATION`, `THREAD_LIFT`), trace dans `trail.ts` (`TRAIL_WAYPOINTS`, `GRADE`, `TURN`), force des lettres dans `motion.ts` (`RADIUS`) et `accueil.css` (`.lettre`).

Pièges rencontrés : dans les shaders, jamais de `pow()` sur un nombre qui peut être négatif (écran noir sur puce Apple ; le test « sur la puce graphique d'un Mac » le vérifie, il ne tourne que sur macOS). La CI n’a pas de carte graphique : la 3D complète saturait la machine, le rendu s’y allège (`quality.ts`). Un décor qui déborde élargit la page sur téléphone (`overflow-x: clip` et test mobile).

## Carte et préparation de sortie (faites le 30/11)
Conception : `superpowers/specs/2026-11-30-carte-a-meme-la-page-et-preparation-design.md`.
- Carte : toute la fenêtre, en-tête et panneau posés sur un voile (`--veil`, `--fade` dans `globals.css`, voir `design-system.md`) ; cadrage sur la partie dégagée (`src/domain/map/frame.ts`).
- Onglet « Sortie » : horaire estimé (DIN 33466, `schedule.ts`), points de passage (`checkpoints.ts`), plan B (`turnaround.ts`, des alertes seulement), variante (`compare.ts`, trait mixte), cotation saisie (`rating.ts`, sans couleur), sortie enregistrée en IndexedDB sur demande (`saved.ts`, `src/lib/outing-store.ts`). Interface : `src/components/outing`, état dans `useOuting`.
- Textes de l’accueil et de la page Sécurité ajustés pour dire ce qui existe (le défilement n’a pas été touché).

## État au passage de relais
Vérifié le 30/11/2026 : `npm run check` (lint, types, 205 tests unitaires, build) et 74 parcours Playwright en local, aussi avec `CI=1`. Carte et onglet « Sortie » vus dans le navigateur intégré (ordinateur et format téléphone).
Pas vérifié : appareils physiques, Safari (qui peut effacer les sorties enregistrées après une longue absence) et Firefox, Lighthouse. Résultat de la CI du dernier envoi : à lire sur le site.
Pièges rencontrés : relancer l’aperçu après un `npm run build` (le serveur de dev ne suit plus les fichiers) ; sur la CI, `synthesizeScrollGesture` se réduit à un appui (balayage envoyé pas à pas) ; attendre que la caméra soit posée avant d’appuyer sur la carte dans un test ; un élément `sr-only` dans une zone qui défile exige `position: relative` sur elle.

## En attente de la personne
1. « Le plan » : compris comme la carte de `/fr/carte`. À confirmer, ainsi que l’aspect du voile.
2. Sortie enregistrée dans le navigateur seulement, sur demande : à confirmer. Ajouter un export en fichier ?
3. Codes couleur des cotations : aucun n’est appliqué, à proposer et à faire valider. Échelles par activité aussi.
4. Retours encore ouverts sur l’accueil : trace sur le relief, intensité des animations, aspect du relief, éclat du fil, noir sur les autres pages.
5. Direction visuelle réglée : **A, « Relevé »** (ne pas reposer la question).
6. GitHub : dépôt privé `arthusleroy76/ALPISAFE`. Le terminal n’a pas d’identifiants : pousser avec GitHub Desktop (« Fetch origin » puis « Push origin », vérifier avec `git status -sb`). Jamais de force push, ni PR ni déploiement sans accord. Résultat de la CI : onglet Actions du site.

## Ensuite
Ordre et détail : `reste-a-faire.md`. Dettes : analyse GPX dans un worker, altitude manquante complétée par le modèle (étiquetée), en-tête CSP, budget de performance, textes légaux, export des sorties en fichier.

## Environnement
- Dépôt : `ALPISAFE/ALPISAFE`. Node 26.13.1 (`/usr/local/bin/node`, installé par la personne ; copie identique dans `~/.local/node`). `gh` : `~/.local/bin/gh`.
- Port 3000 occupé par un autre projet : aperçu `alpisafe-dev` sur 3123 (`.claude/launch.json`, aussi copié dans le dossier parent), parcours sur 3200.
- Connexion probablement mobile (partage d'iPhone) : éviter les gros téléchargements inutiles.
- Next.js 16 a ses propres règles (voir `AGENTS.md` et `node_modules/next/dist/docs/`) ; MapLibre 6 est en ES modules (`setWorkerUrl`).
- Dans un onglet en arrière-plan, la carte reste « loading » tant qu'aucune image n'est demandée : normal.
