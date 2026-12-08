# Itinéraires en ligne (camptocamp et OpenStreetMap) — plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** chercher autour du centre de la carte des itinéraires camptocamp et des sentiers balisés OpenStreetMap, les voir en aperçu, puis les charger comme une trace ou une variante. Chaque fois, l'avertissement, la source et l'attribution suivent la trace.

**Architecture :**
- Fonctions pures dans `src/domain/routes/` : URL, lecture des réponses, couture, découpe, GPX.
- Client navigateur dans `src/lib/routes.ts`. Il appelle Overpass directement et camptocamp à travers le relais du serveur `/api/itineraires/c2c` (camptocamp refuse les `Origin` étrangers).
- Un hook et une section dans Explorer.
- La trace chargée passe par le `loadGpx` existant. Sa provenance voyage dans le GPX lui-même : métadonnées et extension `alpisafe:origin`, relues par `parseGpx`.

**Tech Stack :** Next.js 16.4 (App Router, lire `node_modules/next/dist/docs/` avant tout code Next), React 19, TypeScript, MapLibre, fast-xml-parser, Vitest, Playwright.

**Spec :** `docs/superpowers/specs/2026-12-08-itineraires-en-ligne-design.md` (approuvée le 8 décembre 2026). La lire avant chaque tâche.

## Global Constraints

- **Réseau** : rien ne part avant le clic sur « Chercher les itinéraires autour du centre de la carte ». Pas de recherche quand la carte bouge.
- **Avertissement**, texte exact, toujours visible, jamais refermable : « Tracé de contributeurs, approximatif, non vérifié par AlpiSafe. Il peut être ancien, faux, ou passer sur un terrain qui a changé (glacier, éboulement, sentier fermé). » Il figure sur la fiche, dans l'onglet Trace, sur la variante et sur la fiche imprimable.
- **Mots interdits** dans tout texte de la fonctionnalité : « sûr », « praticable », « recommandé », « ouvert ». Aucune couleur verte. Tri par distance seulement.
- **Cotations** : recopiées avec le nom de leur échelle, sinon « non coté ». Aucun préremplissage de `RatingSection` : un rappel « camptocamp indique : … » seulement.
- **Date de la source** : toujours affichée. Elle est signalée « ancienne » au-delà de `OLD_AFTER_YEARS` (5 ans, `src/domain/outing/rating.ts`). Pour OpenStreetMap, le libellé est « liste des chemins modifiée le … (les chemins eux-mêmes peuvent l'avoir été depuis) ».
- **Trous** : un trou > 20 m ouvre un nouveau segment. Les segments ne sont jamais reliés en ligne droite. Message : « Tracé discontinu : vérifie sur la carte ».
- **Zone** : un rectangle de 5 km de rayon autour du centre de la carte (10 km de côté). Une relation qui dépasse est découpée sur ce rectangle élargi de 2 km, avec la mention « seule la partie autour de la zone cherchée est chargée ».
- **Plafonds** : 50 itinéraires au plus par source et par recherche.
- **Relais camptocamp** : 30 demandes par minute et par serveur, réponses gardées 1 h. User-Agent `AlpiSafe (+<siteConfig.url>)`.
- **Ce qu'on ne recopie pas** : contenu NC-ND (sorties, récits) et textes camptocamp (description, remarques, matériel). On n'en garde que les liens.
- **Variables** : `NEXT_PUBLIC_C2C_URL` (défaut `https://api.camptocamp.org`, `off` coupe) et `NEXT_PUBLIC_OVERPASS_URL` (défaut `https://overpass-api.de/api/interpreter`, `off` coupe). Les deux coupées : la section n'existe pas.
- **Attributions** :
  - « Itinéraire © contributeurs de camptocamp.org, CC BY-SA », avec un lien vers la page d'historique (`license.attribution_url`) ;
  - « © contributeurs OpenStreetMap, ODbL », avec un lien vers `https://www.openstreetmap.org/relation/<id>`.
- **Tests** : tests d'abord, vus en échec. `npm run check` et `npx playwright test` passent, aussi avec `CI=1`. Les tests e2e n'appellent aucun service réel.
- Textes en français, ton « partenaires de cordée », dans `src/i18n/fr.ts` (clé `routes`).

## Review Focus

1. **Overpass saturé** (502 ou 429, vu deux fois sur trois le 8 décembre) : un message « Le serveur OpenStreetMap est saturé, réessaie dans un moment » et un bouton « Réessayer ». Les résultats camptocamp restent affichés. Test dans la tâche 7.
2. **Une source répond, l'autre échoue** : la liste montre ce qui est arrivé et dit quelle source manque. Ce n'est jamais un échec global. Test dans la tâche 7.
3. **Itinéraire camptocamp dont la géométrie est un point ou est absente** (`has_geom_detail: false`) : « sans tracé », lien seulement, aucun bouton de chargement. Tests dans les tâches 1 et 8.
4. **Relation OpenStreetMap dont aucun chemin ne tombe dans la zone élargie**, ou dont il ne reste qu'un point après découpe : fiche « sans tracé dans la zone », aucun chargement. Test dans la tâche 2.
5. **Rouvrir une sortie enregistrée, ou recharger son GPX exporté** : l'avertissement et l'attribution reviennent. Un GPX venu d'ailleurs avec un lien camptocamp n'en a pas. Tests dans les tâches 4 et 10.

---

### Task 1 : lire camptocamp (domaine)

**Files :**
- Create : `src/domain/routes/geo.ts`, `src/domain/routes/c2c.ts`, `tests/unit/routes-c2c.test.ts`
- Create : fixtures réelles dans `tests/fixtures/routes/` : `c2c-liste.json`, `c2c-itineraire.json`, `c2c-historique.json`, `c2c-escalade.json`

**Interfaces :**
- Produces (`geo.ts`) :
  - `type Bbox = [west, south, east, north]` (degrés) ;
  - `ROUTES_RADIUS_M = 5_000`, `CLIP_MARGIN_M = 2_000` ;
  - `areaAround(center: {lat; lng}, radiusM = ROUTES_RADIUS_M): { center; bbox: Bbox }` ;
  - `widen(bbox: Bbox, marginM: number): Bbox` ;
  - `toWgs84(x: number, y: number): {lat; lon}` et `toMercatorBbox(b: Bbox): [minX, minY, maxX, maxY]` (EPSG:3857) ;
  - `distanceToBboxM(center, bbox): number` (0 si le centre est dedans).
- Produces (`c2c.ts`) :
  - `C2C_ACTIVITIES: Record<ActivityId, string[]>` (table de la spec) ;
  - `type RouteGrade = { scale: string; value: string }` ;
  - `type RouteSummary = { source: "c2c" | "osm"; id: number; name: string; activities: string[]; grades: RouteGrade[]; heightDiffUp: number | null; elevationMax: number | null; hasGeometry: boolean; bbox: Bbox | null; at: {lat; lon} | null }` ;
  - `c2cListUrl(base: string, area: Bbox, activity: ActivityId | ""): string` (paramètres `bbox` en 3857, `act`, `limit=50`, `pl=fr`) ;
  - `c2cRouteUrl(base, id)`, `c2cHistoryUrl(base, id)` (`/document/<id>/history/fr`) ;
  - `parseC2cList(json: unknown, activity: ActivityId | ""): RouteSummary[] | null` ;
  - `type RouteDetails = RouteSummary & { modified: string | null; pageUrl: string; licence: { name: string; url: string; attributionUrl: string }; links: Array<{ label: string; url: string }>; segments: Array<Array<{lat; lon}>> }` ;
  - `parseC2cRoute(route: unknown, history: unknown): RouteDetails | null`.

Table des cotations (le libellé de l'échelle est affiché tel quel) :

| champ | échelle |
|---|---|
| `global_rating` | cotation globale |
| `rock_free_rating` | libre |
| `engagement_rating` | engagement |
| `hiking_rating` | T (CAS) |
| `labande_global_rating` | ski, Labande globale |
| `labande_ski_rating` | ski, Labande |
| `ski_rating` | ski, Toponeige |
| `ice_rating` | glace |
| `mixed_rating` | mixte |
| `via_ferrata_rating` | via ferrata |
| `snowshoe_rating` | raquette |

- [ ] **Step 1 : enregistrer les fixtures réelles.**
  - Une requête par fichier, dans `tests/fixtures/routes/`, avec `curl -A "AlpiSafe-dev"` :
    - `/routes?bbox=707000,5615000,712000,5620000&limit=50&pl=fr` ;
    - `/routes/845733?l=fr` ;
    - `/document/845733/history/fr` ;
    - `/routes?bbox=700000,5610000,720000,5630000&act=rock_climbing&limit=50&pl=fr`.
  - Contrôle : chaque fichier est du JSON valide (`node -e "JSON.parse(require('fs').readFileSync(f))"`).

- [ ] **Step 2 : tests en échec** (`tests/unit/routes-c2c.test.ts`).
  - `toWgs84(712751.40, 5626744.03)` donne lat ≈ 45.0329 et lon ≈ 6.4027 à 1e-4 près. L'aller-retour avec `toMercatorBbox` se fait sans perte à 1 m près.
  - `c2cListUrl("https://api.camptocamp.org", bbox, "alpinisme")` contient `act=mountain_climbing%2Csnow_ice_mixed%2Cice_climbing` et `limit=50`.
  - Avec `""`, `act` vaut la réunion des cinq listes. Ce ne sont jamais `mountain_biking` ni `paragliding`.
  - `parseC2cList(liste, "")`, pour l'itinéraire 845733 :
    - `name` vaut `"depuis le Col du Lautaret"` ;
    - `grades` contient `{ scale: "T (CAS)", value: "T3" }` ;
    - `heightDiffUp` vaut 1450 et `hasGeometry` vaut `true`.
  - Un itinéraire avec `has_geom_detail: false` donne `hasGeometry: false`.
  - `parseC2cList(escalade, "escalade")` ne garde que les `climbing_outdoor_type === "multi"`.
  - Une réponse sans `documents` donne `null`.
  - `parseC2cRoute(itineraire, historique)` :
    - `segments[0].length === 65` ;
    - `modified` vaut `"2017-01-30"` ou plus tard (date du dernier `written_at`, au format AAAA-MM-JJ) ;
    - `licence.attributionUrl` vaut `"https://www.camptocamp.org/routes/history/845733/fr"` ;
    - `pageUrl` vaut `"https://www.camptocamp.org/routes/845733"` ;
    - `links` contient « Sorties récentes » (`https://www.camptocamp.org/outings?r=845733`) et « Récits d'incident » (`https://www.camptocamp.org/xreports?r=845733`).
  - Aucune clé de `RouteDetails` ne contient `description`, `remarks` ni `gear`.

- [ ] **Step 3** : `npx vitest run tests/unit/routes-c2c.test.ts`. Attendu : FAIL (modules absents).
- [ ] **Step 4** : implémenter `geo.ts` et `c2c.ts`.
  - Les formats de lien `outings?r=` et `xreports?r=` (et, en tâche 2, celui de Waymarked Trails) sont supposés : les ouvrir une fois dans le navigateur intégré, et corriger le test s'ils ne donnent pas la liste filtrée.
  - La géométrie détaillée est la chaîne JSON `geometry.geom_detail`, de type `LineString` ou `MultiLineString`. Chaque ligne devient un segment.
  - L'activité AlpiSafe vide signifie toutes les activités de la table.
- [ ] **Step 5** : relancer les tests. Attendu : PASS.
- [ ] **Step 6** : commit `feat(itinéraires): lecture des itinéraires camptocamp`.

### Task 2 : lire OpenStreetMap, couture et découpe (domaine)

**Files :**
- Create : `src/domain/routes/osm.ts`, `tests/unit/routes-osm.test.ts`
- Create : fixtures `tests/fixtures/routes/overpass-liste.json` (réelle) et `overpass-relation.json` (réelle si Overpass répond, sinon construite à la main d'après la forme `out meta` + `out geom`, en le disant dans un commentaire du test)

**Interfaces :**
- Consumes : `Bbox`, `widen`, `CLIP_MARGIN_M`, `RouteSummary`, `RouteDetails` (tâche 1).
- Produces :
  - `GAP_M = 20` ;
  - `overpassListQuery(area: Bbox): string` : `[out:json][timeout:25];relation["type"="route"]["route"~"^(hiking|foot)$"](S,W,N,E);out tags bb 50;` ;
  - `overpassRouteQuery(id: number, area: Bbox): string` : la relation en `out meta`, puis ses chemins **dans `widen(area, CLIP_MARGIN_M)`** en `out geom` ;
  - `overpassUrl(base, query): string` (GET `?data=`) ;
  - `parseOverpassList(json): RouteSummary[] | null` : relations sans `name` ni `ref` écartées ; `name` = `ref` + `name` (« GR 54 · Tour de l'Oisans et Écrins ») ; `grades: []` ; `hasGeometry: true` ;
  - `stitch(order: number[], ways: Map<number, Array<{lat; lon}>>, gapM = GAP_M): Array<Array<{lat; lon}>>` ;
  - `clip(segments, box: Bbox): { segments; cut: boolean }` ;
  - `parseOverpassRoute(json, area: Bbox): (RouteDetails & { cut: boolean; gaps: boolean }) | null`, avec :
    - `modified` = `timestamp` de la relation ;
    - `pageUrl` = `https://www.openstreetmap.org/relation/<id>` ;
    - `links` : Waymarked Trails `https://hiking.waymarkedtrails.org/#route?id=<id>` ;
    - licence ODbL.

- [ ] **Step 1 : enregistrer les fixtures.** Requête de liste sur `(45.0,6.35,45.1,6.45)` ; requête de relation sur le GR 54 (id lu dans la liste). En cas de 502 : une nouvelle tentative au plus, puis la fixture construite à la main.
- [ ] **Step 2 : tests en échec.**
  - `parseOverpassList(liste)` garde 14 relations sur 36 et en contient une avec le nom `"GR 54 · Tour de l'Oisans et Écrins"`.
  - `stitch` :
    - les chemins `[A→B]`, `[B→C]` donnent un seul segment `A…C` ;
    - un chemin donné à l'envers (`[C←B]`) est retourné ;
    - deux chemins éloignés de 25 m donnent **deux** segments, éloignés de 15 m **un seul** ;
    - un chemin de l'ordre absent de la carte (hors zone) coupe le segment.
  - `clip` sur une ligne qui sort du rectangle puis y revient donne deux segments et `cut: true`. Il ne crée aucun point hors des points d'origine.
  - `parseOverpassRoute` sans aucun chemin dans la zone donne `segments: []` et `hasGeometry: false`.
- [ ] **Step 3** : vitest. Attendu : FAIL.
- [ ] **Step 4** : implémenter.
  - Pour la couture, chaque chemin est collé au bout du précédent quand l'une de ses extrémités en est à `gapM` ou moins (retourné si besoin), sinon un nouveau segment commence.
  - Pour la découpe, ne garder que les suites de points dans la boîte. Un segment de moins de 2 points disparaît.
- [ ] **Step 5** : vitest. Attendu : PASS.
- [ ] **Step 6** : commit `feat(itinéraires): sentiers balisés OpenStreetMap, couture et découpe`.

### Task 3 : liste commune et GPX avec provenance (domaine)

**Files :**
- Create : `src/domain/routes/routes.ts`, `tests/unit/routes.test.ts`
- Modify : `src/domain/gpx/types.ts` (type `RouteOrigin`, champ `origin?` sur `ParsedGpx`)

**Interfaces :**
- Consumes : tâches 1 et 2 ; `OLD_AFTER_YEARS` et `sourceAge` (`src/domain/outing/rating.ts`).
- Produces :
  - `type RouteOrigin = { source: "c2c" | "osm"; id: number; name: string; pageUrl: string; licence: { name; url; attributionUrl }; modified: string | null; copied: string; grades: RouteGrade[]; cut: boolean; gaps: boolean }` (dans `gpx/types.ts`) ;
  - `ROUTES_WARNING` (texte exact de la spec) ;
  - `routesNear(lists: RouteSummary[][], center): Array<RouteSummary & { distanceM: number }>`, trié par distance (`at`, ou `distanceToBboxM` pour OSM), 50 au plus par source ;
  - `isOld(modified: string | null, thisYear: number): boolean` ;
  - `routeToGpx(details: RouteDetails & { cut?: boolean; gaps?: boolean }, copied: string, elevations?: Array<Array<number | null>>): string`.
- GPX produit :
  - `creator="AlpiSafe"` et `xmlns:alpisafe="https://alpisafe.fr/gpx/1"` ;
  - `<metadata>` avec `<name>`, `<desc>` (= `ROUTES_WARNING`), `<link href=pageUrl>`, `<copyright author="contributeurs de camptocamp.org | contributeurs OpenStreetMap"><license>url</license></copyright>`, `<time>` (copie) ;
  - `<extensions><alpisafe:origin …/></extensions>` qui porte **tout** `RouteOrigin` : attributs, et un `<alpisafe:grade scale value/>` par cotation ;
  - **un `<trkseg>` par segment**, jamais de `<rte>`.

- [ ] **Step 1 : tests en échec.**
  - Le tri par distance ignore la qualité : une fiche `quality: "great"` loin passe après une fiche `"draft"` proche.
  - 60 itinéraires d'une source donnent 50.
  - `isOld("2017-01-30", 2026)` vaut `true`, `isOld("2024-05-01", 2026)` vaut `false`, `isOld(null, 2026)` vaut `false`.
  - `parseGpx(routeToGpx(details845733, "2026-12-08"))` donne :
    - un segment `source: "track"` de 65 points ;
    - un `origin` égal à l'entrée (source, id, licence, modified, grades) ;
    - un `name` égal au nom de l'itinéraire.
  - Deux segments donnent deux `trkseg`, jamais reliés : aucun point ajouté entre le dernier du premier et le premier du second.
  - Le texte du GPX ne contient ni « sûr » ni « recommandé ».
- [ ] **Step 2** : vitest. Attendu : FAIL.
- [ ] **Step 3** : implémenter `routes.ts`. Échapper le texte avec `escapeMarkup` (`src/domain/outing/markup.ts`).
- [ ] **Step 4** : vitest. Attendu : FAIL seulement sur la relecture de `origin` (faite en tâche 4).
- [ ] **Step 5** : pas de commit ici, il est fait avec la tâche 4.

### Task 4 : `parseGpx` relit la provenance, l'export la garde

**Files :**
- Modify : `src/domain/gpx/parse.ts`, `src/domain/outing/export-gpx.ts`
- Test : `tests/unit/gpx-parse.test.ts`, `tests/unit/outing-export.test.ts`, `tests/unit/routes.test.ts`

**Interfaces :**
- Produces : `ParsedGpx.origin?: RouteOrigin`. Il n'est renseigné **que si** trois conditions sont réunies :
  - `creator="AlpiSafe"` ;
  - l'extension `alpisafe:origin` est présente et complète ;
  - le lien de `<metadata>` est sur `www.camptocamp.org` ou `www.openstreetmap.org`.

  `buildGpx` réécrit les mêmes métadonnées et la même extension quand `gpx.origin` existe.

- [ ] **Step 1 : tests en échec.**
  - Les tests de la tâche 3 sur `origin` restent attendus.
  - Un GPX `creator="camptocamp"` avec un `<link href="https://www.camptocamp.org/routes/1">` donne `origin === undefined`.
  - Un GPX `creator="AlpiSafe"` sans extension donne `undefined`.
  - Un GPX AlpiSafe dont le lien est `https://exemple.org` donne `undefined`.
  - `parseGpx(buildGpx({ name, gpx: avecOrigin, checkpoints: [] })).origin` égale `avecOrigin.origin`.
  - Le GPX d'une sortie sans origine est inchangé, octet pour octet, par rapport à aujourd'hui (fixture `montee-fictive.gpx`).
- [ ] **Step 2** : vitest. Attendu : FAIL.
- [ ] **Step 3** : implémenter.
  - Vérifier que le parseur garde les préfixes de noms (`alpisafe:origin`) et les attributs (`@_`/`@`), comme les `@lat` existants.
  - Une extension mal formée est ignorée sans erreur, et le fichier reste lisible.
- [ ] **Step 4** : `npx vitest run`. Attendu : tout PASS (510 tests existants et les nouveaux).
- [ ] **Step 5** : commit `feat(itinéraires): GPX avec provenance, relue à l'ouverture et gardée à l'export`.

### Task 5 : altitudes du relief sur une ligne existante

**Files :**
- Modify : `src/lib/terrain-sampler.ts`
- Test : `tests/unit/terrain-sampler.test.ts`

**Interfaces :**
- Produces : `elevateLines(lines: Array<Array<{lat; lon}>>, terrain: Providers["terrain"], read?: TileReader): Promise<{ status: "ok" | "incomplete"; elevations: Array<Array<number | null>> } | { status: "too-wide" } | { status: "failed" }>`. L'altitude est lue **à chaque point d'origine**, sans densifier ni ajouter de point. Même zoom et même plafond `MAX_TILES` que `elevateFromRelief`. Le chargement des tuiles est factorisé avec `elevateFromRelief` sans changer son comportement.
- [ ] **Step 1 : tests en échec** (avec le `TileReader` simulé déjà utilisé par ce fichier de test).
  - Deux lignes de 3 et 2 points donnent `elevations` de longueurs 3 et 2.
  - Une tuile illisible donne `incomplete`, avec `null` à ces points.
  - Des lignes couvrant plus de `MAX_TILES` tuiles donnent `too-wide` sans aucune lecture de tuile.
  - Les tests existants de `elevateFromRelief` passent toujours.
- [ ] **Step 2** : FAIL. **Step 3** : implémenter. **Step 4** : PASS.
- [ ] **Step 5** : commit `feat(itinéraires): altitudes du relief sur les points d'un tracé`.

### Task 6 : relais camptocamp sur le serveur

**Files :**
- Create : `src/lib/routes-server.ts`, `src/app/api/itineraires/c2c/route.ts`, `tests/unit/routes-server.test.ts`
- Modify : `src/providers/index.ts` (`routes: { c2c: service; osm: service }`), `tests/unit/providers.test.ts`

**Interfaces :**
- Consumes : `c2cListUrl`, `c2cRouteUrl`, `c2cHistoryUrl`, `parseC2cList`, `parseC2cRoute`.
- Produces :
  - `createC2cSource({ url, fetcher?, now?, userAgent })`, qui renvoie `{ list(area: Bbox, activity): Promise<{ status: "ok"; routes: RouteSummary[] } | { status: "busy" } | { status: "failed" }>; route(id: number): Promise<{ status: "ok"; route: RouteDetails } | { status: "busy" } | { status: "failed" }> }` ;
  - `GET /api/itineraires/c2c?bbox=W,S,E,N&activity=<ActivityId|"">` ou `?id=<n>`. Statuts : 200 ok, 429 busy, 502 failed, 400 paramètres invalides, 404 si `providers.routes.c2c.enabled` est faux. En-tête `cache-control: no-store`.
- [ ] **Step 1 : tests en échec** (même forme que `tests/unit/avalanche-server.test.ts` et les tests du relais webcams).
  - Une même zone demandée deux fois en moins d'une heure donne un seul appel. Après une heure, un second appel part.
  - La 31ᵉ demande en une minute donne `busy`, sans appel.
  - L'en-tête `User-Agent` commence par `AlpiSafe` et **aucun** en-tête `Origin` n'est envoyé.
  - `route(845733)` appelle l'itinéraire et l'historique, puis renvoie `RouteDetails` sans aucun texte des contributeurs.
  - Un échec n'est pas gardé.
  - Une bbox plus large que 0,5° ou non numérique donne 400.
  - `createProviders({ NEXT_PUBLIC_C2C_URL: "off" }).routes.c2c.enabled === false`, et de même pour Overpass.
- [ ] **Step 2** : FAIL. **Step 3** : implémenter (lire d'abord `node_modules/next/dist/docs/` sur les route handlers). **Step 4** : PASS.
- [ ] **Step 5** : commit `feat(itinéraires): relais camptocamp sur le serveur`.

### Task 7 : client navigateur

**Files :**
- Create : `src/lib/routes.ts`, `tests/unit/routes-client.test.ts`

**Interfaces :**
- Consumes : `providers.routes`, `areaAround`, `overpassUrl`, `overpassListQuery`, `overpassRouteQuery`, `parseOverpassList`, `parseOverpassRoute`, `routesNear`.
- Produces :
  - `type RoutesList = { routes: Array<RouteSummary & { distanceM: number }>; missing: Array<"c2c" | "osm">; busy: Array<"c2c" | "osm">; askedAt: number }` ;
  - `createRoutes({ provider?, fetcher?, now?, timeoutMs? })`, qui renvoie `{ list(center, activity): Promise<RoutesList>; details(summary, area): Promise<{ status: "ok"; route: RouteDetails & { cut?: boolean; gaps?: boolean } } | { status: "failed" | "busy" }> }`.
  - Overpass n'est interrogé que si `activity` vaut `"randonnee"` ou `""`.
  - Mise en mémoire le temps de la page, échecs non gardés (comme `createRefuges`). `credentials: "omit"`.
- [ ] **Step 1 : tests en échec.**
  - `list(center, "alpinisme")` n'appelle pas Overpass.
  - `list(center, "")` appelle les deux.
  - Overpass en 502 ou 429 renvoie les itinéraires camptocamp avec `busy: ["osm"]`.
  - camptocamp injoignable renvoie OSM avec `missing: ["c2c"]`.
  - Les deux en échec renvoient `routes: []` et `missing: ["c2c", "osm"]`.
  - Avec un fournisseur coupé, cette source n'est pas appelée et n'est pas « manquante ».
  - Un second `list` identique ne refait aucun appel.
- [ ] **Step 2** : FAIL. **Step 3** : implémenter. **Step 4** : PASS.
- [ ] **Step 5** : commit `feat(itinéraires): client des deux sources`.

### Task 8 : section « Itinéraires en ligne » et fiche

**Files :**
- Create : `src/components/map/useRoutes.ts`, `src/components/map/RoutesSection.tsx`
- Modify : `src/components/map/PlacesPanel.tsx` (prop `routes?: ReactNode` sous `refuges`), `src/i18n/fr.ts` (clé `routes`), `src/app/globals.css`
- Test : `tests/e2e/itineraires.spec.ts`, `tests/e2e/support.ts` (simulation de `/api/itineraires/c2c` et de `overpass-api.de` d'après les fixtures, avec les cas `down` : `c2c`, `osm`, `osm-busy`)

**Interfaces :**
- Consumes : `createRoutes`, `isOld`, `ROUTES_WARNING`.
- Produces :
  - `useRoutes()`, qui renvoie `{ search, open, find(center, activity), show(summary), close }`. Les états ont la même forme que `useRefuges` (seule la dernière demande s'affiche).
  - Les props de `RoutesSection` sont : `{ routes: Routes; center; activity: ActivityId | ""; onPreview(segments); onLoad(details); onVariant?(details); hasTrack: boolean }`.
- Interface, avec les classes et la forme des listes de lot 4 (`.places`, `.hut`) :
  - un sélecteur d'activité, avec « Toutes » et les cinq `ACTIVITIES`, réglé sur l'activité de la sortie ;
  - le bouton de recherche et la phrase « un rectangle autour du centre part chez camptocamp et OpenStreetMap » ;
  - la liste ;
  - la fiche, avec : l'avertissement ; les faits ; la date (« ancienne » si `isOld`) ; les cotations ou « non coté » ; les liens ; l'attribution ; les boutons « Voir sur la carte », « Préparer cette sortie » (ou « Remplacer ma trace » avec la phrase « la préparation en cours repart de zéro ; « En variante » la garde ») et « En variante ».
  - « sans tracé » : aucun bouton de chargement ni d'aperçu.
- [ ] **Step 1 : tests e2e en échec.**
  - Avant le clic, aucune requête vers `/api/itineraires` ni vers Overpass (`network.requests`).
  - Après le clic, la liste montre « depuis le Col du Lautaret », la pastille « camptocamp » et « T3 · T (CAS) ».
  - Une ligne OSM montre « GR 54 · Tour de l'Oisans et Écrins » et « non coté ».
  - La fiche contient le texte exact de `ROUTES_WARNING`, une date et l'attribution avec son lien.
  - Une fiche « sans tracé » n'a pas de bouton « Préparer cette sortie ».
  - Les cas `osm-busy`, `c2c` coupé et les deux coupés montrent leur message, et la liste partielle reste visible.
  - Le texte de la section ne contient ni « sûr », ni « recommandé », ni « praticable ».
  - axe : aucune violation (après `settled`).
- [ ] **Step 2** : `npx playwright test tests/e2e/itineraires.spec.ts`. Attendu : FAIL.
- [ ] **Step 3** : implémenter.
- [ ] **Step 4** : PASS. Vérifier aussi la vue téléphone (projet « mobile » : ajouter un test dans `mobile.spec.ts` si la fiche déborde).
- [ ] **Step 5** : commit `feat(itinéraires): section Explorer, liste et fiche`.

### Task 9 : aperçu sur la carte, chargement, variante

**Files :**
- Modify :
  - `src/map/style.ts` : `StyleInput.preview: TrackSegment[]`, source `route-preview`, couches `route-preview-casing` et `route-preview-line` en `palette.inkMuted` (ou la couleur neutre existante la plus proche), pointillés `[2, 2]`, sous `gpx-variant` ;
  - `src/components/map/MapCanvas.tsx` ;
  - `src/components/map/MapExplorer.tsx`.
- Test : `tests/unit/map-style.test.ts`, `tests/e2e/itineraires.spec.ts`

**Interfaces :**
- Consumes : `routeToGpx`, `elevateLines`, `loadGpx` (existant), `trackBounds`.
- Produces, dans `MapExplorer` :
  - `previewRoute(segments)` cadre la carte et pose l'aperçu ; la fermeture de la fiche l'efface ;
  - `loadRoute(details)` : `elevateLines`, puis `routeToGpx` avec les altitudes si `ok` ou `incomplete`, sans altitude sinon, puis `loadGpx(text, "<source>-<id>.gpx", false)` ;
  - `addRouteVariant(details)` : même GPX, puis le chemin de `onVariant`, factorisé en `setVariantFromText(text, fileName)`.
- [ ] **Step 1 : tests en échec.**
  - `buildStyle` avec `preview` d'un segment contient la source `route-preview` et ses deux couches. Un `preview` vide donne une collection vide.
  - e2e : « Voir sur la carte » ne change pas l'onglet ni la trace ouverte.
  - e2e : « Préparer cette sortie » ouvre l'onglet Trace avec le nom de l'itinéraire, la pastille « du relief » sur les altitudes, et l'avertissement.
  - e2e : avec le relief coupé (`down: terrain`), la trace se charge et l'avertissement « sans altitude » existant s'affiche.
  - e2e : avec une trace ouverte, « En variante » garde le titre et la checklist de la sortie, et la variante apparaît. « Remplacer ma trace » repart d'une préparation vide.
- [ ] **Step 2** : FAIL. **Step 3** : implémenter. **Step 4** : PASS.
- [ ] **Step 5** : commit `feat(itinéraires): aperçu, chargement et variante`.

### Task 10 : l'avertissement suit la trace partout

**Files :**
- Modify :
  - `src/components/map/GpxPanel.tsx` : bandeau d'avertissement, attribution, date, « Tracé discontinu : vérifie sur la carte » si `gaps`, mention de découpe si `cut` ;
  - `src/components/outing/VariantSection.tsx` : même bandeau si la variante a une origine ;
  - `src/components/outing/RatingSection.tsx` : rappel « camptocamp indique : … » au-dessus des champs, sans rien remplir ;
  - `src/domain/outing/sheet.ts` : section « Provenance du tracé » avec l'avertissement, la source, la date, la licence et le lien.
- Test : `tests/unit/outing-export.test.ts` (fiche), `tests/e2e/itineraires.spec.ts`

- [ ] **Step 1 : tests en échec.**
  - `buildSheet` avec un `origin` contient `ROUTES_WARNING` et « CC BY-SA ». Sans origine, la fiche est inchangée.
  - e2e : l'avertissement est visible dans l'onglet Trace et n'a aucun bouton de fermeture.
  - e2e : à l'étape Objectif, « camptocamp indique : T3 » est visible et les champs de cotation sont **vides**.
  - e2e : une sortie enregistrée puis rouverte remontre l'avertissement et l'attribution.
  - e2e : importer `tests/fixtures/ligne-fictive.gpx` n'affiche aucun avertissement d'itinéraire.
- [ ] **Step 2** : FAIL. **Step 3** : implémenter. **Step 4** : PASS.
- [ ] **Step 5** : commit `feat(itinéraires): avertissement et source sur la trace, la variante et la fiche`.

### Task 11 : documentation et vérification complète

**Files :**
- Modify :
  - `docs/sources-et-licences.md` : passer camptocamp en « Branché » et ajouter une ligne Overpass, avec ce qui a été lu le 8 décembre et ce qui reste à faire avant l'ouverture publique ;
  - `docs/reste-a-faire.md` (point 9) ;
  - `src/app/[lang]/sources/page.tsx` (ajouter les deux sources) ;
  - `docs/reprise.md`.
- Create : `docs/brouillons/lettre-camptocamp.md` (ou le dossier des brouillons CAS et FFRandonnée existants) : présentation d'AlpiSafe, de l'usage (faits courts et géométrie, liens vers sorties et récits, attribution), et la question des limites de l'API.

- [ ] **Step 1** : test e2e de la page Sources : les deux sources y sont nommées. Il doit échouer d'abord, puis passer.
- [ ] **Step 2** : `rm -rf .next/cache && npm run check`. Attendu : lint, types, Vitest et build passent.
- [ ] **Step 3** : `npx playwright test`, puis `CI=1 npx playwright test`. Attendu : tous passent, sans nouvelle tentative.
- [ ] **Step 4** : vérification dans le navigateur intégré, sur le build (`alpisafe-prod`, port 3201, relancé après le build). Parcours complet sur ordinateur et téléphone, en clair et en sombre, **avec les vrais services** et une seule recherche à Lautaret. Aucune erreur de console.
- [ ] **Step 5** : commit `docs(itinéraires): sources, reprise et lettre à camptocamp`. Ne pas pousser sans accord.
