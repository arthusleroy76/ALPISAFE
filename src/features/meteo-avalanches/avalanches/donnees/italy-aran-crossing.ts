/**
 * Les bulletins AINEVA et du Val d'Aran à croiser avec une trace. Chargé au clic : les contours ne pèsent pas sur la
 * carte, la trace reste sur l'appareil, seul le numéro d'une région AINEVA part.
 */
import type { ShownBulletins } from "@/features/meteo-avalanches/avalanches/composants/useAvalanche";
import { AINEVA_REGION_IDS, ainevaSourceName, ARAN_SOURCE_NAME, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import type { BulletinSource } from "@/features/meteo-avalanches/avalanches/logique/crossing";
import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { localZones } from "@/features/preparation-sorties/donnees/bulletin-zones";
import { sampleTrack } from "@/features/preparation-sorties/logique/sortie/track-terrain";
import type { ParsedGpx } from "@/shared/gpx/types";
import { mayBeItalyOrAran } from "./italy-aran-at";

/** Les limites des zones ne sont pas plus précises. */
const STEP_M = 250;

/** `region` `null` : Val d'Aran. */
type Ask = (region: AinevaRegion | null) => Promise<ShownBulletins | null>;

/** Vrai pour un point d'un massif français : ni AINEVA ni le Val d'Aran n'y sont croisés. Contours chargés à la demande. */
export async function frenchMassifAt() {
  const { default: contours } = await import("./bra-massifs.json");
  // Boîte de chaque massif d'abord : une trace a des milliers de points, les contours sont détaillés.
  const boxed = (contours.massifs as MassifContour[]).map((massif) => {
    const corners = massif.polygons.flatMap(([outline]) => outline);
    const [lngs, lats] = [corners.map(([lng]) => lng), corners.map(([, lat]) => lat)];
    return { massif, west: Math.min(...lngs), east: Math.max(...lngs), south: Math.min(...lats), north: Math.max(...lats) };
  });
  return ({ lat, lon }: { lat: number; lon: number }) => {
    const near = boxed.filter(({ west, east, south, north }) => lon >= west && lon <= east && lat >= south && lat <= north).map(({ massif }) => massif);
    return massifAt(near, { lat, lng: lon }) !== null;
  };
}

export async function loadItalyAranSources(gpx: ParsedGpx, ask: Ask, enabled: { aineva: boolean; aran: boolean }) {
  const found = { sources: [] as BulletinSource[], read: [] as string[], silent: [] as string[] };
  if (!enabled.aineva && !enabled.aran) return found;
  const points = sampleTrack(gpx.segments.map((segment) => segment.points.map(({ lat, lon }) => ({ lat, lon }))), STEP_M);
  if (!points.some(({ lat, lon }) => mayBeItalyOrAran({ lat, lng: lon }))) return found;
  let locals: Awaited<ReturnType<typeof localZones>>;
  let skip: BulletinSource["skip"];
  try {
    // `france` : un point d'un massif français reste français.
    locals = await localZones(points, { slf: false, euregio: false, france: true, ...enabled });
    skip = await frenchMassifAt();
  } catch (error) {
    console.warn("Contours d'AINEVA et du Val d'Aran non chargés", error);
    return { ...found, silent: ["AINEVA et Val d’Aran (contours des zones non chargés)"] };
  }
  const crossed = new Set(locals.map((local) => (local?.service === "aineva" ? local.region : local?.service === "aran" ? "aran" : null)));
  const answers = await Promise.all(
    [...AINEVA_REGION_IDS, "aran" as const].filter((region) => crossed.has(region)).map(async (region) => ({
      name: region === "aran" ? ARAN_SOURCE_NAME : ainevaSourceName(region),
      answer: await ask(region === "aran" ? null : region),
    })),
  );
  for (const { name, answer } of answers) {
    if (!answer) found.silent.push(name);
    else {
      found.read.push(name);
      found.sources.push({ name, bulletins: answer.bulletins, skip });
    }
  }
  return found;
}
