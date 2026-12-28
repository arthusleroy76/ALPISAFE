/**
 * Sentiers publiés par des organismes publics : Chemins des Parcs (Région Sud), PDIPR de la Haute-Garonne, GR 11 de Navarre.
 * Chargé à la première recherche, jamais avec la page : les textes propres à chaque éditeur restent ici.
 * Ni balisage, ni état du sentier dans ces données.
 */
import { overlaps, type Bounds } from "@/features/zones-protegees/logique/zones";
import { haversineM } from "@/shared/trace/stats";
import { officialPageUrl, type OfficialKey } from "@/shared/validation/links";
import { boxOf, isDay, number, object, text, type Position } from "@/shared/validation/read";
import type { RouteDetails, RouteSummary } from "./c2c";

export type { OfficialKey };

const KEYS: OfficialKey[] = ["paca", "hg", "nav"];
/** Le numéro d'AlpiSafe porte la source dans sa centaine de millions. */
const SPAN = 100_000_000;
export const officialKeyOf = (id: number): OfficialKey | undefined => KEYS[Math.floor(id / SPAN) - 1];

/** Numéro stable tiré d'un nom (FNV-1a), pour les jeux qui n'en donnent pas. */
export function officialId(key: OfficialKey, name: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) hash = Math.imul(hash ^ name.charCodeAt(i), 0x01000193) >>> 0;
  return (KEYS.indexOf(key) + 1) * SPAN + (hash % SPAN);
}

/** Parcs de montagne du jeu, avec l'emprise de leurs tracés relevée le 28/12/2026, élargie de 0,05°. */
export const PACA_PARKS: Array<{ name: string; box: Bounds }> = [
  { name: "PNR Queyras", box: [6.43, 44.5, 7.08, 44.91] },
  { name: "PNR Verdon", box: [5.39, 43.47, 6.74, 44.15] },
  { name: "PNR Préalpes d'Azur", box: [6.62, 43.59, 7.22, 43.98] },
  { name: "PNR Baronnies provençales", box: [4.97, 44.11, 5.9, 44.57] },
];

export const OFFICIAL = {
  paca: {
    label: "Chemins des Parcs",
    licence: { name: "Licence Ouverte 2.0", url: "https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf" },
    boxes: PACA_PARKS.map((park) => park.box),
  },
  hg: {
    label: "PDIPR de la Haute-Garonne",
    licence: { name: "Licence Ouverte 2.0", url: "https://www.etalab.gouv.fr/wp-content/uploads/2017/04/ETALAB-Licence-Ouverte-v2.0.pdf" },
    /** Emprise des métadonnées du jeu. */
    boxes: [[0.49, 42.69, 2.05, 43.89]] as Bounds[],
  },
  nav: {
    label: "GR 11 en Navarre",
    licence: { name: "CC BY 4.0", url: "https://creativecommons.org/licenses/by/4.0/" },
    /** Emprise de la couche, lue dans son GetCapabilities. */
    boxes: [[-1.82, 42.83, -0.79, 43.4]] as Bounds[],
  },
} as const;

export const officialTouched = (zone: Bounds): OfficialKey[] => KEYS.filter((key) => OFFICIAL[key].boxes.some((box) => overlaps(zone, box)));

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", laquo: "«", raquo: "»",
  hellip: "…", ndash: "–", mdash: "—", deg: "°", euro: "€", oelig: "œ", OElig: "Œ", szlig: "ß",
  eacute: "é", egrave: "è", ecirc: "ê", euml: "ë", Eacute: "É", agrave: "à", acirc: "â", Agrave: "À", icirc: "î", iuml: "ï",
  ocirc: "ô", ouml: "ö", ugrave: "ù", ucirc: "û", uuml: "ü", ccedil: "ç", Ccedil: "Ç",
};

/** Texte HTML d'une source ramené à du texte simple : une ligne, sans balise. */
export function cleanHtml(html: string): string {
  return html
    .replace(/<(br|\/p|\/li)[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code: string) => {
      if (code[0] !== "#") return ENTITIES[code] ?? all;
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

const JOIN_M = 10;
const ends = (line: Position[]) => [line[0], line[line.length - 1]];
/** Un écart : une partie dont aucune extrémité ne touche une autre partie. */
const hasGaps = (lines: Position[][]) =>
  lines.length > 1 && lines.some((line, i) => !lines.some((other, j) => i !== j && ends(line).some((p) => ends(other).some((q) => haversineM(p, q) <= JOIN_M))));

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

function sheet(base: RouteSummary, attribution: string, segments: Position[][], modified: string | null, extra: Partial<Sheet> = {}): Sheet {
  const key = officialKeyOf(base.id)!;
  const { name, url } = OFFICIAL[key].licence;
  const pageUrl = officialPageUrl(base.id);
  return {
    ...base,
    hasGeometry: segments.length > 0,
    bbox: segments.length ? boxOf(segments) : null,
    modified,
    pageUrl,
    // Le nom porte l'attribution exigée : il suit le tracé jusque dans le GPX.
    licence: { name: `${attribution} (${name})`, url, attributionUrl: pageUrl },
    links: [],
    segments,
    cut: false,
    gaps: hasGaps(segments),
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
    grades: difficulty ? [{ value: difficulty, scale: "niveau indiqué par le parc" }] : [],
    ...(length && length > 0 ? { lengthM: length, lengthFrom: "source" as const } : {}),
  });
  const advice = cleanHtml(typeof properties.advice_fr === "string" ? properties.advice_fr : "");
  return sheet(base, `Parcs naturels régionaux de Provence-Alpes-Côte d'Azur, Chemins des Parcs, ${PACA_PARKS[park].name}`, lines, day(properties.date_update), advice ? { advice } : {});
}

/** La part d'une fiche qui va dans la liste. */
const asSummary = (route: Sheet): RouteSummary => ({
  source: route.source, id: route.id, name: route.name, activities: route.activities, grades: route.grades, heightDiffUp: null, elevationMax: null,
  hasGeometry: route.hasGeometry, bbox: route.bbox, at: null, publisher: route.publisher, lengthM: route.lengthM, lengthFrom: route.lengthFrom,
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

/** Résultat d'un regroupement par `nom_itineraire` : un itinéraire par nom, sans position. */
export function groupHgRecords(json: unknown): RouteSummary[] | null {
  const results = object(json).results;
  if (!Array.isArray(results)) return null;
  const names = new Set(results.flatMap((raw) => text(object(raw).nom_itineraire) ?? []));
  return [...names].sort((a, b) => a.localeCompare(b, "fr")).map((name) => summary("hg", officialId("hg", name), name, []));
}

/** Les tronçons d'un même nom, les géométries répétées (dans un sens ou dans l'autre) retirées. */
export function parseHgRoute(json: unknown, name: string, modified: string | null): Sheet | null {
  const found = features(json);
  if (!found) return null;
  const seen = new Set<string>();
  const lines = found
    .filter((feature) => text(object(feature.properties).nom_itineraire) === name)
    .flatMap((feature) => readLines(feature.geometry))
    .filter((line) => {
      const forward = JSON.stringify(line);
      if (seen.has(forward) || seen.has(JSON.stringify([...line].reverse()))) return false;
      seen.add(forward);
      return true;
    });
  if (!lines.length) return null;
  return sheet(
    summary("hg", officialId("hg", name), name, lines),
    "Conseil départemental de la Haute-Garonne, Direction de la transition écologique",
    lines,
    day(modified),
    { note: "La date est celle du dernier retraitement du jeu entier par le Département, pas d'une révision de cet itinéraire." },
  );
}

const NAFARMENDI = "senderos.nafarmendi.org";

function navarreFeature(feature: Record<string, unknown>): Sheet | null {
  const properties = object(feature.properties);
  const name = text(properties.TRAMO);
  const lines = readLines(feature.geometry);
  if (!name || !lines.length) return null;
  const length = number(properties.GEOM_LONG);
  const [, d, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(properties.BEGINLIFE)) ?? [];
  const base = summary("nav", officialId("nav", name), name, lines, length && length > 0 ? { lengthM: length, lengthFrom: "source" } : {});
  const url = String(properties.URL ?? "").replace(/^http:/, "https:");
  return sheet(
    base,
    "Fuente de los datos: SITNA – Gobierno de Navarra. Información geográfica propiedad del Gobierno de Navarra. Información proporcionada por la Federación Navarra de Deportes de Montaña y Escalada",
    lines,
    day(`${year}-${month}-${d}`),
    { links: URL.canParse(url) && new URL(url).host === NAFARMENDI ? [{ label: `Fiche de l’étape sur ${NAFARMENDI}`, url }] : [] },
  );
}

export function parseNavarre(json: unknown): Sheet[] | null {
  return features(json)?.flatMap((feature) => navarreFeature(feature) ?? []) ?? null;
}

export const navarreSummaries = (routes: Sheet[], zone: Bounds): RouteSummary[] =>
  routes.filter((route) => route.segments.some((line) => line.some((p) => p.lon >= zone[0] && p.lon <= zone[2] && p.lat >= zone[1] && p.lat <= zone[3]))).map(asSummary);
