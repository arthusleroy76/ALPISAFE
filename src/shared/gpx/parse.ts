import { isAttributionUrl, isLicenceUrl, isPageUrl, isRouteSource } from "@/shared/validation/links";
import { isDay } from "@/shared/validation/read";
import { haversineM } from "@/shared/trace/stats";
import { readXml, XmlError } from "@/shared/validation/light";
import type { GpxWarning, ParsedGpx, RouteOrigin, TrackPoint, TrackSegment, Waypoint } from "./types";

export type GpxErrorCode = "too-large" | "unsafe-xml" | "not-xml" | "not-gpx" | "no-track" | "too-many-points";

export class GpxError extends Error {
  constructor(public readonly code: GpxErrorCode) {
    super(code);
    this.name = "GpxError";
  }
}

export const GPX_LIMITS = { maxBytes: 10 * 1024 * 1024, maxPoints: 200_000 } as const;
/** Au-delà de cette distance moyenne entre deux points, les segments droits ne suivent plus le terrain. */
const SPARSE_AVERAGE_SPACING_M = 500;
const NAME_MAX_LENGTH = 120;
const REPEATED = new Set(["trk", "trkseg", "trkpt", "rte", "rtept", "wpt", "grade", "contributor", "link"]);

type Node = Record<string, unknown>;

const asNode = (value: unknown): Node | null => (value && typeof value === "object" ? (value as Node) : null);
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function toNumber(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function toText(value: unknown): string | null {
  const raw = typeof value === "string" ? value : asNode(value)?.["#text"];
  if (typeof raw !== "string") return null;
  const clean = raw.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return clean ? clean.slice(0, NAME_MAX_LENGTH) : null;
}

function toTime(value: unknown): string | null {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value.trim() : null;
}

function readPoint(value: unknown): TrackPoint | null {
  const node = asNode(value);
  if (!node) return null;
  const lat = toNumber(node["@lat"]);
  const lon = toNumber(node["@lon"]);
  if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon, ele: toNumber(node.ele), time: toTime(node.time) };
}

/** Les seuls sites dont AlpiSafe recopie des itinéraires. */
const ORIGIN_HOSTS = new Set(["www.camptocamp.org", "www.openstreetmap.org", "map.geo.admin.ch", "www.data.gouv.fr", "data.haute-garonne.fr", "idena.navarra.es"]);

const attr = (node: Node, key: string): string | null => {
  const value = node[`@${key}`];
  const clean = typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim() : "";
  return clean ? clean.slice(0, 500) : null;
};

/** Sans mention à part, l'altitude du fichier est celle du point ; une mention vide dit qu'il n'en avait pas. */
function fileElevation(point: unknown, ele: number | null): number | null {
  const extensions = asNode(asNode(point)?.extensions);
  return extensions && "file" in extensions ? toNumber(asNode(extensions.file)?.["@ele"]) : ele;
}

function httpsUrl(value: string | null, hosts?: Set<string>): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (!hosts || hosts.has(url.hostname)) ? value : null;
  } catch {
    return null;
  }
}

/**
 * Relit la provenance d'un itinéraire en ligne. Elle n'est reconnue que pour un fichier écrit par AlpiSafe,
 * avec une extension complète et un lien vers l’un de ces sites : tout le reste est ignoré sans erreur.
 */
function readOrigin(root: Node): RouteOrigin | undefined {
  if (root["@creator"] !== "AlpiSafe") return undefined;
  const metadata = asNode(root.metadata);
  const node = asNode(asNode(metadata?.extensions)?.origin);
  if (!metadata || !node) return undefined;
  const linked = asList(metadata.link).some((link) => httpsUrl(attr(asNode(link) ?? {}, "href"), ORIGIN_HOSTS) !== null);
  if (!linked) return undefined;

  const source = attr(node, "source");
  const id = toNumber(attr(node, "id"));
  const name = attr(node, "name");
  const pageUrl = attr(node, "pageUrl");
  const licenceName = attr(node, "licenceName");
  const licenceUrl = attr(node, "licenceUrl");
  const attributionUrl = attr(node, "attributionUrl");
  const modified = attr(node, "modified");
  const copied = attr(node, "copied");
  const cut = attr(node, "cut");
  const gaps = attr(node, "gaps");
  if (!isRouteSource(source) || id === null || !Number.isInteger(id) || id <= 0) return undefined;
  if (!name || !pageUrl || !licenceName || !licenceUrl || !attributionUrl) return undefined;
  // Chaque adresse montrée mène à cet itinéraire chez sa source, ou au texte de sa licence : sinon, aucune provenance.
  if (!isPageUrl(pageUrl, source, id) || !isAttributionUrl(attributionUrl, source, id) || !isLicenceUrl(licenceUrl)) return undefined;
  if (!isDay(copied) || (modified !== null && !isDay(modified))) return undefined;
  if ((cut !== "true" && cut !== "false") || (gaps !== "true" && gaps !== "false")) return undefined;

  const grades = [];
  for (const item of asList(node.grade)) {
    const grade = asNode(item);
    const scale = grade && attr(grade, "scale");
    const value = grade && attr(grade, "value");
    if (!scale || !value) return undefined;
    grades.push({ scale, value });
  }
  const authors = asList(node.contributor).flatMap((item) => attr(asNode(item) ?? {}, "name") ?? []);
  return {
    source, id, name, pageUrl, licence: { name: licenceName, url: licenceUrl, attributionUrl },
    modified, copied, grades, cut: cut === "true", gaps: gaps === "true",
    ...(attr(node, "unordered") === "true" && { unordered: true }),
    ...(authors.length > 0 && { authors }),
  };
}

/** Lit un fichier GPX 1.0 ou 1.1 dans le navigateur : le contenu n'est envoyé nulle part. */
export function parseGpx(text: string, options: { maxBytes?: number; maxPoints?: number } = {}): ParsedGpx {
  const maxBytes = options.maxBytes ?? GPX_LIMITS.maxBytes;
  const maxPoints = options.maxPoints ?? GPX_LIMITS.maxPoints;
  if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes) throw new GpxError("too-large");
  // Un GPX n'a pas besoin de DTD : on refuse toute déclaration d'entités.
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new GpxError("unsafe-xml");
  const source = text.replace(/^﻿/, "").trim();
  if (!source.startsWith("<")) throw new GpxError("not-xml");

  let document: Node;
  try {
    // Les `&#39;` que escapeMarkup écrit pour l'apostrophe sont décodés par le lecteur.
    document = readXml(source, { attributePrefix: "@", stripNamespaces: true, alwaysList: REPEATED });
  } catch (error) {
    if (error instanceof XmlError) throw new GpxError("not-xml");
    throw error;
  }
  if (!("gpx" in document)) throw new GpxError("not-gpx");
  const root = asNode(document.gpx) ?? {};

  let skipped = 0;
  let total = 0;
  // Choix écrit par AlpiSafe : `ele` est alors lue sur le relief, et l'altitude du fichier est à côté.
  const relief = root["@creator"] === "AlpiSafe" && asNode(asNode(asNode(root.metadata)?.extensions)?.altitudes)?.["@source"] === "relief";
  const readPoints = (list: unknown[]): TrackPoint[] => {
    total += list.length;
    if (total > maxPoints) throw new GpxError("too-many-points");
    const points: TrackPoint[] = [];
    for (const item of list) {
      const point = readPoint(item);
      if (point) points.push(relief ? { ...point, fileEle: fileElevation(item, point.ele) } : point);
      else skipped += 1;
    }
    return points;
  };

  const segments: TrackSegment[] = [];
  const trackNames: Array<string | null> = [];
  for (const trk of asList(root.trk).map(asNode)) {
    if (!trk) continue;
    const name = toText(trk.name);
    trackNames.push(name);
    for (const trkseg of asList(trk.trkseg).map(asNode)) {
      const points = readPoints(asList(trkseg?.trkpt));
      if (points.length > 1) segments.push({ source: "track", name, points });
    }
  }
  for (const rte of asList(root.rte).map(asNode)) {
    if (!rte) continue;
    const name = toText(rte.name);
    trackNames.push(name);
    const points = readPoints(asList(rte.rtept));
    if (points.length > 1) segments.push({ source: "route", name, points });
  }
  if (segments.length === 0) throw new GpxError("no-track");

  const waypoints: Waypoint[] = [];
  for (const wpt of asList(root.wpt)) {
    const point = readPoint(wpt);
    if (point) waypoints.push({ lat: point.lat, lon: point.lon, ele: point.ele, name: toText(asNode(wpt)?.name) });
    else skipped += 1;
  }

  const name = toText(asNode(root.metadata)?.name) ?? toText(root.name) ?? trackNames.find(Boolean) ?? "Trace sans nom";
  const origin = readOrigin(root);
  return { name, segments, waypoints, warnings: collectWarnings(segments, skipped), ...(origin && { origin }), ...(relief && { altitudes: "relief" as const }) };
}

function collectWarnings(segments: TrackSegment[], skipped: number): GpxWarning[] {
  const warnings: GpxWarning[] = [];
  if (skipped > 0) warnings.push({ code: "invalid-points-skipped", count: skipped });
  if (segments.some((s) => s.source === "route")) warnings.push({ code: "route-straight-lines" });

  let distance = 0;
  let steps = 0;
  let withElevation = 0;
  let points = 0;
  for (const segment of segments) {
    segment.points.forEach((point, i) => {
      points += 1;
      if (point.ele !== null) withElevation += 1;
      if (i > 0) {
        distance += haversineM(segment.points[i - 1], point);
        steps += 1;
      }
    });
  }
  if (steps > 0 && distance / steps > SPARSE_AVERAGE_SPACING_M) warnings.push({ code: "sparse-points" });
  if (withElevation === 0) warnings.push({ code: "no-elevation" });
  else if (withElevation < points) warnings.push({ code: "partial-elevation" });
  return warnings;
}
