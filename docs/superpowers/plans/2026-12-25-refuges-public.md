# Refuges & Abris, phase 2 : onglet, carte, fiches et corridor

**But :** rendre le catalogue de la phase 1 visible : un onglet, une carte groupée, une recherche et des filtres, une fiche, et les refuges autour du tracé dans Préparer.

**Architecture :** le navigateur lit les fichiers statiques de `public/data/refuges/`. Un nouveau fichier léger, `points.json`, sert la carte et la recherche ; les fichiers de cases servent la fiche et le corridor. Aucun service tiers n'est appelé, aucune base, aucune dépendance ajoutée.

**Conception :** `docs/superpowers/specs/2026-12-25-refuges-abris-audit.md` (sections 3 à 6).

## Contraintes

- Une donnée manquante s'affiche « inconnu », jamais « non ». Aucun état n'est déduit d'un autre. Les six états passent toujours par `readState`.
- Une valeur ancienne ne se lit jamais comme actuelle : « inconnu », puis « dernière information : … le … ».
- Jamais le mot « sûr », ni verdict. Phrase obligatoire sur la page et dans Préparer : un abri n'est pas une solution de secours garantie.
- Source et date visibles sur chaque fiche ; mention « © les contributeurs d'OpenStreetMap », ODbL.
- Rien ne part vers un tiers sans geste. La position de la personne n'est demandée qu'au bouton, reste sur l'appareil, et n'est pas gardée.
- Interface : nuances de gris, nappes arrondies, pas de filets ni de cadres carrés ; pictogramme toujours avec son texte. Couleur réservée aux informations. Composants existants (`Segmented`, `Icon`, `Fold`, `More`, boutons, `prep-list`).
- Cibles tactiles de 44 px, clavier complet, utilisable à 320 px. La carte n'est jamais le seul accès : la liste dit la même chose.
- Textes en français, tutoiement, dans `src/shared/i18n/fr-refuges-catalogue.ts`, jamais dans les composants. Noms officiels jamais traduits.
- `MapExplorer.tsx` n'est pas touché. La recherche refuges.info existante reste partout où elle est. Le format des sorties enregistrées ne change pas.

## Choix faits ici

| Sujet | Choix | Pourquoi |
|---|---|---|
| Fiche | Dans la page, adresse `/fr/refuges?fiche=<id>` | Partageable, sans 7 844 pages à construire. Des pages indexables viendront à l'ouverture du site |
| Filtres ouverture, gardiennage, espace hiver, fiabilité | Codés et testés, montrés seulement si au moins une structure a une valeur connue | Aujourd'hui tout est inconnu : ces filtres videraient la carte. Une phrase le dit |
| Massif | Filtre « Massif (France) » | Aucune source retenue ailleurs |
| Langues | Textes par clé, français seul ouvert | Une langue ouvre quand sa traduction est relue |
| Corridor | 1 km par défaut ; 500 m, 1, 3 ou 5 km | Distance à vol d'oiseau, dite comme telle |
| « Sur le parcours » | 150 m au plus du tracé ; au-delà, « détour » | Précision d'une trace GPS et d'un point OpenStreetMap |

## À surveiller

1. `points.json` ou une case ne se charge pas : message et bouton « Réessayer », jamais une liste vide qui ferait croire qu'il n'y a rien.
2. `?fiche=` inconnu ou mal formé : « Cette fiche n'existe pas ou plus », la carte reste utilisable.
3. Tracé hors des cases du catalogue : « Le catalogue ne couvre pas cette zone », pas « aucun refuge ».
4. Changement rapide de filtre, de fiche ou de rayon : seule la dernière réponse s'affiche.
5. Thème changé ou page reprise par Next : les points restent sur la carte.

## Lot A. Données et logique (agent `itineraires-refuges`)

Fichiers : `scripts/refuges-catalogue.mjs`, `scripts/lib/catalogue-files.ts`, `logique/catalogue/{points,filters,corridor,sheet}.ts`, `donnees/catalogue.ts`, `claims.ts` et `osm.ts` pour les services, tests.

```ts
// points.ts
export type Point = Pick<Structure, "id" | "name" | "category" | "lat" | "lng" | "altitude" | "countries" | "massif"> & {
  /** Autres noms, pour la recherche seulement. */ aliases: string[];
  winterRoom: boolean;            // espaceHiverExistant = oui, chez la source
  claims: Claim[];                // seulement les six états, et seulement les valeurs datées ou déclarées
};
export function packPoints(structures: Structure[]): unknown;      // colonnes compactes
export function readPoints(json: unknown): Point[] | null;         // null : illisible

// filters.ts
export type Filters = { query: string; categories: Category[]; country: string | null; massif: string | null;
  altitudeMin: number | null; altitudeMax: number | null; winterRoom: boolean;
  states: Partial<Record<"ouverture" | "gardiennage" | "espaceHiver", string>>; reliability: Reliability | null };
export const NO_FILTER: Filters;
export function applyFilters(points: Point[], filters: Filters, today: string): Point[];
export function availableFilters(points: Point[], today: string): { countries: string[]; massifs: string[]; states: StateField[]; reliabilities: Reliability[] };

// corridor.ts
export const CORRIDOR_RADII_M = [500, 1000, 3000, 5000] as const;
export const ON_ROUTE_M = 150;
export type Nearby = Structure & { distanceM: number; onRoute: boolean };
export function corridorArea(lines: { lat: number; lon: number }[][], radiusM: number): HutArea | null;
export function nearby(structures: Structure[], area: HutArea): Nearby[];   // réutilise hutsNear ; onRoute faux pour un cercle

// donnees/catalogue.ts : résultats gardés en mémoire, un échec ne l'est pas
export function createCatalogue(fetcher?: typeof fetch): {
  points(): Promise<{ status: "ok"; points: Point[]; dataDate: string | null } | { status: "failed" }>;
  structure(id: string, near: { lat: number; lng: number }): Promise<{ status: "ok"; structure: Structure } | { status: "missing" } | { status: "failed" }>;
  area(area: HutArea): Promise<{ status: "ok"; structures: Structure[]; dataDate: string | null } | { status: "outside" } | { status: "failed" }>;
};
```

- `corridorArea` : `areaAlongTrack` garde sa marge de 3 km pour l'existant ; ajouter un paramètre de marge facultatif plutôt qu'une copie.
- `area` : `outside` seulement si aucune case du rectangle n'est dans la zone importée ; une case à zéro structure est dans la zone. Un rectangle à moitié dehors : `ok`, avec `partial: true`.
- Une altitude inconnue n'entre pas dans un filtre d'altitude ; le nombre d'écartées pour cette raison est rendu.
- Recherche : sans accents ni casse, sur nom et autres noms, avec `distinctive` si utile.
- Services tirés du cache, en champs séparés, « oui » ou « non » écrits seulement : douche, toilettes, poêle ou cheminée, matelas, repas, électricité, accès fauteuil. Vérifier les balises réelles avant d'écrire la lecture. Durée : 730 jours.
- Reconstruire le catalogue depuis `build/refuges-cache/`, sans réseau. Les 7 844 identifiants ne changent pas.
- `sheet.ts` : du `Structure` aux lignes de la fiche, dans l'ordre du cahier des charges (nom et type, lieu et altitude, ouverture, gardiennage, présence, espace hiver, accès, réservation, services, dernière confirmation, sources). Testé avec les scénarios 1, 2, 3, 4 et 8.

## Lot B. Onglet, carte, liste et fiche (même agent)

Fichiers : `src/app/[lang]/refuges/page.tsx`, `src/features/refuges/composants/catalogue/*`, `src/features/refuges/catalogue.css`, `nav.ts`, `SiteHeader.tsx`, `providers` (interrupteur `catalogue`), `site.ts` (sitemap), `style.ts` et `MapCanvas.tsx` (source groupée, facultative), tests et parcours.

- Onglet « Refuges & Abris », court « Refuges », entre Météo et Marketplace. Mesurer à 320 et 375 px.
- `MapCanvas` : propriété facultative `structures` et `onStructure`. Source GeoJSON groupée, cercles et comptes dans les gris du thème, forme différente par catégorie. Un groupe touché zoome. Sans la propriété, rien ne change pour les autres cartes.
- Page : carte à droite, recherche, filtres et liste à gauche ; sur téléphone, carte puis liste. Sans recherche, la liste suit la partie visible de la carte ; avec une recherche, elle porte sur tout le catalogue. Ordre (27/12/2026) : au plus près de la position si elle est connue ; sinon, quand la liste suit la carte, au plus près de son centre, sans distance affichée ; sinon par nom. La ligne d’état le dit quand l’ordre part du centre et porte sur au moins deux lieux. 30 lignes, puis « Afficher la suite ».
- Bouton « Autour de moi » : géolocalisation au geste, refus expliqué.
- Fiche : focus sur le titre, retour à la ligne d'origine à la fermeture, bouton précédent du navigateur respecté. Liens vers OpenStreetMap, refuges.info et le site du refuge.
- Budget : ajouter `/fr/refuges` à `performance.spec.ts` d'après la mesure ; les autres budgets ne bougent pas. `points.json` se charge après l'affichage.

## Lot C. Corridor dans Préparer (agent `sortie`)

Fichiers : `src/features/refuges/composants/catalogue/CorridorHuts.tsx`, `OrganisationStep.tsx`, style du parcours, tests et parcours `preparer`.

- Bloc « Refuges et abris autour du tracé » dans Organisation, affiché sans avoir à répondre à la question de la nuit. Avec une trace : corridor, choix du rayon, « sur le parcours » ou « détour d'environ X km à vol d'oiseau ». Sans trace, pour un lieu précis : cercle autour du lieu, dit comme tel. Pour un massif sans trace : invitation à joindre un tracé, pas de liste.
- Chaque ligne : nom, type, altitude, distance, ouverture et gardiennage avec leur fiabilité, lien « Voir la fiche » (nouvel onglet), et, si une nuit est prévue, « Choisir ».
- La recherche refuges.info reste ; elle suit le tracé quand il existe.
- Les autres étapes ne changent pas.

## Fini quand

Scénarios 1, 2, 3, 4, 7, 8 et 10 du cahier des charges couverts par des tests ; types, lint, tests, build et parcours passent ; page vue à 320, 375 et 1 280 px, en clair et en sombre ; relecture indépendante faite.
