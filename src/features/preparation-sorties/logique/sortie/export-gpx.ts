import { routeWarning } from "@/features/itineraires/logique/warning";
import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { modifiedLabel, sourceDay } from "@/features/itineraires/logique/routes";
import type { ParsedGpx, RouteOrigin, TrackPoint, TrackSegment } from "@/shared/gpx/types";
import { buildProfile } from "@/shared/trace/profile";
import { escapeMarkup } from "./markup";
import type { Checkpoint } from "./checkpoints";

const ROUTE_NOTE = "Points d’une route, reliés en ligne droite : ce n’est pas un chemin vérifié.";

/** Nom de fichier sans accents ni signes, que tous les appareils acceptent. */
export function fileSlug(title: string): string {
  const slug = title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "");
  return slug || "sortie";
}

const tag = (name: string, value: string | null) => (value ? `<${name}>${escapeMarkup(value)}</${name}>` : "");

function point(name: string, at: { lat: number; lon: number; ele: number | null }, inner = "") {
  const ele = at.ele === null ? "" : `<ele>${at.ele}</ele>`;
  return `<${name} lat="${at.lat}" lon="${at.lon}">${ele}${inner}</${name}>`;
}

/** L'altitude du fichier, à côté, quand celle du point vient du relief et en diffère. */
function fileElevation({ ele, fileEle }: TrackPoint) {
  if (fileEle === undefined || fileEle === ele) return "";
  return `<extensions><alpisafe:file${fileEle === null ? "" : ` ele="${fileEle}"`}/></extensions>`;
}

const trackPoints = (name: string, points: TrackPoint[]) => points.map((p) => point(name, p, tag("time", p.time) + fileElevation(p))).join("\n");

const RELIEF_NOTE = "Altitudes des points lues sur le modèle de relief, pas mesurées ; celles du fichier d’origine sont gardées à part.";
const RELIEF_MARK = '<alpisafe:altitudes source="relief"/>';

/** Les segments de même nom qui se suivent restent dans la même trace, coupures comprises. */
function tracks(segments: TrackSegment[]) {
  const groups: Array<{ name: string | null; segments: TrackSegment[] }> = [];
  for (const segment of segments) {
    const last = groups.at(-1);
    if (last && last.name === segment.name) last.segments.push(segment);
    else groups.push({ name: segment.name, segments: [segment] });
  }
  return groups.map((group) => `<trk>${tag("name", group.name)}\n${group.segments.map((s) => `<trkseg>\n${trackPoints("trkpt", s.points)}\n</trkseg>`).join("\n")}\n</trk>`);
}

export const ORIGIN_NAMESPACE = "https://alpisafe.fr/gpx/1";
const OSM_CONTRIBUTORS = "contributeurs OpenStreetMap";
const CONTRIBUTORS = { c2c: "contributeurs de camptocamp.org", osm: OSM_CONTRIBUTORS, "osm-way": OSM_CONTRIBUTORS, ch: "OFROU, canton, SuisseMobile" } as const;

/** Chaque valeur est du texte de contributeur : elle est protégée comme tout le reste. */
const attribute = (name: string, value: string | number | boolean) => `${name}="${escapeMarkup(String(value))}"`;

function originMetadata(name: string, origin: RouteOrigin, relief: boolean): string {
  const attributes = [
    attribute("source", origin.source), attribute("id", origin.id), attribute("name", origin.name),
    attribute("pageUrl", origin.pageUrl), attribute("licenceName", origin.licence.name),
    attribute("licenceUrl", origin.licence.url), attribute("attributionUrl", origin.licence.attributionUrl),
    ...(origin.modified ? [attribute("modified", origin.modified)] : []),
    attribute("copied", origin.copied), attribute("cut", origin.cut), attribute("gaps", origin.gaps),
    ...(origin.unordered ? [attribute("unordered", true)] : []),
  ].join(" ");
  const authors = origin.authors ?? [];
  const contributors = authors.map((name) => `<alpisafe:contributor ${attribute("name", name)}/>`).join("");
  // camptocamp demande de nommer chaque contributeur ; sans les noms, la page qui les liste.
  const day = sourceDay(origin.modified);
  const credit = origin.source === "off" ? [origin.licence.name, ...(day ? [modifiedLabel("off", origin.id, day)] : [])].join(". ") : origin.source !== "c2c" ? CONTRIBUTORS[origin.source]
    : authors.length > 0 ? `${authors.join(", ")} (${CONTRIBUTORS.c2c})` : "contributeurs : voir la page camptocamp";
  const grades = origin.grades.map((g) => `<alpisafe:grade ${attribute("scale", g.scale)} ${attribute("value", g.value)}/>`).join("");
  return [
    "<metadata>",
    tag("name", name),
    tag("desc", [routeWarning(origin.source), trackOrderNotice(origin.source, origin.unordered), relief && RELIEF_NOTE].filter(Boolean).join(" ")),
    // Ordre imposé par GPX 1.1 : name, desc, author, copyright, link, time.
    `<copyright ${attribute("author", credit)}><license>${escapeMarkup(origin.licence.url)}</license></copyright>`,
    `<link ${attribute("href", origin.pageUrl)}/>`,
    tag("time", `${origin.copied}T00:00:00Z`),
    `<extensions><alpisafe:origin ${attributes}>${grades}${contributors}</alpisafe:origin>${relief ? RELIEF_MARK : ""}</extensions>`,
    "</metadata>",
  ].join("");
}

/**
 * La trace affichée, ses repères d'origine et les points ajoutés, au format GPX 1.1. Rien n'est inventé :
 * pas d'altitude ni d'heure que le fichier n'avait pas.
 */
export function buildGpx({ name, gpx, checkpoints }: { name: string; gpx: ParsedGpx; checkpoints: Checkpoint[] }): string {
  const samples = buildProfile(gpx.segments);
  const added = checkpoints
    .filter((c) => c.origin === "ajout" && samples[c.index])
    .map((c) => ({ lat: samples[c.index].lat, lon: samples[c.index].lon, ele: samples[c.index].ele, name: c.name }));
  const routes = gpx.segments.filter((s) => s.source === "route");
  const relief = gpx.altitudes === "relief";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<gpx version="1.1" creator="AlpiSafe" xmlns="http://www.topografix.com/GPX/1/1"${gpx.origin || relief ? ` xmlns:alpisafe="${ORIGIN_NAMESPACE}"` : ""}>`,
    gpx.origin ? originMetadata(name, gpx.origin, relief)
      : `<metadata>${tag("name", name)}${relief ? `${tag("desc", RELIEF_NOTE)}<extensions>${RELIEF_MARK}</extensions>` : ""}</metadata>`,
    ...[...gpx.waypoints, ...added].map((w) => point("wpt", w, tag("name", w.name))),
    ...routes.map((s) => `<rte>${tag("name", s.name)}${tag("desc", ROUTE_NOTE)}\n${trackPoints("rtept", s.points)}\n</rte>`),
    ...tracks(gpx.segments.filter((s) => s.source === "track")),
    "</gpx>",
    "",
  ].join("\n");
}
