/**
 * Rubriques du BRA au-delà des degrés et des textes de synthèse. Chacune est facultative : absente ou
 * illisible, elle reste vide et le bulletin se lit quand même. Valeurs hors bornes, vides ou -1 : `null`.
 */
import { level, node, nodes, parisTime, text, whole, type Json } from "./bra-read";
import type { Level } from "./slf";

export type BraSituation = { type: string; label: string };
export type BraDepth = { at: number | null; north: number | null; south: number | null; levels: { altitude: number; north: number | null; south: number | null }[] };
/** Cumul en 24 h à 6 h le jour `at`. */
export type BraSnowDay = { at: number; forecast: boolean | null; min: number | null; max: number | null; rain: number | null };
export type BraWind = { from: string | null; speed: number | null };
export type BraWeatherTime = {
  at: number; moment: string | null; sky: string | null; rainSnow: number | "sec" | null; iso0: number | null;
  cloudSea: number | null; winds: [BraWind, BraWind];
};
export type BraWeekDay = { at: number; level: Level | null; snow: { min: number | null; max: number | null } | null };
export type BraDetails = {
  situations: BraSituation[];
  quality: string;
  depth: BraDepth | null;
  fresh: { altitude: number | null; days: BraSnowDay[] } | null;
  weather: { windAltitudes: [number | null, number | null]; comment: string; times: BraWeatherTime[] } | null;
  week: { altitude: number | null; days: BraWeekDay[] } | null;
};

/** Codes de `SitAvalTyp`, relevés en comparant XML et PDF officiels : `docs/sources-et-licences.md`. */
const SITUATIONS: Record<string, BraSituation> = {
  1: { type: "new_snow", label: "neige fraîche" },
  2: { type: "wind_slab", label: "neige ventée" },
  3: { type: "persistent_weak_layers", label: "couche fragile persistante" },
  4: { type: "wet_snow", label: "neige humide" },
  5: { type: "gliding_snow", label: "avalanches de glissement" },
  6: { type: "no_distinct_avalanche_problem", label: "pas de situation prédominante" },
};

/** Table « temps sensible » de la notice technique de Météo-France, pages 6 et 7. */
const SKY: Record<string, string> = {
  0: "clair", 1: "peu nuageux", 2: "nuageux", 3: "très nuageux", 4: "couvert", 5: "variable", 6: "voilé", 7: "mer de nuage",
  30: "brume/brouillard", 31: "brume", 32: "brouillard", 33: "brouillard dense", 38: "brouillard givrant", 39: "brouillard givrant dense",
  40: "bruine", 49: "bruine verglaçante", 50: "pluie", 51: "pluie faible", 52: "pluie modérée", 53: "pluie forte",
  58: "pluie et neige mêlées", 59: "pluie verglaçante", 60: "neige", 61: "neige faible", 62: "neige modérée", 63: "neige forte",
  70: "averses", 71: "rares averses", 72: "rares averses avec ciel couvert", 73: "averses avec ciel couvert",
  77: "averses de pluie et neige mêlées", 78: "averses de pluie et neige mêlées avec ciel couvert",
  80: "averses de neige", 81: "rares averses de neige", 82: "rares averses de neige avec ciel couvert", 83: "averses de neige avec ciel couvert",
  84: "averses de grésil", 85: "averses de grêle", 90: "orages", 91: "orages possibles", 92: "averses orageuses", 93: "orages avec pluie",
  97: "orages avec neige", 98: "orages avec grêle", 99: "orages violents",
};

const MOMENTS: Record<string, string> = { "06": "nuit", 12: "matin", 18: "après-midi", "00": "soir" };
const DIRECTIONS = new Set(["N", "NE", "E", "SE", "S", "SO", "O", "NO"]);
const MAX_ALTITUDE = 9000;

const known = <T>(table: Record<string, T>, key: string): T | null => (Object.hasOwn(table, key) ? table[key] : null);

/** Lignes datées, dans l'ordre publié ; une date illisible écarte la ligne. */
const dated = (rows: unknown): Array<Json & { at: number }> =>
  nodes(rows).flatMap((row) => {
    const at = parisTime(text(row.DATE));
    return at === null ? [] : [{ ...row, at }];
  });

const snowRange = (row: Json) => ({ min: whole(row.SS24Min, 500), max: whole(row.SS24Max, 500) });

function readDepth(block: Json): BraDepth | null {
  const levels = nodes(block.NIVEAU).flatMap((row) => {
    const altitude = whole(row.ALTI, MAX_ALTITUDE);
    return altitude === null ? [] : [{ altitude, north: whole(row.N, 2000), south: whole(row.S, 2000) }];
  });
  const [north, south] = [whole(block.LimiteNord, MAX_ALTITUDE), whole(block.LimiteSud, MAX_ALTITUDE)];
  return levels.length === 0 && north === null && south === null ? null : { at: parisTime(text(block.DATE)), north, south, levels };
}

function readFresh(block: Json, writtenOn: string): BraDetails["fresh"] {
  const days = dated(block.NEIGE24H).flatMap((row): BraSnowDay[] => {
    const read = { ...snowRange(row), rain: whole(row.RR24, 1000) };
    if (read.min === null && read.max === null && read.rain === null) return [];
    return [{ at: row.at, forecast: writtenOn ? text(row.DATE).slice(0, 10) > writtenOn : null, ...read }];
  });
  return days.length === 0 ? null : { altitude: whole(block.ALTITUDESS, MAX_ALTITUDE), days };
}

function readWeather(block: Json): BraDetails["weather"] {
  const wind = (from: unknown, speed: unknown): BraWind => {
    const letters = text(from);
    return { from: letters === "Vrb" || letters === "_" ? "variable" : DIRECTIONS.has(letters) ? letters : null, speed: whole(speed, 400) };
  };
  const times = dated(block.ECHEANCE).map((row): BraWeatherTime => ({
    at: row.at,
    moment: known(MOMENTS, text(row.DATE).slice(11, 13)),
    sky: known(SKY, text(row.TEMPSSENSIBLE)),
    rainSnow: text(row.PLUIENEIGE) === "-1" ? "sec" : whole(row.PLUIENEIGE, MAX_ALTITUDE),
    iso0: whole(row.ISO0, MAX_ALTITUDE),
    cloudSea: whole(row.MERNUAGES, MAX_ALTITUDE),
    winds: [wind(row.DD1, row.FF1), wind(row.DD2, row.FF2)],
  }));
  const comment = text(block.COMMENTAIRE);
  return times.length === 0 && !comment ? null : { windAltitudes: [whole(block.ALTITUDEVENT1, MAX_ALTITUDE), whole(block.ALTITUDEVENT2, MAX_ALTITUDE)], comment, times };
}

function readWeek(past: Json): BraDetails["week"] {
  const freshBlock = node(past.NEIGEFRAICHE);
  const days = new Map<number, BraWeekDay>();
  const day = (at: number) => days.get(at) ?? days.set(at, { at, level: null, snow: null }).get(at)!;
  for (const row of dated(node(past.RISQUES).RISQUE)) day(row.at).level = level(row.RISQUEMAXI);
  for (const row of dated(freshBlock.NEIGE24H)) {
    const snow = snowRange(row);
    if (snow.min !== null || snow.max !== null) day(row.at).snow = snow;
  }
  return days.size === 0 ? null : { altitude: whole(freshBlock.ALTITUDESS, MAX_ALTITUDE), days: [...days.values()].sort((a, b) => a.at - b.at) };
}

export function readDetails(root: Json): BraDetails {
  const stability = node(root.STABILITE);
  const codes = node(stability.SitAvalTyp);
  const writtenAt = text(root.DATEBULLETIN);
  return {
    situations: [...new Set([text(codes.SAT1), text(codes.SAT2)])].flatMap((code) => known(SITUATIONS, code) ?? []),
    quality: text(node(root.QUALITE).TEXTE),
    depth: readDepth(node(root.ENNEIGEMENT)),
    fresh: readFresh(node(root.NEIGEFRAICHE), parisTime(writtenAt) === null ? "" : writtenAt.slice(0, 10)),
    weather: readWeather(node(root.METEO)),
    week: readWeek(node(root.BSH)),
  };
}
