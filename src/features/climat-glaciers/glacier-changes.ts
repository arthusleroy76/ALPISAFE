/**
 * Croisement des contours de glaciers (GLAMOS en Suisse, inventaires homogénéisés du Haut-Adige) avec une trace.
 * Logique pure : distance trace→contour, surface, appariement par identifiant du jeu, rendu des lignes.
 * Aucune tendance ni cause n'est calculée ici, seulement un écart chiffré entre deux dates.
 */
import type { ParsedGpx } from "@/shared/gpx/types";
import type { Bounds } from "@/shared/trace/stats";

export type GlacierGeometry = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

export type InventoryId = "suisse" | "haut-adige";
type Bbox = { minLon: number; maxLon: number; minLat: number; maxLat: number };
/** Un jeu de contours à deux dates, avec le rectangle (degrés WGS84) hors duquel ses fichiers ne sont pas lus. */
export type Inventory = { id: InventoryId; oldYear: number; newYear: number; bbox: Bbox };

/** Contour le plus ancien. GLAMOS 1973 ne publie que l'identifiant ; le Haut-Adige donne aussi nom et surface. */
export type OldGlacier = { id: string; geometry: GlacierGeometry; name?: string; areaKm2?: number };
/** Contour le plus récent : identifiant, nom (vide s'il n'est pas publié) et surface publiée. */
export type NewGlacier = { id: string; name: string; areaKm2: number; geometry: GlacierGeometry };
/** Série GLAMOS du recul du front d'un glacier (mesures annuelles de longueur), indexée par identifiant SGI. */
export type GlacierFront = {
  firstYear: number;
  lastDate: string;
  totalM: number;
  lastM: number;
  lastStart: string;
  lastEnd: string;
  gaps: boolean;
};
export type GlacierData = { inventory: Inventory; old: OldGlacier[]; new: NewGlacier[]; fronts: Record<string, GlacierFront> };

/** Rectangle couvert par les deux fichiers GLAMOS de Suisse, en degrés WGS84. */
export const SWISS_GLACIER_BBOX = { minLon: 6.78, maxLon: 10.48, minLat: 45.83, maxLat: 47.28 };
export const SWISS_INVENTORY: Inventory = { id: "suisse", oldYear: 1973, newYear: 2023, bbox: SWISS_GLACIER_BBOX };
/** Rectangle : étendue des contours versionnés 1997 et 2017, élargie d'au moins 0,03°. Les relevés « 2017 » datent de 2016 et 2017. */
export const SOUTH_TYROL_INVENTORY: Inventory = { id: "haut-adige", oldYear: 1997, newYear: 2017, bbox: { minLon: 10.38, maxLon: 12.28, minLat: 46.41, maxLat: 47.11 } };
const INVENTORIES = [SWISS_INVENTORY, SOUTH_TYROL_INVENTORY];
/** Rayon de recherche autour de la trace : choix provisoire d'ingénierie, non validé par un guide. */
export const NEAR_GLACIER_M = 2000;

type GeojsonFeature = { properties?: Record<string, unknown>; geometry?: { type?: string; coordinates?: unknown } };
type GeojsonCollection = { features?: GeojsonFeature[] };

const isGeometry = (value: unknown): value is GlacierGeometry => {
  const geometry = value as { type?: string; coordinates?: unknown } | null;
  return !!geometry && (geometry.type === "Polygon" || geometry.type === "MultiPolygon") && Array.isArray(geometry.coordinates);
};

/** Plusieurs morceaux du même identifiant (un glacier scindé en plusieurs entités dans le fichier) deviennent un seul contour. */
function mergeGeometries(geometries: GlacierGeometry[]): GlacierGeometry {
  if (geometries.length === 1) return geometries[0];
  return { type: "MultiPolygon", coordinates: geometries.flatMap(polygonsOf) };
}

/** Une entrée mal formée (champ manquant ou mal typé) est ignorée plutôt que de faire tomber la fiche. */
function isGlacierFront(value: unknown): value is GlacierFront {
  const front = value as Partial<GlacierFront> | null;
  return (
    !!front &&
    typeof front.firstYear === "number" &&
    typeof front.lastDate === "string" &&
    typeof front.totalM === "number" &&
    typeof front.lastM === "number" &&
    typeof front.lastStart === "string" &&
    typeof front.lastEnd === "string" &&
    typeof front.gaps === "boolean"
  );
}

/** Une entrée sans identifiant ou géométrie reconnue est ignorée plutôt que de faire tomber la fiche. */
export function parseGlacierData(oldGeojson: unknown, newGeojson: unknown, frontsJson: unknown): GlacierData {
  const oldFeatures = (oldGeojson as GeojsonCollection | null)?.features;
  const newFeatures = (newGeojson as GeojsonCollection | null)?.features;
  const oldGroups = new Map<string, GlacierGeometry[]>();
  for (const feature of Array.isArray(oldFeatures) ? oldFeatures : []) {
    const id = feature.properties?.SGI;
    if (typeof id === "string" && isGeometry(feature.geometry)) {
      const group = oldGroups.get(id);
      if (group) group.push(feature.geometry);
      else oldGroups.set(id, [feature.geometry]);
    }
  }
  const old: OldGlacier[] = [...oldGroups.entries()].map(([id, geometries]) => ({ id, geometry: mergeGeometries(geometries) }));
  const newGroups = new Map<string, { name: string; areaKm2: number; geometries: GlacierGeometry[] }>();
  for (const feature of Array.isArray(newFeatures) ? newFeatures : []) {
    const id = feature.properties?.["sgi-id"];
    const name = feature.properties?.name;
    const areaKm2 = feature.properties?.area_km2;
    if (typeof id === "string" && typeof name === "string" && typeof areaKm2 === "number" && isGeometry(feature.geometry)) {
      const existing = newGroups.get(id);
      if (existing) {
        existing.areaKm2 += areaKm2;
        existing.geometries.push(feature.geometry);
      } else {
        newGroups.set(id, { name, areaKm2, geometries: [feature.geometry] });
      }
    }
  }
  const current: NewGlacier[] = [...newGroups.entries()].map(([id, { name, areaKm2, geometries }]) => ({
    id,
    name,
    areaKm2,
    geometry: mergeGeometries(geometries),
  }));
  const frontsEntries = Object.entries((frontsJson as Record<string, unknown> | null) ?? {});
  const fronts: Record<string, GlacierFront> = {};
  for (const [id, value] of frontsEntries) if (isGlacierFront(value)) fronts[id] = value;
  return { inventory: SWISS_INVENTORY, old, new: current, fronts };
}

/** Une entité par morceau de glacier : les morceaux d'un même identifiant sont réunis, leurs surfaces publiées additionnées. */
function southTyrolGlaciers(geojson: unknown): NewGlacier[] {
  const features = (geojson as GeojsonCollection | null)?.features;
  const groups = new Map<string, { name: string; namedAreaKm2: number; areaKm2: number; geometries: GlacierGeometry[] }>();
  for (const { properties, geometry } of Array.isArray(features) ? features : []) {
    const id = properties?.id;
    const areaKm2 = properties?.area_km2;
    if (typeof id !== "string" || typeof areaKm2 !== "number" || !isGeometry(geometry)) continue;
    const group = groups.get(id) ?? { name: "", namedAreaKm2: -1, areaKm2: 0, geometries: [] };
    groups.set(id, group);
    group.areaKm2 += areaKm2;
    group.geometries.push(geometry);
    // Le nom retenu est celui du plus grand morceau nommé ; la province est bilingue, les deux noms sont gardés.
    const name = [properties?.name_de, properties?.name_it].filter((part) => typeof part === "string" && part).join(" / ");
    if (name && areaKm2 > group.namedAreaKm2) Object.assign(group, { name, namedAreaKm2: areaKm2 });
  }
  return [...groups].map(([id, { name, areaKm2, geometries }]) => ({ id, name, areaKm2, geometry: mergeGeometries(geometries) }));
}

export function parseSouthTyrolData(oldGeojson: unknown, newGeojson: unknown): GlacierData {
  return { inventory: SOUTH_TYROL_INVENTORY, old: southTyrolGlaciers(oldGeojson), new: southTyrolGlaciers(newGeojson), fronts: {} };
}

function trackBbox(gpx: ParsedGpx): Bbox | null {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const segment of gpx.segments) {
    for (const { lat, lon } of segment.points) {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
  }
  return Number.isFinite(minLon) ? { minLon, maxLon, minLat, maxLat } : null;
}

const bboxesOverlap = (a: Bbox, b: Bbox) => a.minLon <= b.maxLon && a.maxLon >= b.minLon && a.minLat <= b.maxLat && a.maxLat >= b.minLat;

/** Les inventaires dont le rectangle est touché par l'emprise de la trace : condition posée avant de lire leurs fichiers. */
export function inventoriesForTrack(gpx: ParsedGpx): Inventory[] {
  const bbox = trackBbox(gpx);
  return bbox ? INVENTORIES.filter((inventory) => bboxesOverlap(bbox, inventory.bbox)) : [];
}

function geometryBbox(geometry: GlacierGeometry): Bbox {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const rings of polygonsOf(geometry)) {
    for (const ring of rings) {
      for (const [lon, lat] of ring) {
        minLon = Math.min(minLon, lon);
        maxLon = Math.max(maxLon, lon);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
      }
    }
  }
  return { minLon, maxLon, minLat, maxLat };
}

/** Emprise de chaque glacier, 1973 et 2023 réunis : sur la carte, le cadrage montre aussi ce qui a disparu. */
export function glacierBounds(data: GlacierData): Record<string, Bounds> {
  const bounds: Record<string, Bounds> = {};
  for (const { id, geometry } of [...data.old, ...data.new]) {
    const { minLon, minLat, maxLon, maxLat } = geometryBbox(geometry);
    const [[west, south], [east, north]] = bounds[id] ?? [[minLon, minLat], [maxLon, maxLat]];
    bounds[id] = [[Math.min(west, minLon), Math.min(south, minLat)], [Math.max(east, maxLon), Math.max(north, maxLat)]];
  }
  return bounds;
}

/** Marge large (en degrés) couvrant le rayon de recherche, pour écarter vite les glaciers trop loin. */
const BBOX_MARGIN_DEG = 0.03;

function polygonsOf(geometry: GlacierGeometry): number[][][][] {
  return geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
}

/** Mètres par degré, approximation locale suffisante à l'échelle d'une trace (projection équirectangulaire). */
const M_PER_DEG_LAT = 110_574;
const mPerDegLon = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);

function project(point: { lat: number; lon: number }, refLat: number): { x: number; y: number } {
  return { x: point.lon * mPerDegLon(refLat), y: point.lat * M_PER_DEG_LAT };
}

function distancePointSegmentM(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

function pointInRing(point: { lat: number; lon: number }, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > point.lat !== yj > point.lat && point.lon < ((xj - xi) * (point.lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

/** `rings[0]` est le contour extérieur, les suivants des trous. */
export function pointInPolygon(point: { lat: number; lon: number }, rings: number[][][]): boolean {
  if (!rings.length || !pointInRing(point, rings[0])) return false;
  return !rings.slice(1).some((hole) => pointInRing(point, hole));
}

/** Vrai quand le point tombe dans l'un des polygones de la géométrie, trous exclus. */
function pointInGeometry(point: { lat: number; lon: number }, geometry: GlacierGeometry): boolean {
  return polygonsOf(geometry).some((rings) => pointInPolygon(point, rings));
}

/** Distance au contour en mètres ; 0 quand le point est dans le glacier. */
export function distanceToGeometryM(point: { lat: number; lon: number }, geometry: GlacierGeometry): number {
  const polygons = polygonsOf(geometry);
  if (polygons.some((rings) => pointInPolygon(point, rings))) return 0;
  const p = project(point, point.lat);
  let min = Infinity;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const a = project({ lon: ring[i][0], lat: ring[i][1] }, point.lat);
        const b = project({ lon: ring[i + 1][0], lat: ring[i + 1][1] }, point.lat);
        min = Math.min(min, distancePointSegmentM(p, a, b));
      }
    }
  }
  return min;
}

/** Distance du point de la trace le plus proche au contour, en mètres. */
export function trackDistanceToGeometryM(gpx: ParsedGpx, geometry: GlacierGeometry): number {
  const bbox = geometryBbox(geometry);
  const margin = BBOX_MARGIN_DEG;
  let min = Infinity;
  for (const segment of gpx.segments) {
    for (const point of segment.points) {
      if (point.lon < bbox.minLon - margin || point.lon > bbox.maxLon + margin || point.lat < bbox.minLat - margin || point.lat > bbox.maxLat + margin) continue;
      min = Math.min(min, distanceToGeometryM(point, geometry));
      if (min === 0) return 0;
    }
  }
  return min;
}

function meanLat(geometry: GlacierGeometry): number {
  let sum = 0;
  let count = 0;
  for (const rings of polygonsOf(geometry)) {
    for (const ring of rings) {
      for (const [, lat] of ring) {
        sum += lat;
        count += 1;
      }
    }
  }
  return count ? sum / count : 0;
}

function shoelaceAreaM2(ring: number[][], refLat: number): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = project({ lon: ring[i][0], lat: ring[i][1] }, refLat);
    const b = project({ lon: ring[i + 1][0], lat: ring[i + 1][1] }, refLat);
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) / 2;
}

/** Surface en km², depuis la géométrie : projection locale, formule du lacet, trous soustraits. */
export function polygonAreaKm2(geometry: GlacierGeometry): number {
  const refLat = meanLat(geometry);
  let areaM2 = 0;
  for (const rings of polygonsOf(geometry)) {
    rings.forEach((ring, i) => {
      const ringArea = shoelaceAreaM2(ring, refLat);
      areaM2 += i === 0 ? ringArea : -ringArea;
    });
  }
  return areaM2 / 1_000_000;
}

export const round1 = (value: number) => Math.round(value * 10) / 10;
export const formatArea = (km2: number) => round1(km2).toFixed(1).replace(".", ",");

const wholeMeters = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const UNIT_SPACE = " ";

/** Mètres entiers, signe + ou − toujours affiché (sauf à zéro), séparateur de milliers comme ailleurs dans la fiche. */
export function formatSignedMeters(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) return `0${UNIT_SPACE}m`;
  const sign = rounded < 0 ? "−" : "+";
  return `${sign}${wholeMeters.format(Math.abs(rounded))}${UNIT_SPACE}m`;
}

export const yearOf = (isoDate: string) => isoDate.slice(0, 4);

/** La phrase du recul du front, GLAMOS : ajoutée à la ligne existante quand une série de mesures existe pour ce glacier. */
function describeFrontSentence(front: GlacierFront): string {
  const lastYear = yearOf(front.lastDate);
  const startYear = yearOf(front.lastStart);
  const endYear = yearOf(front.lastEnd);
  const years = startYear === endYear ? startYear : `${startYear}-${endYear}`;
  const gapsNote = front.gaps ? " (années sans mesure : total incomplet)" : "";
  return ` ; front : ${formatSignedMeters(front.totalM)} mesurés de ${front.firstYear} à ${lastYear}, dont ${formatSignedMeters(front.lastM)} la dernière année mesurée (${years})${gapsNote}`;
}

/** Écart arrondi au point de pourcentage, signé avec un vrai signe moins. */
export function formatAreaChangePercent(oldKm2: number, newKm2: number): string {
  if (oldKm2 === 0) return "0 %";
  const change = Math.round(((newKm2 - oldKm2) / oldKm2) * 100);
  if (change === 0) return "0 %";
  return change < 0 ? `−${Math.abs(change)} %` : `+${change} %`;
}

export type MatchedGlacier = { id: string; old: OldGlacier | null; new: NewGlacier | null };

/** Appariement par identifiant du jeu tel quel : un glacier fusionné ou séparé apparaît sans équivalent, jamais comme un recul. */
export function matchGlaciers(data: GlacierData): MatchedGlacier[] {
  const oldById = new Map<string, OldGlacier>();
  for (const glacier of data.old) if (!oldById.has(glacier.id)) oldById.set(glacier.id, glacier);
  const newById = new Map<string, NewGlacier>();
  for (const glacier of data.new) if (!newById.has(glacier.id)) newById.set(glacier.id, glacier);
  const ids = new Set<string>([...oldById.keys(), ...newById.keys()]);
  return [...ids].map((id) => ({ id, old: oldById.get(id) ?? null, new: newById.get(id) ?? null }));
}

/** Part (0 à 1) des sommets de `subject` qui tombent dans `container`, trous exclus ; préfiltrée par boîte englobante. */
function vertexShareInside(subject: GlacierGeometry, container: GlacierGeometry): number {
  const containerBbox = geometryBbox(container);
  const subjectBbox = geometryBbox(subject);
  if (!bboxesOverlap(subjectBbox, containerBbox)) return 0;
  let total = 0;
  let inside = 0;
  for (const rings of polygonsOf(subject)) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [lon, lat] = ring[i];
        total += 1;
        if (lon < containerBbox.minLon || lon > containerBbox.maxLon || lat < containerBbox.minLat || lat > containerBbox.maxLat) continue;
        if (pointInGeometry({ lat, lon }, container)) inside += 1;
      }
    }
  }
  return total ? inside / total : 0;
}

/** Part minimale de sommets partagés avec le contour d'un autre identifiant, à l'autre date, pour parler d'un redécoupage plutôt que d'un voisin qui touche. */
export const RESHUFFLE_VERTEX_SHARE = 0.25;

/** Vrai quand le contour de `match`, à une date, chevauche notablement le contour d'un AUTRE identifiant à l'autre date : fusion ou scission, pas un simple recul. */
function isReshuffled(match: MatchedGlacier, allMatches: MatchedGlacier[]): boolean {
  for (const other of allMatches) {
    if (other.id === match.id) continue;
    if (match.new && other.old && vertexShareInside(match.new.geometry, other.old.geometry) >= RESHUFFLE_VERTEX_SHARE) return true;
    if (match.old && other.new && vertexShareInside(other.new.geometry, match.old.geometry) >= RESHUFFLE_VERTEX_SHARE) return true;
  }
  return false;
}

/** Surface comparable (les deux dates présentes, sans redécoupage), redécoupée (fusion ou scission détectée) ou sans contour d'un côté au moins. */
export type GlacierSurface = { kind: "comparable"; oldKm2: number; newKm2: number } | { kind: "reshuffled" } | { kind: "missing" };

/** Une ligne de la page « Glaciers suisses » par glacier qui a une série de fronts GLAMOS. */
export type GlacierRow = {
  id: string;
  name: string;
  totalM: number;
  firstYear: number;
  lastYear: string;
  lastM: number;
  lastStart: string;
  lastEnd: string;
  gaps: boolean;
  surface: GlacierSurface;
};

/** Une ligne par glacier à série de fronts, triée par recul total (le plus fort en premier) : table de la page « Glaciers suisses ». */
export function glacierTable(data: GlacierData): GlacierRow[] {
  const allMatches = matchGlaciers(data);
  const matchById = new Map(allMatches.map((match) => [match.id, match]));
  const rows: GlacierRow[] = [];
  for (const [id, front] of Object.entries(data.fronts)) {
    // Un identifiant de front sans aucun contour (1973 ni 2023) reste une ligne, sans surface.
    const match = matchById.get(id) ?? { id, old: null, new: null };
    const surface: GlacierSurface = isReshuffled(match, allMatches)
      ? { kind: "reshuffled" }
      : match.old && match.new
        ? { kind: "comparable", oldKm2: polygonAreaKm2(match.old.geometry), newKm2: match.new.areaKm2 }
        : { kind: "missing" };
    rows.push({
      id,
      name: match.new?.name ?? match.old?.id ?? id,
      totalM: front.totalM,
      firstYear: front.firstYear,
      lastYear: yearOf(front.lastDate),
      lastM: front.lastM,
      lastStart: front.lastStart,
      lastEnd: front.lastEnd,
      gaps: front.gaps,
      surface,
    });
  }
  return rows.sort((a, b) => a.totalM - b.totalM);
}

/** Une ligne de « Ce qui a changé » pour un glacier apparié, ou `null` pour une entrée sans aucun contour. Le recul du front, GLAMOS, s'ajoute à la fin quand une série existe pour cet identifiant. */
export function describeGlacierLine(match: MatchedGlacier, reshuffled = false, fronts: Record<string, GlacierFront> = {}, inventory = SWISS_INVENTORY): string | null {
  if (!match.old && !match.new) return null;
  const { oldYear, newYear } = inventory;
  const name = match.new?.name || match.old?.name || (inventory.id === "suisse" ? match.id : `Glacier sans nom (n° ${match.id} de l’inventaire)`);
  const front = fronts[match.id];
  const frontSentence = front ? describeFrontSentence(front) : "";
  if (reshuffled) return `${name} : contour redécoupé depuis ${oldYear} (fusionné avec un voisin ou séparé de lui), surfaces non comparables : à vérifier${frontSentence}`;
  if (!match.new) return `${name} : contour de ${oldYear} sans équivalent en ${newYear} (disparu, fusionné ou renommé : à vérifier)${frontSentence}`;
  if (!match.old) return `${name} : pas de contour de ${oldYear} avec cet identifiant (nouveau, séparé ou renommé : à vérifier)${frontSentence}`;
  const oldKm2 = match.old.areaKm2 ?? polygonAreaKm2(match.old.geometry);
  return `${name} : ${oldYear} ${formatArea(oldKm2)} km², ${newYear} ${formatArea(match.new.areaKm2)} km² (${formatAreaChangePercent(oldKm2, match.new.areaKm2)})${frontSentence}`;
}

export type GlacierChanges =
  | { kind: "outside" }
  | { kind: "no-glacier-nearby" }
  | { kind: "unread" }
  | { kind: "comparisons"; lines: string[]; inventories: InventoryId[] };

/** Ce que la fiche doit dire de « Ce qui a changé », sans texte d'interface : `sheet.ts` choisit les mots. */
export function describeGlacierChanges(gpx: ParsedGpx, glaciers: GlacierData[] | null): GlacierChanges {
  const zones = inventoriesForTrack(gpx);
  if (!zones.length) return { kind: "outside" };
  // Une zone touchée sans contours lus : ne jamais répondre « aucun glacier » sur la seule autre zone.
  const read = zones.flatMap((zone) => glaciers?.find((data) => data.inventory.id === zone.id) ?? []);
  if (read.length < zones.length) return { kind: "unread" };
  const distance = (geometry: GlacierGeometry | undefined) => (geometry ? trackDistanceToGeometryM(gpx, geometry) : Infinity);
  const near = read.flatMap((data) => {
    const allMatches = matchGlaciers(data);
    return allMatches.flatMap((match) => {
      const distanceM = Math.min(distance(match.old?.geometry), distance(match.new?.geometry));
      if (distanceM > NEAR_GLACIER_M) return [];
      const line = describeGlacierLine(match, isReshuffled(match, allMatches), data.fronts, data.inventory);
      return line === null ? [] : [{ line, distanceM, inventory: data.inventory.id }];
    });
  });
  if (!near.length) return { kind: "no-glacier-nearby" };
  // Le glacier que la trace touche d'abord, puis les plus éloignés : l'ordre des fichiers ne dit rien.
  near.sort((a, b) => a.distanceM - b.distanceM);
  return { kind: "comparisons", lines: near.map(({ line }) => line), inventories: [...new Set(near.map(({ inventory }) => inventory))] };
}
