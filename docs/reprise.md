# Note de reprise (29 novembre 2026)

À lire en premier par la session suivante. Cahier des charges complet : « ALPISAFE, prompt maître » (fourni dans la première session ; les points utiles sont repris ici et dans `docs/`).

## Demandes de la personne (à respecter)
- Parler français. Ton « partenaires de cordée » (`docs/tone-of-voice.md`).
- Enregistrer sur GitHub au fil de l'eau : dépôt **privé** `alpisafe`, branche `main`, push après chaque lot, **jamais** de force push, ni PR ni déploiement sans accord.
- Passer à une nouvelle session vers **500 k** de contexte (mettre ce fichier à jour, committer, pousser, démarrer une session neuve).
- Valider les décisions visuelles par jalon, 1 à 3 questions ciblées, sans bloquer.

## Prochaine tâche : accueil 3D avec fil rouge (demandé le 29/11/2026)
Mots de la personne : « je veux que l'on face une interface d'accueil 3d avec une chaine de montagne interactive et plus on descend puis on suis une trace (fil rouge glow qui suit le fil de descente de la page) ».

Cadre proposé (à ajuster si la personne le souhaite) :
- Three.js chargé à la demande sur l'accueil seulement (besoin désormais réel). Pas de tuiles tierces : cuire une petite grille d'altitudes avec un script (comme `scripts/make-visuals.mjs`, Mapterhorn, secteur Barre des Écrins), attribution visible.
- Chaîne de montagnes interactive (orientation à la souris, glisser horizontal au doigt, `touch-action: pan-y`, alternative clavier).
- Le défilement reste **natif** (aucun détournement) : sa position pilote la caméra et la longueur dessinée du fil.
- Fil rouge lumineux : parcourt le relief puis se prolonge en tracé SVG le long de la page entre les sections, avec une tête lumineuse à la position de lecture. Sections : explorer, préparer, partager, acheter/vendre, avec leur état réel (disponible ou en préparation).
- Rouge réservé à ce fil décoratif de l'accueil (nouveau token `thread`) : jamais sur la carte ni les données, où le rouge signale un danger. Mention « illustration, pas un itinéraire ».
- « Réduire les animations » : scène fixe, fil complet, aucune caméra mobile. Sans WebGL : l'accueil actuel (courbes SVG) avec un fil statique.
- Garder : trois entrées visibles dès le haut, aucun faux bouton, texte rendu côté serveur, lisible sans JavaScript.
- Performance : rendu en pause hors écran et onglet masqué, ratio de pixels plafonné à 2, mesurer le poids ajouté.
- Tests d'abord : fonction pure défilement → progression et tracé ; parcours Playwright (mouvement réduit, sans WebGL, molette qui fait bien défiler, fil qui progresse, axe, mobile).

## État au passage de relais
Fonctionne : carte 2D/3D (Topo Alpes, Plan IGN, relief réel), replis, import GPX, profil synchronisé, couches, massifs, panneau mobile, accueil, pages Sources et Sécurité, `/fr/design`, SEO de base, CI.
Vérifié le 29/11/2026 : lint et types sans erreur, 113 tests unitaires, 31 parcours Playwright (fournisseurs simulés). Carte, IGN, 3D et mobile vus avec les vrais services dans le navigateur intégré.
Pas vérifié : appareils physiques, performances mesurées (Lighthouse), CI sur GitHub (pas encore poussée).

## En attente de la personne
1. Connexion GitHub, à lancer par elle :
   `~/.local/bin/gh auth login --hostname github.com --git-protocol https --web`
   puis : `gh repo create alpisafe --private --source=. --remote=origin --push` (accord donné ; dépôt local déjà créé par elle avec GitHub Desktop, aucun remote au 29/11). Vérifier d'abord `git remote -v` : elle a pu le publier elle-même.
2. Choisir la direction visuelle (A Relevé, appliquée provisoirement ; B Membrane ; C Cairn) sur `/fr/design`, puis la palette.

## Ensuite (sprint 2)
Recherche, cotations et codes couleur à valider, variantes et plan B, points de passage, horaire estimé avec méthode, première sortie enregistrable. Dettes : analyse GPX dans un worker, altitude manquante complétée par le modèle (étiquetée), en-tête CSP, budget de performance, textes légaux.

## Environnement
- Dépôt : `ALPISAFE/ALPISAFE`. Node 26.13.1 (`/usr/local/bin/node`, installé par la personne ; copie identique dans `~/.local/node`). `gh` : `~/.local/bin/gh`.
- Port 3000 occupé par un autre projet : aperçu `alpisafe-dev` sur 3123 (`.claude/launch.json`, aussi copié dans le dossier parent), parcours sur 3200.
- Connexion probablement mobile (partage d'iPhone) : éviter les gros téléchargements inutiles.
- Next.js 16 a ses propres règles (voir `AGENTS.md` et `node_modules/next/dist/docs/`) ; MapLibre 6 est en ES modules (`setWorkerUrl`).
- Dans un onglet en arrière-plan, la carte reste « loading » tant qu'aucune image n'est demandée : normal.
