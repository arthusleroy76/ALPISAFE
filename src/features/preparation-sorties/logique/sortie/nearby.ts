/**
 * Accès, routes et zones dans la synthèse : où en est chaque recherche, sans l'ouvrir.
 * Jamais un nombre de résultats ni « rien à signaler » : une liste vide se lirait comme un feu vert.
 * Une réponse faite pour un autre départ ou un autre tracé ne compte pas, comme dans les blocs eux-mêmes.
 */
import type { Search } from "@/features/parkings/composants/useParkings";
import type { ParkingList } from "@/features/parkings/donnees/parkings";
import type { StopList } from "@/features/parkings/donnees/stops";
import type { RoadSearch } from "@/features/routes-et-cols/composants/useRoads";
import { fileAge, sectorsFor, type LatLng } from "@/features/routes-et-cols/logique/events";
import type { ZoneSearch } from "@/features/zones-protegees/composants/useZones";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import { AREA_BOUNDS, ES_READ, SOURCE_IDS, areaOf, overlaps, traceBounds, type Area, type Bounds } from "@/features/zones-protegees/logique/zones";
import { synthesisTexts } from "@/shared/i18n/synthesis";

export type AskState = keyof typeof synthesisTexts.nearby.state;
export type Rubric = { state: AskState; summary: string };

const t = synthesisTexts.nearby;
const moment = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const rubric = (state: AskState, at?: number): Rubric => ({ state, summary: t.summary[state](at === undefined ? "" : moment.format(at)) });

const elsewhere = (from: LatLng, start: LatLng) => from.lat !== start.lat || from.lng !== start.lng;

function parkingPart(search: Search<ParkingList> | Search<StopList>, start: LatLng): Rubric {
  if (search.step === "idle" || elsewhere(search.from, start)) return rubric("not-asked");
  if (search.step === "found") return rubric("answered", search.askedAt);
  return rubric(search.step === "asking" ? "asking" : "failed");
}

/** Deux demandes distinctes : chacune est dite, et la rubrique n'est « répondue » que si les deux le sont. */
export function parkingsRubric(parkings: Search<ParkingList>, stops: Search<StopList>, start: LatLng): Rubric {
  const parts = [parkingPart(parkings, start), parkingPart(stops, start)];
  const states = parts.map((part) => part.state);
  const state: AskState =
    states.includes("asking") ? "asking"
    : states.every((one) => one === "not-asked") ? "not-asked"
    : states.every((one) => one === "answered") ? "answered"
    : states.includes("answered") ? "partial" : "failed";
  return { state, summary: state === "not-asked" ? parts[0].summary : t.both(parts[0].summary, parts[1].summary) };
}

type Territory = keyof typeof t.territory;

/** Communautés lues par le fichier espagnol (le Val d’Aran est en Catalogne), et leurs voisines qui ne le sont pas. */
const SPANISH = ["navarre", "aragon", "catalogne"];
const NOT_READ = ["pays-basque", "rioja"];

/**
 * Vrai si chaque pays du point (et ceux à moins de 2 km) est lu. Vorarlberg, Tyrol du Sud et Pyrénées espagnoles
 * ne valent pas leur pays entier ; `inPyrenees` : tout le tracé tient dans l’emprise du fichier espagnol.
 */
function covered(areas: string[], read: Territory[], inPyrenees = false) {
  const reads: Record<string, boolean> = {
    france: read.includes("france"), suisse: read.includes("suisse"),
    italie: read.includes("sud-tyrol") && areas.includes("sud-tyrol"),
    autriche: read.includes("vorarlberg") && areas.includes("vorarlberg"),
    espagne: inPyrenees && read.includes("pyrenees-es") && areas.some((area) => SPANISH.includes(area)) && !areas.some((area) => NOT_READ.includes(area)),
    andorre: false,
  };
  const countries = areas.filter((area) => area in reads);
  return countries.length > 0 && countries.every((country) => reads[country]);
}

type Read = {
  answered: number; failed: number;
  /** Une partie de ce qui devait être lu manque : source coupée, liste coupée, zone non affichée. */
  missing: boolean;
  at: number; old?: boolean;
  territories: Territory[]; labels: string[];
  /** Les zones administratives de chaque point regardé ; `null` tant que les limites ne sont pas lues. */
  points: string[][] | null;
  inPyrenees?: boolean;
};

/** « réponse le … » seulement si tout ce qui devait être lu l'a été. */
function fromSources({ answered, failed, missing, at, old, territories, labels, points, inPyrenees }: Read): Rubric {
  if (answered === 0) return rubric(failed === 0 ? "no-source" : "failed");
  const outside = points !== null && !points.every((areas) => covered(areas, territories, inPyrenees));
  const whole = failed === 0 && !missing && !outside && points !== null;
  // Hors du territoire seul, la phrase nomme ce qui a été lu plutôt que de dire « partielle ».
  const sentence = rubric(failed === 0 && !missing && points !== null ? "answered" : "partial", at).summary;
  return { state: whole ? "answered" : "partial", summary: [sentence, old && t.oldFile, outside && t.only(labels)].filter(Boolean).join(", ") };
}

export function roadsRubric(search: RoadSearch, start: LatLng, now: number, startAreas: string[] | null): Rubric {
  const sectors = sectorsFor(start);
  if (!sectors.france && !sectors.bolzano && !sectors.navarre && !sectors.osm) return rubric("no-source");
  if (search.step === "idle" || elsewhere(search.from, start)) return rubric("not-asked");
  if (search.step !== "found") return rubric(search.step);
  const { bison, ign, bolzano, navarre, osm } = search.roads;
  const age = bison?.status === "ok" ? fileAge(bison.publishedAt, Math.max(now, search.askedAt)) : null;
  // Un fichier de Bison Futé trop ancien n'est pas affiché : ce n'est pas une réponse.
  const french = [age === "hidden" ? "failed" : bison?.status, ign?.status];
  const statuses = [...french, bolzano?.status, navarre?.status, osm?.status];
  const territories: Territory[] = [];
  const labels: string[] = [];
  if (french.includes("ok")) {
    territories.push("france");
    labels.push(t.territory.france);
  }
  if (bolzano?.status === "ok") {
    territories.push("sud-tyrol");
    labels.push(t.bolzanoRoads);
  }
  // Ni la Navarre ni OpenStreetMap ne valent un pays entier : lus, mais jamais un territoire couvert.
  if (navarre?.status === "ok") labels.push(t.navarreRoads);
  if (osm?.status === "ok") labels.push(t.osmRoads);
  return fromSources({
    answered: statuses.filter((status) => status === "ok").length,
    failed: statuses.filter((status) => status === "failed").length,
    missing: (sectors.france && (!bison || !ign)) || (sectors.bolzano && !bolzano) || (sectors.navarre && !navarre) || (sectors.osm && (!osm || sectors.osmPartial)) || (navarre?.status === "ok" && navarre.unlocated > 0) || (ign?.status === "ok" && ign.truncated),
    at: search.askedAt, old: age === "old", territories, labels, points: startAreas && [startAreas],
  });
}

const TERRITORY: Record<Area, Territory> = { fr: "france", ch: "suisse", at: "vorarlberg", it: "sud-tyrol", es: "pyrenees-es" };

const within = ([west, south, east, north]: Bounds, [w, s, e, n]: Bounds) => west >= w && south >= s && east <= e && north <= n;

export function zonesRubric(search: ZoneSearch, segments: Segments, trackAreas: string[][] | null): Rubric {
  if (search.step === "idle" || search.segments !== segments) return rubric("not-asked");
  if (search.step !== "found") return rubric(search.step);
  const answers = SOURCE_IDS.map((id) => ({ area: areaOf(id), ...search.answer[id] }));
  const box = traceBounds(segments);
  const territories = [...new Set(answers.filter((source) => source.status === "ok").map((source) => TERRITORY[source.area]))];
  const read = fromSources({
    answered: answers.filter((source) => source.status === "ok").length,
    failed: answers.filter((source) => source.status === "failed").length,
    missing: answers.some((source) => source.hidden || (source.status === "off" && !!box && overlaps(box, AREA_BOUNDS[source.area]))),
    at: search.askedAt, territories, labels: territories.map((territory) => t.territory[territory]), points: trackAreas,
    inPyrenees: !!box && within(box, ES_READ),
  });
  return read.state === "no-source" ? { state: "no-source", summary: t.noLayer } : read;
}
