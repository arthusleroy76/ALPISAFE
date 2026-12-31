import { fromRelief } from "./altitude-source";
import { fr } from "@/shared/i18n/fr";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import type { ParsedGpx } from "@/shared/gpx/types";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { steepestSlope } from "@/shared/trace/slope";
import { computeStats } from "@/shared/trace/stats";
import { roadbook, type Checkpoint } from "./checkpoints";
import { describeRating, EMPTY_TRACK_RATING, OLD_AFTER_YEARS, sourceAge, type ActivityId, type Rating, type TrackRating } from "./rating";
import { durationRange, estimate, passageRange, type Timing } from "./schedule";
import { oneWayLine, ruleLines } from "./schedule-rules";
import type { Gauge } from "./scales";
import type { TrackPrep } from "./swap";

/** D'où vient une valeur, et ce qu'on peut en faire. Jamais un jugement sur la course. */
export type CellStatus = "calcule" | "estime" | "saisi" | "non-cote" | "a-verifier" | "ancienne" | "indisponible";

export const STATUS_LABELS: Record<CellStatus, string> = {
  calcule: "calculé", estime: "estimé", saisi: "saisi par toi", "non-cote": "non coté", "a-verifier": "à vérifier", ancienne: "information ancienne", indisponible: "donnée indisponible",
};

/** `gauges` : propre à la cotation. Vide, elle dit qu'aucun degré n'est reconnu. */
export type Cell = { value: string; status: CellStatus; why?: string; gauges?: Gauge[] };
export type ComparisonRow = { label: string; main: Cell; variant: Cell };
export type ComparisonGroup = { title: string; rows: ComparisonRow[]; warnings: string[] };
export type Comparison = { groups: ComparisonGroup[]; unchecked: readonly string[] };

export type Side = { gpx: ParsedGpx; rating: Rating; checkpoints: Checkpoint[]; turn: TrackPrep["turn"] };
export type VariantInput = { gpx: ParsedGpx; rating?: TrackRating; prep?: TrackPrep };
export type CompareOptions = { timing: Timing; severalDays: boolean; thisYear: number };

export const variantSide = ({ gpx, rating, prep }: VariantInput, activity: ActivityId | ""): Side => ({
  gpx,
  rating: { ...(rating ?? EMPTY_TRACK_RATING), activity },
  checkpoints: prep?.checkpoints ?? [],
  turn: prep?.turn ?? { checkpoint: "", limit: "" },
});

const unknown = (value: string, why?: string): Cell => ({ value, status: "indisponible", ...(why && { why }) });

/** Une valeur tirée du fichier : à vérifier dès que quelque chose la rend incertaine. */
const measured = (value: string, doubts: string[], status: CellStatus = "calcule"): Cell =>
  doubts.length ? { value, status: "a-verifier", why: doubts.join(", ") } : { value, status };

function ratingCell(rating: Rating, thisYear: number): { cell: Cell; scale: string | null } {
  const value = rating.grade.trim();
  if (!value) return { cell: { value: "Non coté", status: "non-cote", why: "Cela ne veut pas dire facile.", gauges: [] }, scale: null };
  const { scale, meaning } = describeRating(rating, thisYear);
  if (!scale) return { cell: { value, status: "a-verifier", why: "référentiel non précisé", gauges: [] }, scale: null };
  const degree = meaning ? scale.read(value) : null;
  if (!degree) return { cell: { value, status: "a-verifier", why: "pas un degré de ce référentiel", gauges: [] }, scale: null };
  const source = rating.source.trim();
  const age = sourceAge(rating.year, thisYear);
  const cell = (status: CellStatus, detail: string): Cell => ({ value: degree.code, status, why: `${scale.label} · ${detail}`, gauges: degree.gauges });
  const dated = `${source || "source non précisée"}, ${rating.year.trim()}`;
  const shown =
    age !== null && age >= OLD_AFTER_YEARS ? cell("ancienne", `${dated} : ${age} ans`)
    : !source ? cell("a-verifier", "source non précisée")
    : age === null ? cell("a-verifier", "année de la source non précisée")
    : cell("saisi", dated);
  return { cell: shown, scale: scale.id };
}

function turnCell({ gpx, checkpoints, turn }: Side): Cell {
  const point = roadbook(gpx.segments, checkpoints, null).slice(1).find((row) => row.key === turn.checkpoint)?.name;
  const limit = turn.limit.replace(":", " h ");
  if (!point && !limit) return unknown("Aucun");
  const value = !point ? `Avant ${limit}, sans point choisi` : limit ? `${point}, avant ${limit}` : `${point}, sans heure limite`;
  return { value, status: "saisi" };
}

function measure(side: Side, { timing, severalDays, thisYear }: CompareOptions) {
  const { gpx, rating } = side;
  const stats = computeStats(gpx.segments);
  const has = (code: string) => gpx.warnings.some((warning) => warning.code === code);
  const gap = stats.segmentCount > 1 ? "coupure non comptée" : null;
  const straight = gpx.segments.some((s) => s.source === "route") ? "route en lignes droites" : null;
  const sparse = has("sparse-points") ? "points très espacés" : null;
  const partial = stats.elevation === "partial" ? "altitude incomplète" : null;
  const kept = (...doubts: Array<string | null>) => doubts.filter((doubt): doubt is string => doubt !== null);
  const flat = kept(straight, sparse, gap);
  const relief = kept(fromRelief(gpx, stats) ? "altitudes du relief" : null, partial, straight, sparse, gap);
  const height = (value: number | null, missing: string) => (value === null ? unknown(missing) : measured(formatElevation(value), relief));
  const slope = steepestSlope(gpx.segments);

  const result = estimate(gpx.segments, timing, rating.activity);
  const schedule = result.status === "ok" ? result.schedule : null;
  // Aucune règle publiée pour la partie grimpée ou encordée.
  const otherRule = schedule?.rule === "marche" && rating.activity ? "règle de marche seule" : null;
  const timeDoubts = kept(otherRule, ...relief);
  const arrival = !schedule || severalDays ? null : passageRange(timing.start, schedule.lowTotalMinutes, schedule.totalMinutes);

  return {
    elevation: stats.elevation,
    rating: ratingCell(rating, thisYear),
    Distance: measured(formatDistance(stats.distanceM), flat),
    Montée: height(stats.ascentM, "Inconnue"),
    Descente: height(stats.descentM, "Inconnue"),
    "Point haut": height(stats.maxEleM, "Inconnu"),
    slope: slope === null ? unknown("Inconnue", stats.elevation === "absent" ? undefined : "pas deux altitudes à 100 m d’écart") : measured(`${Math.round(slope)}\u00a0%`, relief),
    duration: schedule ? measured(durationRange(schedule.lowTotalMinutes, schedule.totalMinutes), timeDoubts, "estime") : unknown("Non estimée"),
    arrival: arrival ? measured(`${arrival.text.replace(/^vers /, "")}${arrival.nextDays > 0 ? " (jour suivant)" : ""}`, timeDoubts, "estime") : null,
    turn: turnCell(side),
    oneWay: schedule && oneWayLine(schedule),
  };
}

/**
 * Les deux itinéraires côte à côte, avec les mêmes réglages : difficulté publiée, terrain et horaire séparés.
 * Ce qui manque est dit, jamais comblé, et aucune des deux traces n'est classée devant l'autre.
 */
export function compareRoutes(main: Side, variant: Side, options: CompareOptions): Comparison {
  const sides = [measure(main, options), measure(variant, options)] as const;
  const [a, b] = sides;
  const row = (label: string, pick: (side: (typeof sides)[number]) => Cell): ComparisonRow => ({ label, main: pick(a), variant: pick(b) });
  const texts = (...items: Array<string | false | null | undefined>) => items.filter((item): item is string => !!item);

  const difficulty: ComparisonGroup = {
    title: "Difficulté publiée",
    rows: [row("Cotation publiée", (s) => s.rating.cell)],
    warnings: texts(
      !a.rating.scale || !b.rating.scale ? frAtelier.compare.notRated : a.rating.scale !== b.rating.scale && frAtelier.compare.otherScale,
    ),
  };

  const flatSides = texts(a.elevation === "absent" && "main", b.elevation === "absent" && "variant");
  const terrain: ComparisonGroup = {
    title: "Terrain, d’après les fichiers",
    rows: [
      row("Distance", (s) => s.Distance),
      row("Montée", (s) => s["Montée"]),
      row("Descente", (s) => s.Descente),
      row("Point haut", (s) => s["Point haut"]),
      row("Pente la plus forte (sur 100 m)", (s) => s.slope),
    ],
    warnings: texts(
      flatSides.length > 0 && frAtelier.compare.noElevation(flatSides.length > 1 ? "both" : (flatSides[0] as "main" | "variant")),
      frAtelier.compare.slope,
      frAtelier.compare.sameRoute,
    ),
  };

  const activity = main.rating.activity;
  const reference = estimate(main.gpx.segments, options.timing, activity);
  const missing: Cell = unknown("Non estimée");
  // La règle de l'horaire dit « Aucune descente … : » ; ici, la trace concernée est nommée devant.
  const oneWay = (who: string, line: string | null) => line && `${who} : ${line.charAt(0).toLowerCase()}${line.slice(1).replace(" :", ",")}`;
  const time: ComparisonGroup = {
    title: "Horaire et demi-tour",
    rows: [
      row("Durée estimée", (s) => s.duration),
      ...(a.arrival || b.arrival ? [row("Arrivée estimée", (s) => s.arrival ?? missing)] : []),
      row("Demi-tour noté", (s) => s.turn),
    ],
    warnings: texts(
      oneWay("La trace principale", a.oneWay),
      oneWay("La variante", b.oneWay),
      ...(reference.status === "ok" ? ruleLines(reference.schedule.rule, activity, options.timing.pace) : []),
      options.severalDays && frAtelier.schedule.severalDays,
      reference.status === "invalid" && fr.sheet.invalidTiming,
    ),
  };

  return { groups: [difficulty, terrain, time], unchecked: frAtelier.compare.unchecked };
}
