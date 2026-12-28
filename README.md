# AlpiSafe

Préparer une sortie en montagne : carte des Alpes en 2D et 3D, trace GPX, météo, bulletins d'avalanche, refuges, horaire estimé et plan B. Prototype en développement : il aide à préparer, il ne dit jamais qu'une course est sûre.

Next.js (App Router), TypeScript, Tailwind CSS, MapLibre, npm.

## Où modifier quoi ?

| Je veux modifier… | Dossier ou fichier |
|---|---|
| La météo (prévision, altitude, modèles, neige mesurée) | [`src/features/meteo-avalanches/meteo/`](src/features/meteo-avalanches/meteo/) |
| Les bulletins d'avalanche et le degré de danger | [`src/features/meteo-avalanches/avalanches/`](src/features/meteo-avalanches/avalanches/) |
| La carte, ses couches, ses marqueurs | [`src/features/carte/`](src/features/carte/) : écrans dans `composants/`, fonds et couches dans `style/`, pentes et orientations dans `relief/` |
| La préparation d'une sortie | [`src/features/preparation-sorties/`](src/features/preparation-sorties/) : les six pages dans `composants/parcours/`, l'atelier détaillé dans `composants/atelier/`, le tracé, le GPX et le profil dans `composants/trace/` |
| La synthèse d'une sortie (« Relire ») | Affichage : [`composants/relecture/`](src/features/preparation-sorties/composants/relecture/). Règles : [`review.ts`](src/features/preparation-sorties/logique/parcours/review.ts) et [`synthesis.ts`](src/features/preparation-sorties/logique/sortie/synthesis.ts) |
| Les refuges | [`src/features/refuges/`](src/features/refuges/) |
| La page « Refuges & Abris » | Écrans dans [`composants/catalogue/`](src/features/refuges/composants/catalogue/), style [`catalogue.css`](src/features/refuges/catalogue.css), textes des cinq langues dans [`i18n/refuges/`](src/shared/i18n/refuges/) (les autres langues ont leurs routes dans `src/app/<langue>/`) ; données dans `public/data/refuges/`, refaites par `node scripts/refuges-catalogue.mjs` |
| Les résultats du questionnaire | Pas d'écran dans le site, voir [plus bas](#résultats-du-questionnaire) |
| Les itinéraires (camptocamp, OpenStreetMap, Skitour) | [`src/features/itineraires/`](src/features/itineraires/) |
| L'accueil et son relief 3D | [`src/features/accueil/`](src/features/accueil/), textes de la page dans [`src/app/[lang]/page.tsx`](<src/app/[lang]/page.tsx>) |
| Les couleurs, polices et styles globaux | [`tokens.ts`](src/ui/styles/tokens.ts) et [`globals.css`](src/ui/styles/globals.css) |
| L'en-tête, le menu, le pied de page | [`src/ui/layout/`](src/ui/layout/) (entrées du menu : `nav.ts`) |
| « Aller à », la recherche de l’en-tête | [`src/features/aller-a/`](src/features/aller-a/) : index et recherche dans `logique/`, mots qui mènent aux pages dans [`fr-aller-a.ts`](src/shared/i18n/fr-aller-a.ts) |
| Les boutons, icônes et éléments communs | [`src/ui/composants/`](src/ui/composants/) |
| Les textes de l'interface | [`src/shared/i18n/`](src/shared/i18n/) |
| Une source de données (adresse, coupure) | [`src/shared/providers/index.ts`](src/shared/providers/index.ts), puis [`docs/sources-et-licences.md`](docs/sources-et-licences.md) |
| La recherche de lieux | [`src/shared/recherche-lieux/`](src/shared/recherche-lieux/) |
| Glaciers et climat | [`src/features/climat-glaciers/`](src/features/climat-glaciers/) |
| Webcams, parkings, zones protégées, domaines skiables | `src/features/webcams/`, `parkings/`, `zones-protegees/`, `domaines-skiables/` |
| Débits et glace | [`src/features/debits-et-glace/`](src/features/debits-et-glace/) |
| Massifs (liste et pages) | [`src/features/massifs/`](src/features/massifs/) |
| Le carnet d’observations de terrain (`/fr/observation`, gardé sur l’appareil) | [`src/features/communaute/`](src/features/communaute/), textes dans [`fr-observations.ts`](src/shared/i18n/fr-observations.ts) |
| Alertes sur une sortie suivie | [`src/features/alertes/`](src/features/alertes/) |
| Lecture sans réseau | [`src/features/hors-ligne/`](src/features/hors-ligne/) |
| Comptes, partage GPS (éteints par défaut) | [`src/features/comptes/`](src/features/comptes/), [`src/features/partage-gps/`](src/features/partage-gps/), base dans [`supabase/`](supabase/) |
| Marketplace (page d'attente) | [`src/app/[lang]/marketplace/page.tsx`](<src/app/[lang]/marketplace/page.tsx>) |
| Une adresse du site, un titre de page | [`src/app/`](src/app/) |

## Arborescence

```
src/
├── app/                      pages et routes API : l'adresse suit le dossier, le code vient de features/
├── features/
│   ├── accueil/
│   ├── meteo-avalanches/
│   │   ├── meteo/
│   │   └── avalanches/
│   ├── carte/
│   ├── preparation-sorties/
│   ├── itineraires/
│   ├── refuges/
│   └── alertes, climat-glaciers, comptes, debits-et-glace, domaines-skiables,
│       hors-ligne, massifs, parkings, partage-gps, webcams, zones-protegees
├── ui/                       layout, composants, styles
├── shared/                   code utilisé par plusieurs fonctionnalités
└── proxy.ts                  session des comptes, emplacement imposé par Next.js
docs/                         conceptions, sources, suivi ; prompt-maitre/ pour les évolutions, refonte/ pour les refontes
public/                       icônes, données des glaciers, trace de démonstration
scripts/                      fabrication du relief, des contours et mesures
supabase/                     migrations de la base
tests/                        e2e/ (parcours dans le navigateur), fixtures/, unit/ (tests transverses)
```

Dans une fonctionnalité : `composants/` (React), `logique/` (fonctions pures, sans réseau), `donnees/` (réseau et stockage), `tests/`. Les plus petites sont à plat.

Ancien chemin introuvable ? [docs/correspondance-chemins.md](docs/correspondance-chemins.md).

## Installer et lancer

Node 26 (`.nvmrc`).

```bash
npm ci
npm run dev
```

Puis http://localhost:3000 (ajouter `-- --port 3123` si le port est pris). Aucune clé n'est nécessaire.

## Vérifier

```bash
npm run check   # lint, types, tests unitaires, build
npm run e2e     # parcours Playwright (npx playwright install chromium la première fois)
```

Séparément : `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Le site construit se lance avec `npm run start`.

## Variables d'environnement

Aucune n'est obligatoire. Modèle commenté : [`.env.example`](.env.example), à copier en `.env.local`.

- **Clés secrètes, lues par le serveur seulement** : `METEOFRANCE_API_KEY` (bulletin français), `WINDY_WEBCAMS_API_KEY` (webcams), `SKITOUR_API_KEY` (topos Skitour). Sans clé, la section n'existe pas. Adresse du bulletin français : `METEOFRANCE_BRA_URL`.
- **Site** : `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ALLOW_INDEXING`, `NEXT_PUBLIC_SW`.
- **Comptes** : `NEXT_PUBLIC_ACCOUNTS_ENABLED`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Pour les essayer avec le réseau gardiens : [projet Supabase de test](docs/supabase-projet-de-test.md).
- **Fonds et relief** : `NEXT_PUBLIC_OPENFREEMAP_URL`, `NEXT_PUBLIC_TERRAIN_TILES`, `NEXT_PUBLIC_TERRAIN_ATTRIBUTION`, `NEXT_PUBLIC_IGN_ENABLED`, `NEXT_PUBLIC_IGN_SLOPES_ENABLED`, `NEXT_PUBLIC_IGN_PHOTO_ENABLED`, `NEXT_PUBLIC_IGN_TRACES_ENABLED`, `NEXT_PUBLIC_IGN_RELIEF_ENABLED`, `NEXT_PUBLIC_SWISSTOPO_MAP_ENABLED`, `NEXT_PUBLIC_SWISSTOPO_PHOTO_ENABLED`, `NEXT_PUBLIC_SWISSTOPO_ROUTES_ENABLED`.
- **Recherche, refuges, itinéraires** : `NEXT_PUBLIC_IGN_SEARCH_URL`, `NEXT_PUBLIC_PHOTON_URL`, `NEXT_PUBLIC_REFUGES_URL`, `NEXT_PUBLIC_C2C_URL`, `NEXT_PUBLIC_OVERPASS_URL`.
- **Météo, neige, eau** : `NEXT_PUBLIC_OPEN_METEO_URL`, `NEXT_PUBLIC_SLF_BULLETIN_URL`, `NEXT_PUBLIC_EUREGIO_BULLETIN_URL`, `NEXT_PUBLIC_INCIDENTS_URL`, `NEXT_PUBLIC_HUBEAU_URL`, `NEXT_PUBLIC_LINDAS_URL`, `NEXT_PUBLIC_PEGEL_AT_URL`, `NEXT_PUBLIC_VIGICRUES_URL`, `NEXT_PUBLIC_DWD_WMS_URL`, `NEXT_PUBLIC_RAINVIEWER_URL`, `NEXT_PUBLIC_EUMETVIEW_WMS_URL`, `NEXT_PUBLIC_GIBS_WMTS_URL`.
- **Lues mais sans effet dans l'application aujourd'hui** ([feuille de route, n° 1](docs/prompt-maitre/feuille-de-route.md#à-corriger)) : `NEXT_PUBLIC_SLF_SNOW_URL`, `NEXT_PUBLIC_MF_NIVO_URL`, `NEXT_PUBLIC_SWISS_ZONES_URL`, `NEXT_PUBLIC_APICARTO_URL`.
- **Tests** : `E2E_PORT`, `ALPISAFE_DIST_DIR`.

## Résultats du questionnaire

Le questionnaire est une enquête externe auprès de pratiquants. Le site n'a ni formulaire d'enquête, ni calcul, ni écran de résultats.

- Analyse des réponses : [docs/analyse-questionnaire-2026-12.md](docs/analyse-questionnaire-2026-12.md)
- Du besoin à la fonctionnalité : [docs/suivi-questionnaire.md](docs/suivi-questionnaire.md)

Pour créer un écran, il manque la liste des chiffres à publier et ton accord. Le module irait dans `src/features/resultats-questionnaire/`, avec une page dans `src/app/[lang]/`. Les réponses brutes contiennent des adresses e-mail : elles restent hors du dépôt.

## Faire évoluer AlpiSafe

- Prompt maître d'origine : [`../ALPISAFE-prompt-maitre.md`](../ALPISAFE-prompt-maitre.md), dans le dossier parent, hors du dépôt
- [Prompt maître évolué](docs/prompt-maitre/prompt-maitre-evolue.md) : exigences, existant, écarts, propositions
- [Feuille de route](docs/prompt-maitre/feuille-de-route.md) : à corriger, à compléter, plus tard
- [Refontes](docs/refonte/README.md) : toutes les conceptions successives, celle en vigueur et le journal de relecture
- [Reste à faire](docs/reste-a-faire.md) et [reprise du travail](docs/reprise.md)
- [Architecture](docs/architecture.md), [sources et licences](docs/sources-et-licences.md), [design](docs/design-system.md), règles de travail dans [AGENTS.md](AGENTS.md)

## Ce qui fonctionne

- `/fr/carte` : la carte, la recherche de lieux (IGN en France, OpenStreetMap par Photon ailleurs, envoi au lancement seulement) et « Préparer une sortie ici ».
- `/fr/preparer` : six pages, Lieu, Météo, Conditions, Organisation, Repli et Relire, avec enregistrement sur l'appareil.
- `/fr/carte/outils` : l'atelier complet. Topo Alpes ou Plan IGN (repli annoncé hors France ou en panne), 2D/3D sur modèle de terrain réel, couches, tracé à la main (lignes droites annoncées), import GPX local, profil relié à la carte (souris, doigt, clavier). Aussi : horaire estimé avec sa méthode, variante comparée sans classement, heure de demi-tour et plan B, cotation saisie dans une échelle publiée (CAS, FFME, FFRandonnée), export GPX et fiche.
- `/fr/meteo` : prévision, bulletin d'avalanche et retours récents, sans la carte.
- `/fr/outils`, `/fr/massifs`, `/fr/climat/glaciers-suisses`, `/fr/hors-ligne` : outils séparés, massifs, glaciers et lecture sans réseau.
- `/fr` : accueil de nuit, chaîne des Écrins en 3D (Three.js, chargé là seulement). Replis sans JavaScript, sans WebGL et avec « réduire les animations ».
- `/fr/sources`, `/fr/securite`, `/fr/design` (directions visuelles, non indexée).

Limites de chaque module : [prompt maître évolué, section 2](docs/prompt-maitre/prompt-maitre-evolue.md#2-ce-qui-existe-et-ses-limites).

## Données fictives

La trace de démonstration (`public/demo/`) et les exemples de `/fr/design` sont fictifs et annoncés comme tels. Les fichiers de `tests/fixtures/` servent aux tests seulement.
