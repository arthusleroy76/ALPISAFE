/**
 * Refuges et cabanes de refuges.info : zones cherchées, demandes et lecture des réponses.
 * Contenu collaboratif sous CC BY-SA 2.0 : conditions dans `docs/sources-et-licences.md`.
 */
import type { TrackSegment } from "@/shared/gpx/types";

type Position = { lat: number; lon: number };
export type Bbox = [west: number, south: number, east: number, north: number];
export type HutArea =
  | { kind: "center"; radiusM: number; bbox: Bbox; center: { lat: number; lng: number } }
  | { kind: "track"; radiusM: number; bbox: Bbox; lines: Position[][] };

export type Hut = {
  id: number; name: string; kind: string; lng: number; lat: number;
  /** `null` : non renseigné. */
  altitude: number | null; places: number | null;
  /** Texte écrit par les contributeurs ; `null` : inconnu, ni ouvert ni fermé. */
  state: string | null;
  link: string | null;
};
export type NearHut = Hut & { distanceM: number };
export type HutDetails = Hut & {
  /** Jour de la dernière modification de la fiche, « AAAA-MM-JJ ». */
  modified: string | null;
  texts: Array<{ title: string; text: string }>;
  features: Array<{ label: string; value: string }>;
};

/** Pas de date : le service n'en garde aucune pour les commentaires. */
export type HutComment = { id: number; text: string; author: string | null };

export const CENTER_RADIUS_M = 8_000;
export const TRACK_MARGIN_M = 3_000;
/** Plafond demandé : au-delà, le service choisit, la liste est annoncée incomplète. */
export const LIST_LIMIT = 200;
/** Plafond affiché ; le service n'en propose pas pour les commentaires. */
export const HUT_COMMENTS_MAX = 10;
/** Refuge gardé, gîte d'étape, cabane non gardée, abri naturel. */
const HUT_TYPES = [7, 9, 10, 29];

const METRES_PER_DEGREE = 111_195;
const shrink = (lat: number) => Math.cos((lat * Math.PI) / 180);

/** Rectangle des points, élargi de la marge et arrondi vers l'extérieur au millième de degré. */
function around(lines: Position[][], marginM: number): Bbox {
  // Une seule passe : une trace peut compter des dizaines de milliers de points.
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines) {
    for (const { lat, lon } of line) {
      [west, south, east, north] = [Math.min(west, lon), Math.min(south, lat), Math.max(east, lon), Math.max(north, lat)];
    }
  }
  const dLat = marginM / METRES_PER_DEGREE;
  const dLon = dLat / shrink(Math.max(Math.abs(south), Math.abs(north)) + dLat);
  const down = (value: number) => Math.floor(value * 1000) / 1000;
  const up = (value: number) => Math.ceil(value * 1000) / 1000;
  return [down(west - dLon), down(south - dLat), up(east + dLon), up(north + dLat)];
}

export function areaAroundCenter(center: { lat: number; lng: number }): HutArea {
  return { kind: "center", radiusM: CENTER_RADIUS_M, center, bbox: around([[{ lat: center.lat, lon: center.lng }]], CENTER_RADIUS_M) };
}

export function areaAlongTrack(segments: ReadonlyArray<TrackSegment | Position[]>, marginM = TRACK_MARGIN_M): HutArea | null {
  const lines = segments.map((segment): Position[] => (Array.isArray(segment) ? segment : segment.points)).filter((line) => line.length > 0);
  return lines.length ? { kind: "track", radiusM: marginM, lines, bbox: around(lines, marginM) } : null;
}

export function listUrl(base: string, bbox: Bbox): string {
  return `${base}/api/bbox?${new URLSearchParams({ bbox: bbox.join(","), type_points: HUT_TYPES.join(","), nb_points: String(LIST_LIMIT), detail: "simple" })}`;
}

export function hutUrl(base: string, id: number): string {
  return `${base}/api/point?${new URLSearchParams({ id: String(id), detail: "complet", format_texte: "texte" })}`;
}

/** Seule cette variante porte les commentaires ; elle n'a ni lien ni date de modification. */
export function hutCommentsUrl(base: string, id: number): string {
  return `${base}/api/point?${new URLSearchParams({ id: String(id), detail: "fiche", format_texte: "texte" })}`;
}

type Raw = Record<string, unknown>;
export const object = (value: unknown): Raw => (value && typeof value === "object" ? (value as Raw) : {});
export const text = (value: unknown) => (typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "");
/** Texte d'un contributeur : les balises telles que `[color=red]` ou `[/b]` sont retirées, jamais interprétées. */
export const prose = (value: unknown) => text(text(value).replace(/\[\/?[a-z][a-z0-9]*(?:=[^[\]]*)?\]/gi, ""));
export const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** Un lien n'est proposé que s'il mène bien chez refuges.info. */
export function ownLink(value: unknown): string | null {
  try {
    const url = new URL(text(value));
    return url.protocol === "https:" && url.hostname === "www.refuges.info" ? url.href : null;
  } catch {
    return null;
  }
}

function readHut(feature: unknown): Hut | null {
  const { geometry, properties } = object(feature);
  const p = object(properties);
  const coordinates = object(geometry).coordinates;
  const [lng, lat] = Array.isArray(coordinates) ? coordinates.map(number) : [];
  const id = number(p.id);
  const name = text(p.nom);
  if (id === null || !name || lng == null || lat == null || Math.abs(lng) > 180 || Math.abs(lat) > 90) return null;
  return {
    id, name, lng, lat, kind: capital(text(object(p.type).valeur) || "type non renseigné"),
    altitude: number(object(p.coord).alt), places: number(object(p.places).valeur),
    state: text(object(p.etat).valeur) || null, link: ownLink(p.lien),
  };
}

export const features = (json: unknown): unknown[] | null => {
  const list = object(json).features;
  return Array.isArray(list) ? list : null;
};

/** `null` : réponse illisible, à ne pas confondre avec une zone sans hébergement. */
export function parseHuts(json: unknown): { huts: Hut[]; truncated: boolean } | null {
  const list = features(json);
  if (!list) return null;
  return { huts: list.map(readHut).filter((hut): hut is Hut => hut !== null), truncated: list.length >= LIST_LIMIT };
}

export function parseHut(json: unknown): HutDetails | null {
  const feature = features(json)?.[0];
  const hut = feature === undefined ? null : readHut(feature);
  if (!hut) return null;
  const p = object(object(feature).properties);
  const day = text(object(p.date).derniere_modif).slice(0, 10);
  return {
    ...hut,
    modified: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
    texts: ["proprio", "acces", "remarque"].flatMap((key) => {
      const block = object(p[key]);
      const body = prose(block.valeur);
      return body ? [{ title: text(block.nom) || capital(key), text: body }] : [];
    }),
    // Les places sont déjà dites à part.
    features: Object.entries(object(p.info_comp)).flatMap(([key, raw]) => {
      const block = object(raw);
      const label = text(block.nom);
      const value = prose(block.valeur) || String(number(block.valeur) ?? "");
      return key !== "places" && label && value ? [{ label, value }] : [];
    }),
  };
}

/**
 * `null` : réponse illisible, à ne pas confondre avec une fiche sans commentaire (liste vide).
 * Les commentaires au texte vide sont écartés avant le plafond : ils ne comptent pas pour le dépassement.
 */
export function parseHutComments(json: unknown): { comments: HutComment[]; truncated: boolean } | null {
  const feature = features(json)?.[0];
  if (feature === undefined) return null;
  const list = object(object(feature).properties).commentaires;
  if (!Array.isArray(list)) return null;
  const comments = list.flatMap((raw): HutComment[] => {
    const c = object(raw);
    const id = number(c.id);
    const body = prose(c.texte);
    if (id === null || !body) return [];
    const author = text(c.auteur);
    return [{ id, text: body, author: author || null }];
  });
  return { comments: comments.slice(0, HUT_COMMENTS_MAX), truncated: comments.length > HUT_COMMENTS_MAX };
}

/** Distance à vol d'oiseau d'un hébergement à un trait, dans un plan centré sur lui. */
function distanceToLineM(hut: { lat: number; lng: number }, line: Position[]): number {
  const k = shrink(hut.lat);
  const flat = ({ lat, lon }: Position) => [(lon - hut.lng) * k * METRES_PER_DEGREE, (lat - hut.lat) * METRES_PER_DEGREE];
  let [ax, ay] = flat(line[0]);
  let best = Math.hypot(ax, ay);
  for (let i = 1; i < line.length; i += 1) {
    const [bx, by] = flat(line[i]);
    const [dx, dy] = [bx - ax, by - ay];
    const length = dx * dx + dy * dy;
    const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
    [ax, ay] = [bx, by];
  }
  return best;
}

/** Les hébergements (ou les points) de la zone, au plus près d'abord. Le calcul reste sur l'appareil. */
export function hutsNear<T extends { lat: number; lng: number }>(huts: T[], area: HutArea): Array<T & { distanceM: number }> {
  const lines = area.kind === "center" ? [[{ lat: area.center.lat, lon: area.center.lng }]] : area.lines;
  return huts
    .map((hut) => ({ ...hut, distanceM: Math.min(...lines.map((line) => distanceToLineM(hut, line))) }))
    .filter((hut) => hut.distanceM <= area.radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
}
