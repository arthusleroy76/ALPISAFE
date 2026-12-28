/**
 * Zones lues pour une trace : réserves, arrêtés de protection et cœurs de parcs (France), faune et avis de tir (Suisse),
 * faune (Vorarlberg), parcs (Tyrol du Sud), parcs, réserves et monuments (Pyrénées espagnoles). Conditions : `docs/sources-et-licences.md`.
 * `null` : réponse illisible. Elle ne doit jamais se lire « aucune zone ».
 */
import { object, text } from "@/shared/validation/read";
import { firstContact, type MultiPolygon, type Point, type Segments } from "./geometry";

export type Bounds = [number, number, number, number];
export type ZoneKind =
  | "tranquillite" | "reserve-nationale" | "perimetre-reserve" | "reserve-corse" | "coeur-parc" | "reserve-integrale"
  | "biotope" | "reserve-regionale" | "reserve-chasse" | "reserve-biologique" | "district-franc" | "avis-tir"
  | "quietude-vorarlberg" | "parc-naturel-bolzano" | "parc-national-bolzano" | "es-parc" | "es-reserve" | "es-monument" | "es-site";

export const SOURCE_IDS = [
  "fr-mnhn", "fr-apb", "fr-rnr", "fr-rncfs", "fr-rb", "ch-tranquillite", "ch-districts", "ch-tirs", "at-vorarlberg", "it-bolzano", "es-enp",
] as const;
export type SourceId = (typeof SOURCE_IDS)[number];
export type Area = "fr" | "ch" | "at" | "it" | "es";
export const areaOf = (id: SourceId) => id.slice(0, 2) as Area;

export type Zone = {
  id: string;
  name: string | null;
  kind: ZoneKind;
  /** Statut tel que déclaré ; `null` quand la source ne le dit pas. */
  status: string | null;
  rule: string | null;
  period: string | null;
  note: string | null;
  canton: string | null;
  link: string;
  /** Date portée par la donnée, et ce qu'elle date ; absente ou `null` quand la source n'en donne pas. */
  date?: { of: "contour" | "creation" | "decision" | "revision" | "etat"; value: string } | null;
  /** Avis de tir seulement : les jours annoncés avec tir dans la réponse. Une liste vide ne dit pas qu'il n'y en a pas. */
  shots?: string[];
  /** Avis de tir : dernier jour couvert par la réponse, jours sans tir compris. */
  until?: string | null;
  phone?: string | null;
  /** Fichier préparé par AlpiSafe (Espagne) : communauté, jour de préparation et tolérance de simplification en mètres. */
  community?: string;
  prepared?: string;
  tolerance?: number;
  /** Navarre : le lien est le texte de déclaration relevé dans IDENA ; `date` de cette donnée. */
  declared?: { date: string | null } | null;
};
export type Candidate = Zone & { geometry: MultiPolygon };
/** Zone que le tracé touche, avec le premier point de contact. */
export type TouchedZone = Zone & { at: Point };

/**
 * Cantons dont les conditions lues le 22/12/2026 permettent la reprise (avec mention de la source), et le Liechtenstein.
 * VD, NW et OW ont des conditions particulières ; SG exige la date de mise à jour, absente de la réponse ;
 * un canton inconnu n'est pas repris non plus.
 */
const OPEN_CANTONS = new Set(["AR", "BE", "BL", "FL", "FR", "GL", "GR", "LU", "SO", "SZ", "TI", "UR", "VS", "ZG"]);
const SWISS_MAP = "https://map.geo.admin.ch/?lang=fr&layers=ch.bafu.wrz-wildruhezonen_portal";

/** Rectangles larges : ils évitent une demande inutile, ils ne disent pas dans quel pays on est. */
export const AREA_BOUNDS: Record<Area, Bounds> = {
  fr: [-5.6, 41.2, 9.8, 51.2], ch: [5.9, 45.8, 10.7, 47.9], at: [9.52, 46.84, 10.24, 47.6], it: [10.38, 46.21, 12.48, 47.1],
  /** Pyrénées espagnoles : contient tous les contours du fichier préparé, certains descendent sous le 42e parallèle. */
  es: [-2.55, 41.9, 3.35, 43.35],
};
/** Ce que le fichier espagnol a lu : au nord du 42e parallèle, sur toute la largeur de la Navarre au cap de Creus. */
export const ES_READ: Bounds = [-2.55, 42, 3.35, 43.35];

export const overlaps = (a: Bounds, b: Bounds) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/** Rectangle de la trace, élargi au centième de degré (environ 1 km) : c'est tout ce qui est envoyé. */
export function traceBounds(segments: Segments): Bounds | null {
  const box: Bounds = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { points } of segments) {
    for (const { lat, lon } of points) {
      box[0] = Math.min(box[0], lon);
      box[1] = Math.min(box[1], lat);
      box[2] = Math.max(box[2], lon);
      box[3] = Math.max(box[3], lat);
    }
  }
  if (box[0] > box[2]) return null;
  const down = (value: number) => Math.floor(value * 100 + 1e-6) / 100;
  const up = (value: number) => Math.ceil(value * 100 - 1e-6) / 100;
  const side = (min: number, max: number): [number, number] => {
    const [low, high] = [down(min), up(max)];
    // Un côté nul donne un rectangle vide, auquel API Carto ne répond rien : un centième de part et d'autre.
    return low < high ? [low, high] : [down(low - 0.01), up(high + 0.01)];
  };
  const [west, east] = side(box[0], box[2]);
  const [south, north] = side(box[1], box[3]);
  return [west, south, east, north];
}

const isPoint = (value: unknown) => Array.isArray(value) && Number.isFinite(value[0]) && Number.isFinite(value[1]);
export function polygons(geometry: unknown): MultiPolygon | null {
  const { type, coordinates } = object(geometry);
  const all = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : null;
  const readable = Array.isArray(all) && all.length > 0 && all.every((rings) => Array.isArray(rings) && rings.every((ring) => Array.isArray(ring) && ring.every(isPoint)));
  return readable ? (all as MultiPolygon) : null;
}

export const https = (value: unknown, fallback: string) => (text(value).startsWith("https://") ? text(value) : fallback);

/** `hidden` : contours de cantons non repris. Ils servent à dire qu'une zone est touchée, jamais à la décrire. */
export type Candidates = { zones: Candidate[]; hidden: MultiPolygon[] };

/** La couche mêle les zones et les chemins qui les traversent : seuls les contours sont lus. */
export const isPath = (result: unknown) => text(object(object(result).geometry).type).endsWith("LineString");

export function parseSwiss(results: unknown[]): Candidates | null {
  const zones: Candidate[] = [];
  const hidden: MultiPolygon[] = [];
  for (const result of results) {
    const { geometry, properties, featureId } = object(result);
    if (isPath(result)) continue;
    const p = object(properties);
    const canton = text(p.kanton);
    const shape = polygons(geometry);
    if (!shape) return null;
    if (!OPEN_CANTONS.has(canton)) {
      hidden.push(shape);
      continue;
    }
    zones.push({
      id: `ch-${String(featureId)}`, kind: "tranquillite", canton, geometry: shape,
      name: text(p.wrz_name) || null, status: text(p.schutzs_fr) || null, rule: text(p.best_fr) || null,
      period: text(p.schutzzeit) || null, note: text(p.zusatzinformation) || null, link: https(p.url_kanton, SWISS_MAP),
    });
  }
  return { zones, hidden };
}

export type FrenchLayer = "rnn" | "rnc" | "pn";

/** `pn` rend aussi les aires d'adhésion (FR34…) : seuls les cœurs (FR33) et réserves intégrales (FR35) sont gardés. */
function frenchKind(layer: FrenchLayer, code: string, name: string): ZoneKind | null {
  if (layer === "rnc") return "reserve-corse";
  if (layer === "rnn") return /p[ée]rim[èe]tre/i.test(name) ? "perimetre-reserve" : "reserve-nationale";
  return code.startsWith("FR33") ? "coeur-parc" : code.startsWith("FR35") ? "reserve-integrale" : null;
}

export function parseFrench(layer: FrenchLayer, features: unknown[]): Candidate[] | null {
  const zones: Candidate[] = [];
  for (const feature of features) {
    const { geometry, properties, id } = object(feature);
    const p = object(properties);
    const code = text(p.id_mnhn);
    const name = text(p.nom);
    const kind = frenchKind(layer, code, name);
    if (!kind) continue;
    const shape = polygons(geometry);
    if (!shape) return null;
    zones.push({
      id: `fr-${layer}-${code || String(id)}`, kind, canton: null, geometry: shape, name: name || null,
      status: "protection réglementaire", rule: null, period: null, note: null, link: https(p.url, "https://inpn.mnhn.fr"),
    });
  }
  return zones;
}

export function touched(candidates: Candidate[], segments: Segments): TouchedZone[] {
  return candidates.flatMap(({ geometry, ...zone }) => {
    const at = firstContact(segments, geometry);
    return at ? [{ ...zone, at }] : [];
  });
}
