<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Méthode de travail AlpiSafe (décidée le 18/12/2026)

Vue d'ensemble, mémoire et limites : `docs/systeme-agents.md`.

## Rôles

- **Chef d'orchestre : la session principale, sur Opus 5.5.** Elle conçoit, découpe le travail, choisit l'agent et le modèle, vérifie le résultat, ouvre les PR et demande l'accord de la personne avant chaque fusion. Elle ne code elle-même que les petites retouches.
- **Dix agents spécialistes**, dans `.claude/agents/`, un par domaine. Chacun code dans son domaine, sur sa branche :

| Agent | Domaine |
|---|---|
| `meteo` | Météo, neige, avalanches, webcams |
| `itineraires-refuges` | Itinéraires en ligne, refuges, onglet Explorer |
| `carte-trace` | Carte 2D/3D, relief, pentes, GPX, tracé, profil |
| `sortie` | Préparer une sortie : étapes, horaire, demi-tour, sac, checklist, briefing, fiche |
| `climat-glaciers` | Climat, glaciers, transformation de la montagne |
| `partage-comptes` | Comptes Supabase, sorties dans le compte, suivi et partage GPS, Garmin |
| `marketplace` | Achat, vente, location de matériel |
| `communaute` | Forum, heatmap, contributions |
| `seo-contenu` | Pages, SEO, netlinking, données structurées |
| `design` | Direction artistique, thème, accessibilité, accueil |

- **Agents transversaux** (dans `~/.claude/agents/`) : `scout` pour localiser, `reviewer` pour relire un changement risqué, `debugger` pour un bug tenace, `implementer` pour ce qui ne relève d'aucun domaine.
- **Expert montagne `mountain-expert`** (`.claude/agents/mountain-expert.md`, demandé par la personne le 25/12/2026) : il donne un avis sourcé et ne code pas. Le chef d'orchestre l'appelle avant de coder ou de publier une règle métier, un seuil, un calcul ou un texte technique sur la montagne, jamais pour un changement purement technique ou graphique. Un agent de domaine qui tombe sur une telle question l'écrit dans son rapport. Il sert aussi aux courses personnelles, avec la skill `preparer-une-course` ; ces informations-là n'entrent jamais dans ce dépôt, qui est public.
- **Agent de relecture `refonte`** (`.claude/agents/refonte.md`, créé à la demande de la personne le 22/12/2026) : après chaque fusion dans `main`, ou sur « continue la refonte », il relit ce qui est entré depuis le dernier commit noté dans `docs/refonte/refonte-relecture.md`, enlève le AI slop (textes, code, interface) et rend les écrans plus intuitifs. Jamais la page d'accueil. Il corrige l'affichage et les textes ; un changement de logique, de source ou de calcul, il le signale pour l'agent du domaine.
- **Nouvelle idée hors des dix domaines** : demander à la personne s'il faut créer un nouvel agent avant de le faire.

## Modèles

- Les agents tournent sur Sonnet par défaut. Le chef d'orchestre passe une tâche mécanique (renommage, texte, petite correction) sur Haiku pour économiser.
- Opus dans un agent seulement si la personne le demande.

## Branches et PR

- `main` = le site en ligne : chaque fusion dans `main` publie alpisafe.vercel.app.
- Une branche par lot : `<domaine>/<sujet-court>` (ex. `meteo/rafales-par-altitude`), partie de `main` à jour.
- Jusqu'à 3 agents en parallèle, chacun dans son propre worktree git, sur des fichiers distincts autant que possible. Fichiers partagés (`src/shared/i18n/fr.ts`, `src/ui/styles/globals.css`, `src/shared/providers/index.ts`, `src/shared/securite/csp.ts`, `docs/reste-a-faire.md`) : chaque agent n'y touche que ses propres clés ou sections ; le chef d'orchestre règle les conflits avant de demander la fusion.
- L'agent commite sur sa branche (un ou plusieurs commits). Il ne pousse pas, n'ouvre pas de PR et ne fusionne jamais.
- Le chef d'orchestre vérifie, pousse la branche, ouvre la PR (CI et aperçu Vercel) et la présente à la personne. **Fusion seulement sur son accord explicite**, en squash (un commit par PR), puis suppression de la branche.
- Jamais de force push, jamais d'auto-merge, jamais de déploiement direct.

## Contrôles selon le changement

| Changement | En plus des vérifications communes |
|---|---|
| Important (plusieurs fonctionnalités, données enregistrées, fichier partagé) | Avant de coder : fichiers, pages et fonctions qui en dépendent, et ce qui peut casser. Relecture par `reviewer` |
| Visible à l'écran | `.claude/rules/interface.md` (chargée toute seule sur ces fichiers) |
| Règle ou texte sur la montagne | Avis de `mountain-expert` |
| Page ou adresse | Titre, description, liens internes, sitemap, redirection de l'ancienne adresse |
| Dépendance ajoutée | Licence, poids, `npm audit --omit=dev` |

- **Avant chaque push** : relire `git diff origin/main...HEAD` et y chercher une clé, un fichier `.env` ou une donnée personnelle. Le dépôt est public : une clé poussée est à révoquer, même si le commit est retiré.
- **Quand une erreur résiste** : trouver la cause avant de corriger, et changer d'hypothèse à chaque essai. Après trois essais, ou si la correction demande de changer l'architecture ou risque de perdre des données, s'arrêter et le dire à la personne.
- **Amélioration repérée en passant** : la noter dans le rapport avec son intérêt et sa priorité, sans la coder.

## Règles qui valent pour tous les agents

- Ne jamais lire, afficher ni demander une clé : `.env.local` et tout vrai `.env` sont interdits de lecture. Clés Météo-France, Windy, DATAtourisme, mot de passe de base et `service_role` de Supabase : saisies par la personne seulement, jamais dans le code ni le chat.
- Ne jamais écrire « sûr », ni donner un feu vert, un verdict de risque ou un classement de sécurité. Toujours dire les limites d'une donnée, sa source et sa date.
- Aucune source branchée sans licence et coût vérifiés et notés dans `docs/sources-et-licences.md`, selon la méthode de `.claude/skills/verifier-une-source/SKILL.md`. Aucune lettre, aucun achat, aucun compte créé, aucune action sur un service extérieur sans accord de la personne.
- Rangement du code : par fonctionnalité dans `src/features/<nom>/` (`composants`, `logique` sans React ni réseau, `donnees`, `tests`) ; `src/ui` pour l'interface commune, `src/shared` seulement pour ce qui sert à plusieurs fonctionnalités ; `src/app` ne garde que les routes. Voir « Où modifier quoi ? » dans `README.md`.
- Tests d'abord, vus échouer. Vérifications : `npm run typecheck`, `npx eslint . --ignore-pattern '.claude/**'`, `npx vitest run --exclude '.claude/**' --exclude 'node_modules/**' --exclude 'tests/e2e/**'`, `npm run build`, puis les parcours e2e du domaine avec `rm -rf .next/cache && CI=1 npx playwright test <fichiers>`. Le budget de poids (`tests/e2e/performance.spec.ts`) doit rester vert.
- Lire la doc Next.js dans `node_modules/next/dist/docs/` avant d'écrire du code Next (le middleware s'appelle `proxy.ts`).
- Textes en français, tutoiement, ton « partenaires de cordée ». Docs et messages de commit en prose normale, terminés par la ligne `Co-Authored-By` demandée par la session.
- Mettre à jour la doc du domaine (`docs/reste-a-faire.md`, la conception dans `docs/superpowers/specs/`) dans le même lot.
- Rapport final court : statut, branche, commits, fichiers, vérifications réellement lancées avec leurs chiffres, points d'attention.
