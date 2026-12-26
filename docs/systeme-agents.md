# Système d'agents AlpiSafe

Rédigé le 26/12/2026. Il répond au prompt « système multi-agents » de la personne (25/12/2026) et à sa mise à jour du 26/12/2026. Les règles à suivre sont dans `AGENTS.md` ; cette page dit qui fait quoi et ce qui ne marche pas tout seul.

## Qui fait quoi

| Rôle demandé | Ce qui le tient | Modèle |
|---|---|---|
| Manager | La session principale : elle découpe, délègue, vérifie et demande les accords | Celui choisi dans l'app |
| Router | Le tableau des domaines dans `AGENTS.md`, et les réglages personnels de la personne pour ranger les sessions | Aucun appel à part |
| Executor | Les dix agents de domaine ; `implementer` hors domaine | Sonnet |
| Reviewer | `reviewer` (code), `refonte` (textes et écrans après fusion), `debugger` (bug tenace) | Sonnet |
| Mountain Expert | `.claude/agents/mountain-expert.md` et la skill `preparer-une-course` | Sonnet |
| Recherche simple | `scout` | Haiku |

Il n'y a pas d'agent `manager` ni `router` : un sous-agent repart de zéro et ne parle pas à la personne. Il aurait coûté un appel de plus à chaque demande pour refaire ce que la session principale fait déjà.

SEO, interface, sécurité et performance sont tenus par les agents `seo-contenu` et `design`, le tableau des contrôles d'`AGENTS.md`, les tests e2e et le budget de poids.

## Ce qui se charge tout seul

| Élément | Quand |
|---|---|
| `AGENTS.md` | À chaque session ouverte dans le projet |
| `.claude/rules/interface.md` | Quand Claude ouvre un fichier d'écran |
| Agents et skills | Leur description est connue dès le début ; ils travaillent seulement quand la session les appelle |

Ne pas créer de `CLAUDE.md` à la racine : Claude Code lirait ce fichier à la place d'`AGENTS.md` ([doc officielle](https://code.claude.com/docs/en/memory)).

## Mémoire

- **Du projet** : `docs/architecture.md`, `docs/reste-a-faire.md`, `docs/feuille-de-route-calendrier.md`, les conceptions de `docs/superpowers/specs/`.
- **Privée, hors du dépôt** : tâches, décisions, enseignements, archives de sessions et profil montagne. Le dépôt est public, ces fichiers restent sur le Mac de la personne.

## Limites

- Rien n'oblige techniquement la session à appeler `mountain-expert` : c'est une consigne, à contrôler à la relecture d'une PR qui touche une règle montagne.
- Un agent ne parle pas à la personne. Pour une course personnelle, la session principale suit la skill et pose les questions ; l'agent sert à une étude ou à un second avis.
- Le document de référence sur le matériel s'arrête au début de « Matériel individuel ». La suite reste à fournir.
- La recherche de clés avant un push est faite par Claude. La détection automatique de GitHub est désactivée sur ce dépôt au 26/12/2026.
