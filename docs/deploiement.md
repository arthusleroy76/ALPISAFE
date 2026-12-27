# Déploiement d'essai sur Vercel

État au 01/12/2026, 16 h 23 (constaté dans le tableau de bord) : le projet Vercel `alpisafe` (offre Hobby) est relié au dépôt ; **chaque envoi sur `main` met la production à jour** : https://alpisafe.vercel.app, version `958145e` « Ready ». Le 01/12, la personne a demandé : « met a jour github et vercel pour voir les progrès ».

**Fermé le 4/12/2026 à 23 h 58** : sur demande de la personne, « Vercel Authentication » est réglé sur **All Deployments** (Settings → Deployment Protection) ; une demande sans connexion est redirigée (302) vers la connexion Vercel, pages, relais et `robots.txt` compris. Le niveau précédent, « Standard Protection », laissait le domaine de production ouvert. Il faut être connecté à Vercel avec le compte propriétaire pour voir le site. La double authentification du compte reste proposée par Vercel (non activée, c'est le compte de la personne). Avant la fermeture : le domaine de production répondait **sans connexion** (vérifié par une demande anonyme). L’indexation est fermée (`noindex`, `robots.txt`), mais toute personne ayant l’adresse peut ouvrir le site, relais SLF compris. La météo gratuite n’a été acceptée que pour un prototype privé.

## Réglages du projet
| Réglage | Valeur |
|---|---|
| Dépôt | `arthusleroy76/ALPISAFE` (privé), branche `main` |
| Préréglage | Next.js (détecté), racine du dépôt, commandes par défaut |
| Node | 26.x (`engines` de `package.json`) |
| Variables | **Aucune obligatoire, aucun secret.** `NEXT_PUBLIC_SITE_URL` : à renseigner avec un domaine propre ; sinon le domaine Vercel est repris |
| Indexation | Fermée tant que `NEXT_PUBLIC_ALLOW_INDEXING` ne vaut pas `true` : la laisser fermée |

## Étapes (la connexion est faite par la personne)
1. Sur https://vercel.com/new : se connecter avec GitHub, autoriser l'application Vercel sur le seul dépôt `ALPISAFE`.
2. Importer le dépôt avec les réglages ci-dessus, puis « Deploy ».
3. Dans Settings → Deployment Protection : activer « Vercel Authentication » pour **tous les déploiements** si l'option est proposée.

## À savoir avant de valider
- Le premier déploiement d'un projet est un déploiement de **production** ; ensuite, chaque push sur `main` redéploie automatiquement.
- Offre Hobby : usage **personnel et non commercial** seulement ([règles](https://vercel.com/docs/limits/fair-use-guidelines)). AlpiSafe vise une marketplace : prévoir l'offre Pro avant tout usage commercial (tarif à vérifier).
- Protection : sur Hobby, la protection standard couvre les préversions mais pas forcément le domaine de production ; la protection de tous les déploiements est à vérifier dans le tableau de bord ([documentation](https://vercel.com/docs/deployment-protection)).
- Une fois en ligne, les services tiers (IGN, OpenFreeMap, Mapterhorn, Photon, Open-Meteo) sont appelés depuis le navigateur des visiteurs, sans garantie de service : voir `sources-et-licences.md`.
- **SLF** : bulletin sous CC BY 4.0 ; le relais `/api/avalanche/ch` demande un serveur Next.js (pas un export statique). Chaque instance garde sa réponse dix minutes : avec beaucoup d’instances, prévoir un cache partagé.
- **Open-Meteo** : l’offre gratuite n’est acceptée que pour le prototype privé (décision du 30/11/2026). Avant toute ouverture publique, prendre l’offre payante, ou couper avec `NEXT_PUBLIC_OPEN_METEO_URL=off`. L’écart entre les scénarios appelle un autre hôte, `NEXT_PUBLIC_OPEN_METEO_ENSEMBLE_URL` (défaut `https://ensemble-api.open-meteo.com`, `off` pour le retirer) : l’offre payante Standard n’inclut pas l’API Ensemble (à confirmer sur la page des tarifs, voir `sources-et-licences.md`), donc la couper aussi avec Standard.
- Les textes de sécurité sont provisoires et les mentions légales ne sont pas écrites : pas d'ouverture au public en l'état.
