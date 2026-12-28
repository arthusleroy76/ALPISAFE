/**
 * Vigilance crues officielle (Vigicrues) des tronçons surveillés proches d'un point. Niveaux 1 à 4 : nomenclature Sandre 837,
 * champ `NivInfViCr` du format géographique (conception : `docs/superpowers/specs/2026-12-28-debits-hors-france-design.md`).
 */
import { distanceToLineKm, HYDRO_RADIUS_KM } from "./hydro";
import { record, type Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { zonedTime } from "@/features/meteo-avalanches/meteo/logique/passage";

export type VigilanceLevel = 1 | 2 | 3 | 4;
type Section = { code: string; name: string; level: VigilanceLevel | null; lines: number[][][] };
export type Bulletin = { publishedAt: number; sections: Section[] };
export type NearSection = Omit<Section, "lines"> & { distanceKm: number };
export type VigilanceAnswer =
  | { status: "ok"; publishedAt: number; sections: NearSection[]; radiusKm: number; receivedAt: number }
  | { status: "none"; publishedAt: number; radiusKm: number; receivedAt: number }
  | { status: "out" }
  | { status: "failed" };

export function parseVigicrues(raw: unknown): Bulletin | null {
  const file = record(raw);
  const published = typeof file?.DtHrInfoVigiCru === "string" ? Date.parse(file.DtHrInfoVigiCru) / 1000 : NaN;
  if (!Array.isArray(file?.features) || !Number.isFinite(published)) return null;
  const sections = file.features.flatMap((entry: unknown): Section[] => {
    const properties = record(record(entry)?.properties);
    const geometry = record(record(entry)?.geometry);
    const { CdEntCru: code, LbEntCru: name, NivInfViCr: level } = properties ?? {};
    if (typeof code !== "string" || typeof name !== "string" || geometry?.type !== "MultiLineString" || !Array.isArray(geometry.coordinates)) return [];
    return [{ code, name, level: level === 1 || level === 2 || level === 3 || level === 4 ? level : null, lines: geometry.coordinates as number[][][] }];
  });
  // Le flux couvre toute la France : sans aucun tronçon lisible, c'est son format qui a changé, pas une absence de tronçon.
  return sections.length ? { publishedAt: published, sections } : null;
}

/** Tous les tronçons dans le rayon, les plus proches d'abord : en couper un pourrait cacher le plus haut niveau. */
export function sectionsNear(point: Point, sections: Section[]): NearSection[] {
  return sections
    .map(({ lines, ...section }) => ({ ...section, distanceKm: Math.min(...lines.map((line) => distanceToLineKm(point, line))) }))
    .filter((section) => section.distanceKm <= HYDRO_RADIUS_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

const DAY_S = 24 * 3600;
/** Choix d'AlpiSafe : une publication est attendue à 10 h et à 16 h, avec une heure de marge de part et d'autre. */
const PUBLICATIONS = ["10:00", "16:00"];
const MARGIN_S = 3600;

export const parisDay = (seconds: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(seconds * 1000);

/** « expired » : plus de 24 h, fin de validité officielle. « old » : une publication attendue depuis n'est pas arrivée. */
export function bulletinAge(publishedAt: number, nowSeconds: number): "current" | "old" | "expired" {
  if (nowSeconds - publishedAt > DAY_S) return "expired";
  const due = [nowSeconds, nowSeconds - DAY_S]
    .flatMap((moment) => PUBLICATIONS.map((time) => zonedTime(parisDay(moment), time, 0, "Europe/Paris")!))
    .filter((slot) => nowSeconds > slot + MARGIN_S);
  return publishedAt < Math.max(...due) - MARGIN_S ? "old" : "current";
}

export const validUntil = (publishedAt: number) => publishedAt + DAY_S;

/**
 * Le niveau vaut 24 h. Il se montre pour une sortie du jour de la publication, même partie avant (elle est peut-être en
 * cours), ou quand le départ tombe dans ces 24 h. « unknown » : le bulletin finit ce jour-là et l'heure de départ manque.
 */
export function outingCoverage(publishedAt: number, outing: { date: string; start: string } | undefined): "covered" | "outside" | "unknown" {
  if (!outing?.date || outing.date === parisDay(publishedAt)) return "covered";
  const departure = zonedTime(outing.date, outing.start, 0, "Europe/Paris");
  if (departure === null) return outing.date === parisDay(validUntil(publishedAt)) ? "unknown" : "outside";
  return departure >= publishedAt && departure <= validUntil(publishedAt) ? "covered" : "outside";
}
