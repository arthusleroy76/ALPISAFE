/**
 * Itinéraires de camptocamp : demandes et lecture des réponses.
 * Contenu collaboratif sous CC BY-SA : faits, géométrie, textes de préparation (sans balisage) et liens.
 * Jamais les sorties ni les récits (licence NC-ND), ni les images.
 */
import type { GradeEntry } from "@/shared/gpx/types";
import { plainText } from "./c2c-text";
import { ACTIVITIES, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { toMercatorBbox, toWgs84, type Bbox } from "@/shared/geo/geo";
import { isAttributionUrl, isLicenceUrl, LICENCE_URLS, outingsUrlOf, type RouteSource } from "@/shared/validation/links";
import { haversineM } from "@/shared/trace/stats";
import { GAP_M } from "./osm";
import { readOrientations, type Compass } from "@/shared/geo/orientations";
import { boxOf, isDay, number, object, text, type Position, type Raw } from "@/shared/validation/read";

/** Activités qu'on peut chercher : celles d'une sortie AlpiSafe, plus le VTT (recherche seulement, sans cotation de sortie). */
export const ROUTE_ACTIVITIES = [...ACTIVITIES.map(({ id, label }) => ({ id, label })), { id: "vtt", label: "VTT" }] as const satisfies ReadonlyArray<{ id: string; label: string }>;
export type RouteActivity = ActivityId | "vtt";
export const isRouteActivity = (value: string): value is RouteActivity => ROUTE_ACTIVITIES.some((known) => known.id === value);

/** Activités camptocamp cherchées pour chaque activité. Jamais le parapente. */
export const C2C_ACTIVITIES: Record<RouteActivity, string[]> = {
  randonnee: ["hiking", "snowshoeing"],
  alpinisme: ["mountain_climbing", "snow_ice_mixed", "ice_climbing"],
  ski: ["skitouring"],
  escalade: ["rock_climbing"],
  "via-ferrata": ["via_ferrata"],
  vtt: ["mountain_biking"],
};

export type RouteGrade = GradeEntry;
export type RouteSummary = {
  source: RouteSource; id: number; name: string; activities: string[]; grades: RouteGrade[];
  /** `null` : non renseigné. */
  heightDiffUp: number | null; elevationMax: number | null;
  hasGeometry: boolean; bbox: Bbox | null; at: Position | null;
  /** Orientations écrites par la source (camptocamp seulement) ; vide ou absent : non données. */
  orientations?: Compass[];
  /** Longueur en mètres, et d'où elle vient : annoncée par la source, ou calculée sur le tracé reçu. Absente : inconnue. */
  lengthM?: number | null;
  lengthFrom?: "source" | "trace";
  /** Sentier officiel : le nom court de son jeu. */
  publisher?: string;
  /** Sentier officiel : la date que porte son jeu, dite dès la liste. */
  modified?: string | null;
};
/** Ce qui sert à préparer, tel que la fiche l'écrit ; `null` ou vide : non renseigné. */
export type RoutePrep = {
  textLang: string; summary: string | null;
  texts: Array<{ key: "description" | "remarks" | "gear" | "slope"; text: string }>;
  /** En jours, tels que camptocamp les note : « 1 » à « 10 », « 10+ ». */
  durations: string[];
  heightDiffDown: number | null; elevationMin: number | null; heightDiffDifficulties: number | null;
  routeTypes: string[]; glacierGear: string | null; liftAccess: boolean | null;
};
export const ROUTE_TYPES = ["return_same_way", "loop", "loop_hut", "traverse", "raid", "expedition"];
export type RouteDetails = RouteSummary & {
  /** camptocamp seulement. */
  prep?: RoutePrep;
  /** Jour de la dernière modification de la fiche, « AAAA-MM-JJ ». */
  modified: string | null;
  pageUrl: string;
  licence: { name: string; url: string; attributionUrl: string };
  /** Contributeurs de la fiche chez camptocamp, à nommer (CC BY-SA) ; absent ou vide : non lus. */
  authors?: string[];
  /** Sentier officiel : conseil permanent de l'éditeur, et précision sur la date. */
  advice?: string;
  /** Morceaux dont la source ne donne pas l’ordre. */
  unordered?: boolean;
  note?: string;
  links: Array<{ label: string; url: string }>;
  segments: Position[][];
};

const LIMIT = 50;
const SITE = "https://www.camptocamp.org";

/** Champ camptocamp, puis nom de l'échelle tel qu'il est affiché. */
export const GRADE_FIELDS: Array<[field: string, scale: string]> = [
  ["global_rating", "cotation globale"],
  ["rock_free_rating", "libre"],
  ["engagement_rating", "engagement"],
  ["hiking_rating", "T (CAS)"],
  ["labande_global_rating", "ski, Labande globale"],
  ["labande_ski_rating", "ski, Labande"],
  ["ski_rating", "ski, Toponeige"],
  ["ice_rating", "glace"],
  ["mixed_rating", "mixte"],
  ["via_ferrata_rating", "via ferrata"],
  ["snowshoe_rating", "raquette"],
  ["mtb_up_rating", "VTT, montée"],
  ["mtb_down_rating", "VTT, descente"],
  // Ajoutées le 23/12/2026, à la suite : les premières gardent leur place dans les lignes de résultats.
  ["rock_required_rating", "libre obligatoire"],
  ["aid_rating", "artificiel"],
  ["risk_rating", "risques objectifs"],
  ["equipment_rating", "équipement en place"],
  ["exposition_rock_rating", "exposition, rocher"],
  ["ski_exposition", "exposition, ski"],
  ["hiking_mtb_exposition", "exposition, randonnée et VTT"],
];

const activitiesFor = (activity: RouteActivity | ""): string[] =>
  activity ? C2C_ACTIVITIES[activity] : [...new Set(Object.values(C2C_ACTIVITIES).flat())];

export function c2cListUrl(base: string, area: Bbox, activity: RouteActivity | ""): string {
  const bbox = toMercatorBbox(area).map(Math.round).join(",");
  return `${base}/routes?${new URLSearchParams({ bbox, act: activitiesFor(activity).join(","), limit: String(LIMIT), pl: "fr" })}`;
}

/** Itinéraires cherchés par leur nom, depuis la recherche de lieux : une dizaine au plus. */
export const C2C_SEARCH_LIMIT = 10;

export function c2cSearchUrl(base: string, query: string, activity: RouteActivity | ""): string {
  return `${base}/routes?${new URLSearchParams({ q: query, act: activitiesFor(activity).join(","), limit: String(C2C_SEARCH_LIMIT), pl: "fr" })}`;
}

export const c2cRouteUrl = (base: string, id: number) => `${base}/routes/${id}?pl=fr`;
export const c2cHistoryUrl = (base: string, id: number, lang = "fr") => `${base}/document/${id}/history/${lang}`;

/** L'historique existe par langue : le français s'il y est, sinon la première langue de la fiche. */
export function historyLang(route: unknown): string {
  const langs = object(route).available_langs;
  if (!Array.isArray(langs) || langs.includes("fr")) return "fr";
  const first = langs[0];
  return typeof first === "string" && /^[a-z]{2}$/.test(first) ? first : "fr";
}

/** Les géométries arrivent en texte JSON. */
function geometry(value: unknown): Raw | null {
  if (typeof value !== "string") return null;
  try {
    return object(JSON.parse(value));
  } catch {
    return null;
  }
}

function position(coordinate: unknown): Position | null {
  if (!Array.isArray(coordinate)) return null;
  const [x, y] = [number(coordinate[0]), number(coordinate[1])];
  return x === null || y === null ? null : toWgs84(x, y);
}

function readSegments(value: unknown): Position[][] {
  const geom = geometry(value);
  if (!geom || !Array.isArray(geom.coordinates)) return [];
  const lines = geom.type === "LineString" ? [geom.coordinates] : geom.type === "MultiLineString" ? geom.coordinates : [];
  return (lines as unknown[])
    .map((line) => (Array.isArray(line) ? line.map(position).filter((p): p is Position => p !== null) : []))
    .filter((line) => line.length > 0);
}

function readSummary(raw: unknown, hasGeometry: (document: Raw) => boolean): RouteSummary | null {
  const document = object(raw);
  const id = number(document.document_id);
  const locales = Array.isArray(document.locales) ? document.locales : [];
  const locale = object(locales.find((l) => object(l).lang === "fr") ?? locales[0]);
  const title = text(locale.title);
  if (id === null || !title) return null;
  const prefix = text(locale.title_prefix);
  const grades = GRADE_FIELDS.flatMap(([field, scale]) => {
    const value = text(document[field]);
    return value ? [{ scale, value }] : [];
  });
  const point = object(geometry(object(document.geometry).geom));
  const at = point.type === "Point" ? position(point.coordinates) : null;
  return {
    source: "c2c", id, name: prefix ? `${prefix} : ${title}` : title,
    activities: Array.isArray(document.activities) ? document.activities.filter((a): a is string => typeof a === "string") : [],
    grades, heightDiffUp: number(document.height_diff_up), elevationMax: number(document.elevation_max),
    hasGeometry: hasGeometry(document), bbox: null, at, orientations: readOrientations(document.orientations),
  };
}

/** Les voies d'une longueur en falaise ne sont pas gardées : seules les « multi » le sont. */
function wanted(document: Raw, searched: string[]): boolean {
  const activities = Array.isArray(document.activities) ? document.activities : [];
  return activities.some((a) => typeof a === "string" && searched.includes(a) && (a !== "rock_climbing" || document.climbing_outdoor_type === "multi"));
}

/** `null` : réponse illisible, à ne pas confondre avec une zone sans itinéraire. */
/** La réponse brute en porte moins que le total annoncé : des itinéraires manquent, avant même le tri d'AlpiSafe. */
export function c2cListCut(json: unknown): boolean {
  const { total, documents } = object(json);
  const count = number(total);
  return count !== null && Array.isArray(documents) && count > documents.length;
}

export function parseC2cList(json: unknown, activity: RouteActivity | ""): RouteSummary[] | null {
  const documents = object(json).documents;
  if (!Array.isArray(documents)) return null;
  const searched = activitiesFor(activity);
  return documents
    .filter((document) => wanted(object(document), searched))
    .map((document) => readSummary(document, (d) => object(d.geometry).has_geom_detail === true))
    .filter((route): route is RouteSummary => route !== null);
}

/** Jour de la version la plus récente de l'historique. */
export function lastModified(history: unknown): string | null {
  const versions = object(history).versions;
  const days = (Array.isArray(versions) ? versions : [])
    .map((version) => text(object(version).written_at).slice(0, 10))
    .filter(isDay)
    .sort();
  return days.at(-1) ?? null;
}

/** Noms des contributeurs, chacun une fois, dans l'ordre de leur première version ; les versions masquées ne comptent pas. */
export function contributors(history: unknown): string[] {
  const versions = object(history).versions;
  const names = (Array.isArray(versions) ? versions : [])
    .map(object)
    .filter((version) => version.masked !== true)
    .sort((a, b) => text(a.written_at).localeCompare(text(b.written_at)))
    .map((version) => text(version.name).trim())
    .filter(Boolean);
  return [...new Set(names)];
}

/** Un lien par récit d'incident de l'itinéraire. Rien du récit n'est copié : ni titre ni texte. */
function incidentLinks(associations: unknown): Array<{ label: string; url: string }> {
  const reports = object(associations).xreports;
  if (!Array.isArray(reports)) return [];
  return reports.flatMap((report) => {
    const { document_id, date } = object(report);
    const id = number(document_id);
    if (id === null) return [];
    const day = text(date).slice(0, 10);
    const label = isDay(day) ? `Récit d'incident du ${day}` : `Récit d'incident n° ${id}`;
    return [{ label, url: `${SITE}/xreports/${id}` }];
  });
}

/** Un trou : plus de `GAP_M` entre la fin d'une ligne et le début de la suivante. Les lignes ne sont jamais reliées. */
const hasGaps = (segments: Position[][]) =>
  segments.some((segment, index) => index > 0 && haversineM(segments[index - 1][segments[index - 1].length - 1], segment[0]) > GAP_M);

function readPrep(document: Raw): RoutePrep {
  const locales = Array.isArray(document.locales) ? document.locales.map(object) : [];
  const locale = locales.find((l) => l.lang === "fr") ?? locales[0] ?? {};
  const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []);
  return {
    textLang: text(locale.lang) || "fr",
    summary: plainText(locale.summary) || null,
    texts: (["description", "remarks", "gear", "slope"] as const).flatMap((key) => {
      const body = plainText(locale[key]);
      return body ? [{ key, text: body }] : [];
    }),
    durations: strings(document.durations),
    heightDiffDown: number(document.height_diff_down) || null,
    elevationMin: number(document.elevation_min),
    heightDiffDifficulties: number(document.height_diff_difficulties) || null,
    routeTypes: strings(document.route_types).filter((type) => ROUTE_TYPES.includes(type)),
    glacierGear: text(document.glacier_gear) || null,
    liftAccess: typeof document.lift_access === "boolean" ? document.lift_access : null,
  };
}

/** Vrai quand camptocamp annonce une licence à une adresse que l'on connaît ; sinon AlpiSafe garde CC BY-SA 3.0, et le serveur le note. */
export function c2cLicenceKnown(route: unknown): boolean {
  return isLicenceUrl(text(object(object(route).license).url));
}

export function parseC2cRoute(route: unknown, history: unknown): (RouteDetails & { gaps: boolean }) | null {
  const document = object(route);
  const segments = readSegments(object(document.geometry).geom_detail);
  const summary = readSummary(route, () => segments.length > 0);
  if (!summary) return null;
  const licence = object(document.license);
  const id = summary.id;
  const known = isLicenceUrl(text(licence.url));
  return {
    ...summary,
    bbox: boxOf(segments),
    modified: lastModified(history),
    prep: readPrep(document),
    authors: contributors(history),
    lengthM: number(document.route_length),
    pageUrl: `${SITE}/routes/${id}`,
    licence: {
      // Une adresse inattendue serait refusée à la relecture du GPX : on garde alors la licence qu'on connaît.
      name: (known && text(licence.id)) || "CC-BY-SA-3.0",
      url: known ? text(licence.url) : LICENCE_URLS.c2c,
      attributionUrl: isAttributionUrl(text(licence.attribution_url), "c2c", id) ? text(licence.attribution_url) : `${SITE}/routes/history/${id}/fr`,
    },
    links: [{ label: "Sorties récentes", url: outingsUrlOf(id) }, ...incidentLinks(document.associations)],
    segments,
    gaps: hasGaps(segments),
  };
}
