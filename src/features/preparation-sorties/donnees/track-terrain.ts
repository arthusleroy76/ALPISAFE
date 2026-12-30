/**
 * La lecture du terrain d'une trace, à la demande. Ce qui part : les numéros des tuiles de relief, un rectangle arrondi
 * vers l'IGN, les bulletins demandés au relais d'AlpiSafe. Jamais la trace. Chaque source échoue seule.
 */
import { metersPerPixel } from "@/features/carte/relief/aspect";
import { SAMPLE_ZOOM, TILE_SIZE } from "@/features/carte/relief/dem";
import { loadTiles, readTileInBrowser } from "@/features/carte/relief/terrain-sampler";
import type { GlacierData, InventoryId } from "@/features/climat-glaciers/glacier-changes";
import { READERS } from "@/features/climat-glaciers/useGlaciers";
import { fetchAinevaBulletin, fetchAranBulletin, fetchBulletin, fetchEuregioBulletin } from "@/features/meteo-avalanches/avalanches/donnees/avalanche";
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { fetchBra } from "@/features/meteo-avalanches/avalanches/donnees/bra";
import type { AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { ainevaSourceName, ARAN_SOURCE_NAME } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import { braAsBulletin } from "@/features/meteo-avalanches/avalanches/logique/bra-bulletin";
import { bulletinState, inside, type Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import { bulletinFor, crossTrack, terrainAt, type BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { frenchMassifAt } from "@/features/meteo-avalanches/avalanches/donnees/italy-aran-crossing";
import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";
import { localZones, traceZones, type Branched, type MassifRead } from "@/features/preparation-sorties/donnees/bulletin-zones";
import type { ZoneEntry } from "@/features/preparation-sorties/logique/parcours/zones";
import { findAreas } from "@/features/preparation-sorties/donnees/elsewhere-contour";
import type { BulletinService } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { LIST_KEPT, STEEP_KEPT, type BulletinPart, type GlacierSourceId, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import {
  glacierCrossings, glaciersUrl, GLACIER_PAGE, markedSpans, parseIgnGlaciers, sampleTrack, steepPortions, terrainCoverage, terrainStep,
  type GlacierShape, type LatLon, type SampleAt, type TrackPoint,
} from "@/features/preparation-sorties/logique/sortie/track-terrain";
import type { ParsedGpx } from "@/shared/gpx/types";
import { providers } from "@/shared/providers";
import { haversineM } from "@/shared/trace/stats";

/** Au-delà, la réponse de l'IGN est dite tronquée. */
const MAX_PAGES = 5;
/** Les zones et les massifs sont cherchés tous les 250 m environ : leurs limites ne sont pas plus précises. */
const COARSE_M = 250;
const SLF = "SLF (Suisse)";
const EUREGIO = "Euregio (Tyrol, Haut-Adige, Trentin) et Carinthie";
const FRANCE = "Météo-France";
const AINEVA = "AINEVA";
const ARAN = "Val d’Aran";

/** Un bulletin français avec le contour de son massif ; `null` : massif demandé sans réponse. */

export type TerrainDeps = {
  /** `null` : trace trop étendue, rien n'est demandé. */
  tiles: (points: LatLon[]) => Promise<SampleAt | null>;
  zones: (points: Array<{ lat: number; lng: number }>) => Promise<string[][] | null>;
  fetcher: (url: string, init?: RequestInit) => Promise<Response>;
  inventory: (id: InventoryId) => Promise<GlacierShape[]>;
  bulletins: {
    slf: () => Promise<BulletinAnswer>; euregio: () => Promise<BulletinAnswer>; massifs: (points: LatLon[]) => Promise<MassifRead[]>;
    /** Absents : le service n'est pas branché, et ne fait pas une zone. */
    aineva?: (region: AinevaRegion) => Promise<BulletinAnswer>;
    aran?: () => Promise<BulletinAnswer>;
    /** Services coupés parmi ceux qui ont toujours une réponse. */
    off?: BulletinService[];
  };
  now: () => number;
};

const shapesOf = (data: GlacierData): GlacierShape[] =>
  data.new.map(({ id, name, geometry }) => ({
    key: id, name, year: data.inventory.newYear, source: data.inventory.id,
    polygons: geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates,
  }));

/** Le massif de chaque point, cherché sur l'appareil ; seuls les numéros de massif partent. */
async function frenchBulletins(points: LatLon[]): Promise<MassifRead[]> {
  const { default: contours } = await import("@/features/meteo-avalanches/avalanches/donnees/bra-massifs.json");
  const massifs = contours.massifs as MassifContour[];
  const ids = [...new Set(points.flatMap((point) => massifAt(massifs, { lat: point.lat, lng: point.lon }) ?? []))];
  const read = await Promise.all(ids.map(async (id): Promise<MassifRead | undefined> => {
    const answer = await fetchBra(id);
    if (answer.status === "failed") return { failedId: id };
    return answer.status === "ok" ? { ...braAsBulletin(answer.bulletin), rings: massifs.find((massif) => massif.id === id)!.polygons, bra: answer.bulletin } : undefined;
  }));
  return read.filter((item): item is MassifRead => item !== undefined);
}

export function browserDeps(braAvailable: boolean): TerrainDeps {
  const none = async (): Promise<BulletinAnswer> => ({ status: "ok", bulletins: [], receivedAt: Date.now() });
  return {
    tiles: async (points) => (await loadTiles(points, providers.terrain, readTileInBrowser))?.sampleAt ?? null,
    zones: findAreas,
    fetcher: (url, init) => fetch(url, init),
    inventory: async (id) => shapesOf(await READERS[id]()),
    bulletins: {
      slf: providers.avalanche.enabled ? fetchBulletin : none,
      euregio: providers.euregio.enabled ? fetchEuregioBulletin : none,
      massifs: (points) => (braAvailable ? frenchBulletins(points) : Promise.resolve([])),
      aineva: providers.aineva.enabled ? fetchAinevaBulletin : undefined,
      aran: providers.aran.enabled ? fetchAranBulletin : undefined,
      off: [...(providers.avalanche.enabled ? [] : ["slf" as const]), ...(providers.euregio.enabled ? [] : ["euregio" as const]), ...(braAvailable ? [] : ["france" as const])],
    },
    now: () => Date.now(),
  };
}

async function ignShapes(url: string, points: LatLon[], fetcher: TerrainDeps["fetcher"]): Promise<{ shapes: GlacierShape[]; truncated: boolean }> {
  const shapes: GlacierShape[] = [];
  let received = 0;
  for (let page = 0; page < MAX_PAGES; page++) {
    const response = await fetcher(glaciersUrl(url, points, received), { signal: AbortSignal.timeout(30_000) });
    const read = response.ok ? parseIgnGlaciers(await response.json()) : null;
    if (!read) throw new Error("Réponse de l'IGN illisible");
    shapes.push(...read.shapes);
    received += read.returned;
    const more = read.matched === null ? read.returned >= GLACIER_PAGE : received < read.matched;
    if (!more || read.returned === 0) return { shapes, truncated: more };
  }
  return { shapes, truncated: true };
}

/** Les points de la trace qu'aucun bulletin valable, avec une orientation à croiser et un relief lu, ne couvre. */
function uncomparedPoints(points: TrackPoint[], sources: BulletinSource[], sampleAt: SampleAt, at: number): boolean[] {
  return points.map((point) => {
    for (const source of sources) {
      const bulletin = bulletinFor(source, point, at);
      if (!bulletin) continue;
      return !bulletin.problems.some((problem) => problem.aspects.length > 0) || terrainAt(sampleAt, point) === null;
    }
    return true;
  });
}

const spanSum = (spans: Array<{ fromM: number; toM: number }>) => spans.reduce((sum, { fromM, toM }) => sum + toM - fromM, 0);

type Sampled = { points: TrackPoint[]; coarse: TrackPoint[]; stepM: number };

async function crossDay(
  segments: LatLon[][], { points, coarse, stepM }: Sampled, zones: Set<string>, sampleAt: SampleAt | null, { day, key, high }: { day: string; key: string; high: LatLon | null }, deps: TerrainDeps,
): Promise<{ part: BulletinPart; zones: ZoneEntry[] | null }> {
  const off = deps.bulletins.off ?? [];
  const branched: Branched = { slf: !off.includes("slf"), euregio: !off.includes("euregio"), france: !off.includes("france"), aineva: !!deps.bulletins.aineva, aran: !!deps.bulletins.aran };
  const locals = await localZones(high ? [...coarse, high] : coarse, branched).catch((error) => {
    console.warn("Contours des zones de bulletin non chargés", error);
    return null;
  });
  const has = (service: BulletinService) => !!locals?.some((local) => local?.service === service);
  const ask = (wanted: boolean, call: () => Promise<BulletinAnswer>) => (wanted ? call().catch(() => ({ status: "failed" as const })) : null);
  const regions = [...new Set(locals?.flatMap((local) => (local?.service === "aineva" ? local.region : [])))];
  const [slf, euregio, massifs, aran, aineva] = await Promise.all([
    ask(zones.has("suisse") || has("slf"), deps.bulletins.slf),
    ask(["tyrol", "sud-tyrol", "trentin", "carinthie"].some((zone) => zones.has(zone)) || has("euregio"), deps.bulletins.euregio),
    zones.has("france") || has("france") ? deps.bulletins.massifs(coarse).catch((): MassifRead[] => [null]) : Promise.resolve<MassifRead[]>([]),
    ask(has("aran"), () => deps.bulletins.aran!()),
    Promise.all(regions.map(async (region) => [region, await ask(true, () => deps.bulletins.aineva!(region))] as const)),
  ]);
  const silent = [
    slf?.status === "failed" && SLF,
    euregio?.status === "failed" && EUREGIO,
    massifs.some((item) => item === null || "failedId" in item) && FRANCE,
    aineva.some(([, answer]) => answer?.status === "failed") && AINEVA,
    aran?.status === "failed" && ARAN,
  ].filter((name) => typeof name === "string");
  // AINEVA et le Val d'Aran après la France, et jamais sur un point d'un massif français.
  const south: Array<[string, BulletinAnswer | null]> = [
    ...aineva.map(([region, answer]): [string, BulletinAnswer | null] => [ainevaSourceName(region), answer]),
    [ARAN_SOURCE_NAME, aran],
  ];
  const skip = south.some(([, answer]) => answer?.status === "ok") ? await frenchMassifAt() : undefined;
  const sources: BulletinSource[] = [
    { name: SLF, bulletins: slf?.status === "ok" ? slf.bulletins : [] },
    { name: EUREGIO, bulletins: euregio?.status === "ok" ? euregio.bulletins : [] },
    { name: FRANCE, bulletins: massifs.filter((item): item is Bulletin => item !== null && "id" in item) },
    ...south.flatMap(([name, answer]) => (answer?.status === "ok" ? [{ name, bulletins: answer.bulletins, skip }] : [])),
  ];
  // Midi à Paris le jour de la sortie : les bulletins valent d'une fin d'après-midi à la suivante.
  const at = zonedTime(day, "12:00", 0, "Europe/Paris")! * 1000;
  const outside = sources.flatMap(({ name, bulletins }) =>
    bulletins
      .filter((bulletin) => bulletinState(bulletin, at) !== "valable")
      .filter((bulletin) => bulletin.rings.some(([outline]) => coarse.some((point) => inside(outline, { lat: point.lat, lng: point.lon }))))
      .map(({ validFrom, validTo }) => ({ source: name, validFrom, validTo })));
  const read = sampleAt ?? (() => null);
  const result = crossTrack(segments, read, sources, at);
  const used = "used" in result ? result.used.map(({ id, source, regions, publishedAt }) => {
    const { validFrom, validTo } = sources.find((item) => item.name === source)!.bulletins.find((bulletin) => bulletin.id === id)!;
    return { source, regions, publishedAt, validFrom, validTo };
  }) : [];
  const end = Math.round(points.at(-1)?.atM ?? 0);
  // Même écriture que les autres portions : un demi-pas de chaque côté.
  const portions = result.status === "ok"
    ? result.portions.map(({ fromM, toM, problems }) => ({ fromM: Math.round(Math.max(0, fromM - stepM / 2)), toM: Math.round(Math.min(end, toM + stepM / 2)), problems }))
    : [];
  const uncompared = markedSpans(points, uncomparedPoints(points, sources, read, at), stepM);
  const traced = locals
    ? traceZones(coarse, locals, high, { slf, euregio, aran, aineva: Object.fromEntries(aineva), massifs }, { track: key, day, at, now: deps.now() })
    : null;
  const part: BulletinPart = {
    ...(traced && { area: traced.area }),
    day,
    status: result.status,
    used,
    portions: portions.slice(0, LIST_KEPT),
    portionsTotal: portions.length,
    uncompared: uncompared.slice(0, LIST_KEPT),
    uncomparedM: spanSum(uncompared),
    uncomparedTotal: uncompared.length,
    outside: outside.filter((item, i) => outside.findIndex((other) => other.source === item.source && other.validFrom === item.validFrom && other.validTo === item.validTo) === i),
    silent,
    altitudeMissing: result.status === "ok" && result.altitudeMissing,
    treeline: result.status === "ok" && result.treelineHit,
  };
  return { part, zones: traced?.zones ?? null };
}

/** Le point le plus haut : d'après les altitudes du fichier, sinon d'après le relief lu. */
function highestPoint(gpx: ParsedGpx, points: TrackPoint[], sampleAt: SampleAt | null): LatLon | null {
  const filed = gpx.segments.flatMap((segment) => segment.points).filter((point) => point.ele !== null);
  const heights = filed.length ? filed.map((point) => ({ point, ele: point.ele! })) : points.map((point) => ({ point, ele: sampleAt?.(point) ?? null }));
  let best: { point: LatLon; ele: number } | null = null;
  for (const { point, ele } of heights) if (ele !== null && (!best || ele > best.ele)) best = { point, ele };
  return best && { lat: best.point.lat, lon: best.point.lon };
}

/** Des points tous les 250 m dans chaque segment, début et fin compris. */
function coarsePoints(points: TrackPoint[]): TrackPoint[] {
  let last: TrackPoint | null = null;
  return points.filter((point, i) => {
    const keep = !last || last.segment !== point.segment || point.atM - last.atM >= COARSE_M || points[i + 1]?.segment !== point.segment;
    if (keep) last = point;
    return keep;
  });
}

/** `zones` : à ranger à part avec la sortie (`withZones`) ; `null` sans jour choisi ou sans contours. */
export type TerrainRead = TrackTerrain & { zones: ZoneEntry[] | null };

/** `key` : empreinte du fichier lu. `day` : vide quand aucun jour n'est choisi. */
export async function readTrackTerrain(
  gpx: ParsedGpx,
  { key, day, ign }: { key: string; day: string; ign: { enabled: boolean; url: string } },
  deps: TerrainDeps,
): Promise<TerrainRead> {
  const readAt = deps.now();
  const lines = gpx.segments.map((segment) => segment.points.map(({ lat, lon }) => ({ lat, lon }))).filter((line) => line.length > 1);
  const total = lines.reduce((sum, line) => sum + line.slice(1).reduce((m, point, i) => m + haversineM(line[i], point), 0), 0);
  const stepM = terrainStep(total);
  const points = sampleTrack(lines, stepM);
  const coarse = coarsePoints(points);

  const [relief, areas] = await Promise.all([
    deps.tiles(points).catch(() => undefined),
    deps.zones(coarse.map(({ lat, lon }) => ({ lat, lng: lon }))).catch(() => null),
  ]);
  // Les zones du point grossier le plus proche, toujours dans le même segment.
  let near = 0;
  const nearest = points.map((point) => {
    while (coarse[near].segment < point.segment) near++;
    while (coarse[near + 1]?.segment === point.segment && Math.abs(coarse[near + 1].atM - point.atM) <= Math.abs(coarse[near].atM - point.atM)) near++;
    return areas?.[near] ?? [];
  });
  const { sources, uncovered, border } = terrainCoverage(points, (i) => nearest[i], stepM);

  const failed: GlacierSourceId[] = [];
  let truncated = false;
  const shapes = (await Promise.all(sources.map(async (id): Promise<GlacierShape[]> => {
    try {
      if (id !== "ign") return await deps.inventory(id);
      if (!ign.enabled) throw new Error("IGN coupé");
      const read = await ignShapes(ign.url, points, deps.fetcher);
      truncated = read.truncated;
      return read.shapes;
    } catch (error) {
      console.warn("Contours de glacier non lus", id, error);
      failed.push(id);
      return [];
    }
  }))).flat();

  const read = relief ? steepPortions(points, relief, stepM) : null;
  const length = points.at(-1)?.atM ?? 0;
  const slopes: TrackTerrain["slopes"] = !read || read.unreadM >= Math.floor(length)
    ? { status: relief === null ? "too-wide" : "failed" }
    : {
        status: "ok",
        stepM,
        resolutionM: Math.round(metersPerPixel(points[0].lat, Math.min(SAMPLE_ZOOM, providers.terrain.maxzoom), TILE_SIZE)),
        unreadM: read.unreadM,
        steepM: read.steepM,
        total: read.portions.length,
        // Les plus raides d'abord pour la coupe, puis remises dans l'ordre de la trace.
        portions: [...read.portions].sort((a, b) => b.maxSlope - a.maxSlope).slice(0, STEEP_KEPT).sort((a, b) => a.fromM - b.fromM),
      };

  const crossed = glacierCrossings(points, shapes, stepM);
  const crossing = day
    ? await crossDay(lines.map((line) => sampleTrack([line], stepM)), { points, coarse, stepM }, new Set(areas?.flat()), relief ?? null, { day, key, high: highestPoint(gpx, points, relief ?? null) }, deps)
    : null;
  return {
    track: key,
    readAt,
    slopes,
    glaciers: {
      asked: sources, failed, truncated, border,
      uncovered: uncovered.slice(0, LIST_KEPT), uncoveredM: spanSum(uncovered), uncoveredTotal: uncovered.length,
      crossed: crossed.slice(0, LIST_KEPT), crossedTotal: crossed.length,
    },
    bulletin: crossing?.part ?? null,
    zones: crossing?.zones ?? null,
  };
}
