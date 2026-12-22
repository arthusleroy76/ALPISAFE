/**
 * Zones protégées lues pour une trace : zones de tranquillité de la faune (Suisse et Liechtenstein, OFEV et cantons),
 * réserves naturelles et cœurs de parcs nationaux (France, MNHN). Conditions : `docs/sources-et-licences.md`.
 * `null` : réponse illisible. Elle ne doit jamais se lire « aucune zone ».
 */
import { object, text } from "@/domain/routes/read";
import { firstContact, type MultiPolygon, type Point, type Segments } from "./geometry";

export type Bounds = [number, number, number, number];
export type ZoneKind = "tranquillite" | "reserve-nationale" | "perimetre-reserve" | "reserve-corse" | "coeur-parc" | "reserve-integrale";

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
};
export type Candidate = Zone & { geometry: MultiPolygon };
/** Zone que le tracé touche, avec le premier point de contact. */
export type TouchedZone = Zone & { at: Point };

/**
 * Cantons dont les conditions lues le 22/12/2026 permettent la reprise (avec mention de la source), et le Liechtenstein.
 * VD, NW et OW ont des conditions particulières ; un canton inconnu n'est pas repris non plus.
 */
const OPEN_CANTONS = new Set(["AR", "BE", "BL", "FL", "FR", "GL", "GR", "LU", "SO", "SZ", "TI", "UR", "VS", "ZG"]);
const SWISS_MAP = "https://map.geo.admin.ch/?lang=fr&layers=ch.bafu.wrz-wildruhezonen_portal";

/** Rectangles larges des deux pays : ils évitent une demande inutile, ils ne disent pas dans quel pays on est. */
export const COUNTRY_BOUNDS: Record<"ch" | "fr", Bounds> = { ch: [5.9, 45.8, 10.7, 47.9], fr: [-5.6, 41.2, 9.8, 51.2] };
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
  return [down(box[0]), down(box[1]), up(box[2]), up(box[3])];
}

const isPoint = (value: unknown) => Array.isArray(value) && Number.isFinite(value[0]) && Number.isFinite(value[1]);
function polygons(geometry: unknown): MultiPolygon | null {
  const { type, coordinates } = object(geometry);
  const all = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : null;
  const readable = Array.isArray(all) && all.length > 0 && all.every((rings) => Array.isArray(rings) && rings.every((ring) => Array.isArray(ring) && ring.every(isPoint)));
  return readable ? (all as MultiPolygon) : null;
}

const https = (value: unknown, fallback: string) => (text(value).startsWith("https://") ? text(value) : fallback);

/** La couche mêle les zones et les chemins qui les traversent : seuls les contours sont lus. */
export function parseSwiss(results: unknown[]): Candidate[] | null {
  const zones: Candidate[] = [];
  for (const result of results) {
    const { geometry, properties, featureId } = object(result);
    if (text(object(geometry).type).endsWith("LineString")) continue;
    const p = object(properties);
    const canton = text(p.kanton);
    if (!OPEN_CANTONS.has(canton)) continue;
    const shape = polygons(geometry);
    if (!shape) return null;
    zones.push({
      id: `ch-${String(featureId)}`, kind: "tranquillite", canton, geometry: shape,
      name: text(p.wrz_name) || null, status: text(p.schutzs_fr) || null, rule: text(p.best_fr) || null,
      period: text(p.schutzzeit) || null, note: text(p.zusatzinformation) || null, link: https(p.url_kanton, SWISS_MAP),
    });
  }
  return zones;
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
