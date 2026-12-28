/**
 * Sentiers publiés par des organismes publics : Chemins des Parcs (Région Sud), PDIPR de la Haute-Garonne, GR 11 de Navarre.
 * Chargé à la première recherche, jamais avec la page : les textes propres à chaque éditeur restent ici.
 * Ni balisage, ni état du sentier dans ces données.
 */
import { overlaps, type Bounds } from "@/features/zones-protegees/logique/zones";
import { officialPageUrl, type OfficialKey } from "@/shared/validation/links";
import { boxOf, isDay, number, object, text, type Position } from "@/shared/validation/read";
import type { RouteDetails, RouteSummary } from "./c2c";
import { chainLines } from "./chain";
import { PACA_PARK_NAMES, SETS, setOf, SPAN } from "./official-sets";

export type { OfficialKey };

const KEYS: OfficialKey[] = ["paca", "hg", "nav"];
export const officialKeyOf = (id: number): OfficialKey | undefined => KEYS[Math.floor(id / SPAN) - 1];

/** Numéro stable tiré d'un nom (FNV-1a), pour les jeux qui n'en donnent pas. */
export function officialId(key: OfficialKey, name: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193) >>> 0;
  return (KEYS.indexOf(key) + 1) * SPAN + (hash % SPAN);
}

/** Parcs de montagne du jeu, avec l'emprise de leurs tracés relevée le 28/12/2026, élargie de 0,05°. */
const PACA_BOXES: Bounds[] = [[6.43, 44.5, 7.08, 44.91], [5.39, 43.47, 6.74, 44.15], [6.62, 43.59, 7.22, 43.98], [4.97, 44.11, 5.9, 44.57]];
export const PACA_PARKS = PACA_PARK_NAMES.map((name, i) => ({ name, box: PACA_BOXES[i] }));

export const OFFICIAL = {
  paca: { label: SETS[0].label, boxes: PACA_BOXES },
  /** Emprise des métadonnées du jeu. */
  hg: { label: SETS[1].label, boxes: [[0.49, 42.69, 2.05, 43.89]] as Bounds[] },
  /** Emprise de la couche, lue dans son GetCapabilities. */
  nav: { label: SETS[2].label, boxes: [[-1.82, 42.83, -0.79, 43.4]] as Bounds[] },
} as const;

export const officialTouched = (zone: Bounds): OfficialKey[] => KEYS.filter((key) => OFFICIAL[key].boxes.some((box) => overlaps(zone, box)));

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  hellip: "…", ndash: "–", mdash: "—", deg: "°", euro: "€", oelig: "œ", OElig: "Œ", szlig: "ß",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", Eacute: "É", agrave: "à", acirc: "â", Agrave: "À", icirc: "î", iuml: "ï",
  ocirc: "ô", ouml: "ö", ugrave: "ù", ucirc: "û", uuml: "ü", ccedil: "ç", Ccedil: "Ç",
  sup2: "²", sup3: "³", frac12: "½", frac14: "¼", frac34: "¾", rarr: "→", larr: "←", times: "×", middot: "·", bull: "•", plusmn: "±",
};

/** Texte HTML d'une source ramené à du texte simple : une ligne, sans balise. */
export function cleanHtml(html: string): string {
  return html
    .replace(/<(br|\/p|\/li)[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (all, code: string) => {
      if (code[0] !== "#") return ENTITIES[code] ?? "";
      const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : all;
    })
    .replace(/\s+/g, " ")
    .trim();
}

function readLines(geometry: unknown): Position[][] {
  const { type, coordinates } = object(geometry);
  const lines = type === "LineString" ? [coordinates] : type === "MultiLineString" && Array.isArray(coordinates) ? coordinates : [];
  return lines
    .map((line) =>
      (Array.isArray(line) ? line : []).flatMap((raw) => {
        const [lon, lat] = Array.isArray(raw) ? [number(raw[0]), number(raw[1])] : [null, null];
        return lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180 ? [] : [{ lat, lon }];
      }),
    )
    .filter((line) => line.length > 1);
}

const features = (json: unknown): Array<Record<string, unknown>> | null => {
  const list = object(json).features;
  return Array.isArray(list) ? list.map(object) : null;
};
const day = (value: unknown) => {
  const iso = typeof value === "string" ? value.slice(0, 10) : "";
  return isDay(iso) ? iso : null;
};

type Sheet = RouteDetails & { cut: boolean; gaps: boolean };

function summary(key: OfficialKey, id: number, name: string, lines: Position[][], extra: Partial<RouteSummary> = {}): RouteSummary {
  return {
    source: "off", id, name, activities: ["hiking"], grades: [], heightDiffUp: null, elevationMax: null, hasGeometry: true,
    bbox: lines.length ? boxOf(lines) : null, at: null, publisher: OFFICIAL[key].label, ...extra,
  };
}

function sheet(base: RouteSummary, segments: Position[][], modified: string | null, extra: Partial<Sheet> = {}): Sheet {
  const set = setOf(base.id);
  const pageUrl = officialPageUrl(base.id);
  const chain = chainLines(segments);
  return {
    ...base,
    hasGeometry: segments.length > 0,
    bbox: segments.length ? boxOf(segments) : null,
    modified,
    pageUrl,
    // Le nom porte l'attribution exigée : il suit le tracé jusque dans le GPX.
    licence: { name: `${set.attribution(base.id)} (${set.licence.name})`, url: set.licence.url, attributionUrl: pageUrl },
    links: [],
    segments: chain.segments,
    cut: false,
    gaps: chain.gaps,
    ...(chain.unordered ? { unordered: true } : {}),
    ...(set.dateNote ? { note: set.dateNote } : {}),
    ...extra,
  };
}

/** `null` : fiche à écarter, sans nom, hors des parcs gardés, ou venue d'un tiers que la licence des parcs ne couvre pas. */
function pacaFeature(feature: Record<string, unknown>): Sheet | null {
  const properties = object(feature.properties);
  const park = PACA_PARKS.findIndex((known) => known.name === properties.name);
  const name = text(properties.name_fr);
  const number_ = number(properties.id);
  if (park < 0 || !name || text(properties.source) || text(properties.practice) !== "À pied" || number_ === null || !Number.isInteger(number_) || number_ <= 0) return null;
  const lines = readLines(feature.geometry);
  const length = number(properties.length);
  const difficulty = text(properties.difficulty);
  const base = summary("paca", SPAN + (park + 1) * 1_000_000 + (number_ % 1_000_000), name, lines, {
    grades: difficulty ? [{ value: difficulty, scale: "niveau de randonnée selon le parc" }] : [],
    ...(length && length > 0 ? { lengthM: length, lengthFrom: "source" as const } : {}),
  });
  const advice = cleanHtml(typeof properties.advice_fr === "string" ? properties.advice_fr : "");
  const modified = day(properties.date_update);
  return sheet({ ...base, modified }, lines, modified, advice ? { advice } : {});
}

/** La part d'une fiche qui va dans la liste. */
const asSummary = (route: Sheet): RouteSummary => ({
  source: route.source, id: route.id, name: route.name, activities: route.activities, grades: route.grades, heightDiffUp: null,
  hasGeometry: route.hasGeometry, bbox: route.bbox, at: null, publisher: route.publisher, modified: route.modified, elevationMax: route.elevationMax, lengthM: route.lengthM, lengthFrom: route.lengthFrom,
});

/** `null` : réponse illisible, à ne pas confondre avec une zone sans itinéraire. */
export function parsePacaList(json: unknown): RouteSummary[] | null {
  return features(json)?.flatMap((feature) => {
    const route = pacaFeature(feature);
    return route ? [asSummary(route)] : [];
  }) ?? null;
}

export function parsePacaRoute(json: unknown): Sheet | null {
  const [feature] = features(json) ?? [];
  return feature ? pacaFeature(feature) : null;
}

/** La demande de fiche filtre sur le parc et le numéro d'origine, lus dans le numéro d'AlpiSafe. */
export function pacaKeyOf(id: number): { park: string; number: number } | null {
  if (officialKeyOf(id) !== "paca") return null;
  const park = PACA_PARKS[Math.floor((id % SPAN) / 1_000_000) - 1];
  return park ? { park: park.name, number: id % 1_000_000 } : null;
}

/** Le jeu mêle aussi des itinéraires équestres et à vélo (RPE, RPV, CR…) : seuls les GR et les PR sont des randonnées à pied. */
const onFoot = (type: unknown) => typeof type === "string" && /^(GR|PR)\b/.test(type);

/** Résultat d'un regroupement par nom et par type : un itinéraire par nom, sans position. */
export function groupHgRecords(json: unknown, modified: string | null = null): RouteSummary[] | null {
  const results = object(json).results;
  if (!Array.isArray(results)) return null;
  const names = new Set(results.map(object).flatMap((row) => (onFoot(row.type_itineraire) ? (text(row.nom_itineraire) ?? []) : [])));
  return [...names].sort((a, b) => a.localeCompare(b, "fr")).map((name) => summary("hg", officialId("hg", name), name, [], { modified: day(modified) }));
}

/** Les tronçons d'un même nom, les géométries répétées (dans un sens ou dans l'autre) retirées. */
export function parseHgRoute(json: unknown, name: string, modified: string | null): Sheet | null {
  const found = features(json);
  if (!found) return null;
  const seen = new Set<string>();
  const lines = found
    .filter((feature) => text(object(feature.properties).nom_itineraire) === name && onFoot(object(feature.properties).type_itineraire))
    .flatMap((feature) => readLines(feature.geometry))
    .filter((line) => {
      const forward = JSON.stringify(line);
      if (seen.has(forward) || seen.has(JSON.stringify([...line].reverse()))) return false;
      seen.add(forward);
      return true;
    });
  if (!lines.length) return null;
  return sheet(summary("hg", officialId("hg", name), name, lines, { modified: day(modified) }), lines, day(modified));
}

const NAFARMENDI = "senderos.nafarmendi.org";

function navarreFeature(feature: Record<string, unknown>): Sheet | null {
  const properties = object(feature.properties);
  const name = text(properties.TRAMO);
  const lines = readLines(feature.geometry);
  if (!name || !lines.length) return null;
  const length = number(properties.GEOM_LONG);
  const [, d, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(properties.BEGINLIFE)) ?? [];
  const modified = day(`${year}-${month}-${d}`);
  // Altitude maximale annoncée par la source, en mètres.
  const top = number(properties.ALTITUDMAX);
  const base = summary("nav", officialId("nav", name), name, lines, {
    modified,
    ...(length && length > 0 ? { lengthM: length, lengthFrom: "source" as const } : {}),
    ...(top !== null && top > 0 && top < 9000 ? { elevationMax: Math.round(top) } : {}),
  });
  const url = String(properties.URL ?? "").replace(/^http:/, "https:");
  const links = URL.canParse(url) && new URL(url).host === NAFARMENDI ? [{ label: `Fiche de l’étape sur ${NAFARMENDI}`, url }] : [];
  return sheet(base, lines, modified, { links });
}

export function parseNavarre(json: unknown): Sheet[] | null {
  return features(json)?.flatMap((feature) => navarreFeature(feature) ?? []) ?? null;
}

export const navarreSummaries = (routes: Sheet[], zone: Bounds): RouteSummary[] =>
  routes.filter((route) => route.segments.some((line) => line.some((p) => p.lon >= zone[0] && p.lon <= zone[2] && p.lat >= zone[1] && p.lat <= zone[3]))).map(asSummary);
