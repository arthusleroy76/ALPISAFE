# Refuges & Abris : audit et proposition (25/12/2026)

Statut : **à valider par la personne**. Aucun code du site n'a changé. Audit fait sur `f48c2cf` (`main` à jour).

## 1. Architecture actuelle

| Sujet | Constat | Où |
|---|---|---|
| Base technique | Next.js 16.4 (App Router, Cache Components), React 19.3, TypeScript strict, Tailwind 4, MapLibre GL 6 | `package.json` |
| Rangement | Par fonctionnalité : `logique` (pure), `donnees`, `composants`, `tests` | `src/features/`, `docs/architecture.md` |
| Serveur | Des relais avec cache mémoire (météo-neige, avalanche, OSM, camptocamp, webcams). Aucune API interne qui écrit | `src/app/api/` |
| Navigation | Carte, Préparer une sortie, Météo, Marketplace ; puis Sources, Sécurité, Compte (si allumé) | `src/ui/layout/nav.ts` |
| Base de données | Supabase (Paris, offre Free). Trois tables : `sorties`, `partages`, `positions_partagees`. Pas de PostGIS | `supabase/migrations/` |
| Comptes | Supabase Auth, **éteints en ligne** (`NEXT_PUBLIC_ACCOUNTS_ENABLED`) | `src/features/comptes/`, `src/proxy.ts` |
| Rôles, administration | **Aucun** rôle, aucun écran d'administration, aucune clé `service_role` dans l'application | recherche dans `src/` |
| Notifications | Alertes locales : comparaison à l'ouverture du site, une par jour au plus. Ni e-mail, ni push | `src/features/alertes/` |
| Tâches planifiées | `pg_cron` dans la base (une purge horaire). Rien d'autre | migration du 18/12 |
| Langues | Français seulement. `[lang]` renvoie 404 pour le reste, les liens `/fr/...` sont écrits en dur | `src/app/[lang]/layout.tsx`, `src/shared/i18n/` |
| Déploiement | Chaque fusion dans `main` publie. CI : lint, types, tests, build, parcours | `.github/workflows/` |

### Ce qui existe déjà pour les refuges

- **refuges.info** : recherche à la demande autour d'un point (8 km) ou le long d'une trace (3 km), fiche, commentaires, points d'eau, passages délicats.
- **OpenStreetMap** : période d'ouverture et réservation déclarées, lues à l'ouverture d'une fiche, avec rapprochement prudent par nom et distance (`logique/opening.ts`).
- **camptocamp** : points de passage dont les refuges.
- **Sortie** : jusqu'à 20 refuges copiés et datés (`KeptHut`).
- Un état absent est déjà affiché comme inconnu. Cette règle est à garder.

### Deux écarts avec le cahier des charges

1. **Prépa n'a pas d'étape « Refuge »**. Les étapes sont Lieu et date, Météo, Conditions, Organisation, Repli, Relire. Le refuge est un bloc de « Organisation » (« La veille »), visible seulement si la personne répond qu'elle dort sur place.
2. **Ce bloc ignore la trace**. Il cherche dans un cercle de 8 km autour du lieu, même quand un tracé est joint (`OrganisationStep.tsx`, `areaAroundCenter`). Le calcul de corridor existe et sert dans l'atelier (`areaAlongTrack`, `hutsNear`) : il est réutilisable.

## 2. À préserver

- Carte, Préparer, Météo, atelier `/fr/carte/outils`, page `/fr/outils/refuges`, hors-ligne.
- Le format des sorties enregistrées : `KeptHut.id` est un numéro refuges.info. Tout nouvel identifiant s'ajoute dans un champ facultatif.
- Les règles du projet : rien ne part vers un tiers sans geste de la personne, jamais le mot « sûr », source et date toujours visibles.
- Le budget de poids des pages (`tests/e2e/performance.spec.ts`).

## 3. Points d'intégration

| Besoin | Point d'accroche |
|---|---|
| Onglet après Météo, avant Marketplace | `mainNav`, `currentNavId` ; libellé court « Refuges » sur téléphone |
| Pages | `src/app/[lang]/refuges/` (liste et carte) et `src/app/[lang]/refuges/[id]/` (fiche) |
| Code | `src/features/refuges/`, étendu et non doublé |
| Carte | Une carte légère sur le modèle de `SimpleMap`, avec source GeoJSON groupée |
| Prépa | Bloc de « Organisation » : `areaAlongTrack` si une trace existe, sinon le cercle actuel |
| Alertes | `src/features/alertes/logique/changes.ts`, pensé pour resservir côté serveur |

## 4. Contraintes et risques

| Risque | Fait constaté | Réponse |
|---|---|---|
| Service en direct trop fragile pour l'Europe | Le 25/12, un comptage des refuges sur tout l'arc alpin a échoué sur l'instance Overpass principale : délai dépassé après 46 s | Catalogue préparé à l'avance, par petites zones |
| Licences incompatibles | refuges.info est en CC BY-SA 2.0, OpenStreetMap en ODbL. Fondre les deux dans une même base pose une question juridique non tranchée | Sources gardées séparées, reliées par identifiant ; pas de copie en masse de refuges.info |
| refuges.info | Service bénévole ; sa documentation demande la prudence sur les grandes exportations ; la personne a choisi de ne pas lui écrire | Rester à la demande, comme aujourd'hui |
| Clubs alpins | Dans le registre, la FFCAM interdit les robots (`Disallow: /`) et hut-reservation.org n'a ni API publique ni conditions trouvées. Le portail du CAS suisse a été lu le 22/12 (voir le registre). CAI, FEDME, ÖAV et DAV : **aucune fiche trouvée dans le registre** | Vérification source par source avant tout import |
| Données personnelles | Décision du 14/12 : aucune donnée d'utilisateur avant Supabase Pro (25 USD/mois, tarif lu le 04/12), DPA signé et confidentialité relue | Phases 3 à 5 bloquées jusque-là |
| Supabase Free | Pause après une semaine sans activité, pas de sauvegarde | Ne pas en faire dépendre la lecture publique |
| Marqueurs | Les refuges sont des éléments HTML un par un (`MapCanvas.tsx`) : inadapté à des milliers de points | Source GeoJSON avec regroupement |
| `MapExplorer.tsx` | 1 169 lignes, relie presque tout | Ne rien y ajouter |
| Tests qui changeront | `nav.test.ts`, `navigation.spec.ts`, `pages.spec.ts` figent quatre onglets | Mise à jour dans le lot de l'onglet |
| Largeur sur téléphone | Cinq onglets sur une ligne | Mesure à 375 px avant fusion |
| Cinq langues | Tout le site suppose le français | Chantier à part, voir section 8 |

## 5. Modèle recommandé

### Où ranger les données

| Option | Pour | Contre |
|---|---|---|
| **A. Catalogue en fichiers, puis base pour les déclarations (recommandé)** | Gratuit ; retour arrière par Git ; lecture publique sans base ; corridor calculé sur l'appareil sans rien envoyer à un tiers ; compatible avec le hors-ligne | Mise à jour par lot, pas en continu ; une étape de plus en phase 3 |
| B. Tout dans Supabase tout de suite | Modèle relationnel unique dès le départ | Pause et absence de sauvegarde sur l'offre Free, ou 25 USD/mois dès maintenant pour des données publiques |
| C. Tout en direct chez les sources | Rien à stocker | Pas de vue européenne, pannes, délais dépassés |

Avec A, le catalogue dit **ce qui existe et où**. La base ajoutera en phase 3 **ce qui est déclaré** (ouverture, présence, espace hiver). Un import ne peut donc pas passer pour une confirmation du jour.

### Structure

- **Structure** : identifiant AlpiSafe stable, catégorie, nom officiel, autres noms avec leur langue, coordonnées, altitude, pays, région, massif.
- **Référence** : lien vers chaque source (source, identifiant chez elle, licence, date de collecte). Plusieurs par structure.
- **Information** : une ligne par champ et par source, avec valeur, date de la source, date de collecte, date de confirmation, auteur, niveau de vérification, durée de validité. Une correction ajoute une ligne, l'ancienne reste.
- **Six états indépendants** : ouverture, gardiennage, présence, espace hiver, réservation, accès. Chacun a « inconnu » par défaut. Aucune fonction ne déduit un état d'un autre.
- **Fiabilité calculée par champ** : confirmé, déclaré, à actualiser, signalement en cours, inconnu.
- **Doublons** : fusion automatique seulement si nom, nature et distance concordent sans ambiguïté ; le reste part dans une liste à relire.

Relations prévues en base (phase 3) :

```
structures 1─n references n─1 sources
structures 1─n informations n─1 sources
structures n─n gestionnaires (via habilitations : compte, rôle, structure)
structures 1─n signalements ; structures n─n comptes (via suivis)
toute écriture ─> journal
```

Les droits suivront le modèle actuel : sécurité par ligne forcée, aucun droit par défaut, écritures par fonctions qui vérifient le compte. Migrations rejouables et seulement additives.

## 6. Plan

| Phase | Contenu | Dépend de |
|---|---|---|
| 1. Socle | Sources vérifiées, modèle, import Alpes et Pyrénées, doublons | Validation de ce document |
| 2. Public | Onglet, carte, recherche, filtres, fiche, corridor réglable dans Prépa | Phase 1 |
| 3. Gardiens | Rôles, habilitations, espace mobile, administration | Supabase Pro, DPA, confidentialité relue, envoi d'e-mails, CAPTCHA |
| 4. Automatisation | E-mails entrants, propositions, relances, péremption | Phase 3, service d'e-mail entrant à choisir et chiffrer |
| 5. Communauté | Signalements modérés, suivi, alertes, historique | Phase 3, une personne qui modère |
| 6. Europe | Autres massifs, partenariats | Réponses des organismes |

Retour arrière : une branche et une PR par lot, un interrupteur dans `providers` pour l'onglet, migrations additives.

## 7. Phase 1 proposée

Rien de visible sur le site, aucune dépense, aucun compte, aucun message envoyé.

1. **Sources** : inventaire des organismes des pays alpins et pyrénéens avec la skill `verifier-une-source`. Résultat dans `docs/sources-et-licences.md`. Une source sans licence claire est seulement reliée.
2. **Modèle** : types, états indépendants, fraîcheur par champ, provenance. Tests écrits d'abord, dont les scénarios 1, 2, 3 et 8.
3. **Import** : script lancé à la main, OpenStreetMap par petites zones, puis les sources institutionnelles permises. Noms, pays, massif, doublons, champs manquants, rapport des changements.
4. **Catalogue** : fichiers découpés par zone, avec attribution et date. Le nombre réel de structures sera connu ici ; il n'est pas estimé aujourd'hui.

Fini quand : les tests passent, le rapport d'import liste comptes, doublons et rejets, et un échantillon par pays a été comparé à la source.

## 8. Ce qui manque

| Question | Quand | Proposition |
|---|---|---|
| Catalogue en fichiers (A) ou base tout de suite (B) | **Maintenant** | A |
| Cinq langues : le module seul ou tout le site | Phase 2 | Module d'abord, textes par clé ; une langue ouvre quand sa traduction est relue |
| Budget Supabase Pro, service d'e-mail, CAPTCHA | Phase 3 | Prix à lire à ce moment |
| Qui valide les gardiens et modère | Phase 3 | À désigner |
| Clé DATAtourisme, demandée le 14/12 | Si elle arrive | France seulement |

## 9. État de départ mesuré

- Types et lint : aucune erreur.
- Tests unitaires : 1 768 sur 1 768, dans 150 fichiers.
- Parcours navigateur du périmètre (navigation, refuges, outil refuges, préparer, mobile, budget de poids) : 139 sur 139 (ordinateur et mobile simulés, 2 min 36 s).
- Pas lancé : le reste des parcours, que la CI exécute à chaque PR.

## 10. Organismes publics (25/12/2026)

- **Base à part**, pour la licence : le catalogue est sous ODbL ; les listes publiques restent une base indépendante (`public/data/refuges-officiels/`), reliée par identifiant de structure (notion de « Collective Database » de l'OSMF). Rien n'est recopié dans une fiche du catalogue, et ni les états, ni les filtres, ni `points.json` n'en dépendent.
- **Liaison sans ambiguïté seulement** (`logique/catalogue/officiel.ts`) : une seule structure convient, et une seule fiche de la même source la réclame. Même nom distinctif à 150 m au plus, ou nom inclus dans l'autre (un mot commun de 4 lettres) à 50 m au plus. Jamais un bivouac avec un refuge, un refuge gardé avec un abri, un local d'hiver ou une annexe avec le refuge. Une fiche sans nom n'est jamais reliée. Le reste va dans `docs/refuges/officiel-a-relire.json`. Une décision relue à la main passe avant la règle ; une fiche qui réunit deux bivouacs peut être reliée aux deux.
- **Affichage** : jamais « officiel » (la Licence Ouverte 2.0 et l'IODL 2.0 interdisent de donner ce caractère à une reprise). Trois cas séparés : trouvé, aucun organisme lu ne le donne, lecture en échec ; et la zone sans aucune liste.
- **Chargement** : à l'ouverture d'une fiche, `index.json` puis la seule case utile.
