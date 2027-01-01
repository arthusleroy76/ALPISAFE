/** L'horaire du parcours : les mêmes calculs que sur la carte, le trajet en plus, et les lignes de « Relire ». */
import { departure, shiftDay, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { buildStages, stageClock } from "@/features/preparation-sorties/logique/sortie/stages";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frEtapesJour as dayTexts } from "@/shared/i18n/fr-etapes-jour-relire";
import { checkpointsFromFile, roadbook, type Checkpoint, type RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { estimate, parseAmount, passageRange, passageTime, type Estimate, type Schedule } from "@/features/preparation-sorties/logique/sortie/schedule";
import { oneWayLine, ruleLines } from "@/features/preparation-sorties/logique/sortie/schedule-rules";
import { checkTurnaround } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { frHoraire as t } from "@/shared/i18n/fr-horaire";
import { parseGpx } from "@/shared/gpx/parse";
import type { ParsedGpx, Waypoint } from "@/shared/gpx/types";
import { buildProfile, type ProfileSample } from "@/shared/trace/profile";
import { haversineM } from "@/shared/trace/stats";
import { readDecisions, viewDecisions, type Linked } from "./decisions";
import { trackStamp } from "./prep";

export const TRAVEL_LIMITS: [number, number] = [1, 1440];
/** La trace « finit près de son départ » en deçà de ces deux écarts (avis de l'expert montagne du 29/12/2026). */
const NEAR_M = 500;
const NEAR_HEIGHT_M = 100;

export type Horaire = {
  gpx: ParsedGpx;
  samples: ProfileSample[];
  rows: RoadbookRow[];
  estimate: Estimate;
  schedule: Schedule | null;
  severalDays: boolean;
  /** Vide sur plusieurs jours : on ne sait pas où la personne s'arrête. */
  start: string;
  arrival: { text: string; nextDays: number } | null;
};
export type HoraireRead = ({ status: "ok" } & Horaire) | { status: "no-track" | "unreadable" | "no-elevation" };

let computed: { gpx: ParsedGpx; key: string; read: HoraireRead } | null = null;

/** Le dernier calcul est gardé : une frappe dans une note ne refait pas l'horaire. */
export function horaireFrom(outing: SavedOuting, gpx: ParsedGpx): HoraireRead {
  const key = JSON.stringify([outing.timing, outing.rating.activity, outing.checkpoints, outing.details.days]);
  if (computed?.gpx !== gpx || computed.key !== key) computed = { gpx, key, read: compute(outing, gpx) };
  return computed.read;
}

function compute(outing: SavedOuting, gpx: ParsedGpx): HoraireRead {
  const result = estimate(gpx.segments, outing.timing, outing.rating.activity);
  if (result.status === "no-elevation" || !gpx.segments.some((segment) => segment.points.some((point) => point.ele !== null))) return { status: "no-elevation" };
  const schedule = result.status === "ok" ? result.schedule : null;
  // Comme sur la carte : une saisie de jours illisible vaut un jour.
  const severalDays = (parseDays(outing.details.days) ?? 1) !== 1;
  const start = severalDays ? "" : outing.timing.start;
  return {
    status: "ok", gpx, samples: buildProfile(gpx.segments), rows: roadbook(gpx.segments, outing.checkpoints, schedule), estimate: result, schedule, severalDays, start,
    arrival: schedule ? passageRange(start, schedule.lowTotalMinutes, schedule.totalMinutes) : null,
  };
}

let parsed: { text: string; gpx: ParsedGpx | null } | null = null;

/** La lecture sur le fil principal, pour « Relire » ; le bloc lit la trace hors de ce fil. */
export function horaireOf(outing: SavedOuting): HoraireRead {
  if (!outing.main) return { status: "no-track" };
  const { text } = outing.main;
  if (parsed?.text !== text) {
    try {
      parsed = { text, gpx: parseGpx(text) };
    } catch {
      parsed = { text, gpx: null };
    }
  }
  return parsed.gpx ? horaireFrom(outing, parsed.gpx) : { status: "unreadable" };
}

type Walk = { low: number; high: number };

/** Une altitude absente à un bout ne permet pas de le dire. */
export function endsNearStart({ samples }: Horaire): boolean {
  const first = samples[0];
  const last = samples.at(-1);
  if (!first || !last || first.ele === null || last.ele === null) return false;
  return haversineM(first, last) <= NEAR_M && Math.abs(last.ele - first.ele) <= NEAR_HEIGHT_M;
}

/** Les repères du fichier qui ne sont pas déjà des points de passage, comptés comme sur la carte. */
export function fileCheckpoints(existing: Checkpoint[], samples: ProfileSample[], waypoints: Waypoint[]) {
  const { checkpoints, tooFar } = checkpointsFromFile(samples, waypoints);
  const added = checkpoints.filter((found) => !existing.some((point) => point.id === found.id || point.index === found.index));
  return { added, near: checkpoints.length, tooFar };
}

/** Ajoute sans rien remplacer : les points posés et les décisions écrites restent. */
export function withFileCheckpoints(outing: SavedOuting, samples: ProfileSample[], waypoints: Waypoint[]): SavedOuting {
  const { added, tooFar } = fileCheckpoints(outing.checkpoints, samples, waypoints);
  return { ...outing, checkpoints: [...outing.checkpoints, ...added].sort((a, b) => a.index - b.index), tooFar };
}

/** Ce que le retour à la maison peut compter, ou pourquoi il ne se calcule pas. */
export function returnHome(found: Horaire, outing: Pick<SavedOuting, "prep" | "details">): { walk: Walk; why: null } | { walk: null; why: string } {
  const { schedule, severalDays } = found;
  const why = parseDays(outing.details.days) === null ? t.unreadDays
    : severalDays ? t.noBackDays
    : outing.prep?.night.planned ? t.noBackNight
    : !schedule ? t.noBack
    : !endsNearStart(found) ? t.noBackAway
    : null;
  return why === null ? { walk: { low: schedule!.lowTotalMinutes, high: schedule!.totalMinutes }, why } : { walk: null, why };
}

/** Départ de chez soi et retour chez soi ; `null` sans heure de départ ou sans durée de trajet. */
export function homeTimes(start: string, travel: string, walk: Walk | null) {
  const minutes = parseAmount(travel, TRAVEL_LIMITS);
  // Compté depuis la veille à la même heure : `passageTime` ne recule pas sous minuit.
  const before = minutes === null ? null : passageTime(start, 1440 - minutes);
  if (minutes === null || !before) return null;
  return {
    leave: { clock: before.clock, dayBefore: before.nextDays === 0 },
    back: walk && passageRange(start, walk.low + minutes, walk.high + minutes),
  };
}

/** Passage à l'heure d'été ou d'hiver en Europe, entre le départ et `minutes` plus tard. */
export function clockChange(date: string, start: string, minutes: number): boolean {
  const from = Date.parse(`${date}T${start}:00Z`);
  if (Number.isNaN(from)) return false;
  const year = new Date(from).getUTCFullYear();
  return [year, year + 1].some((y) => [2, 9].some((month) => {
    const last = new Date(Date.UTC(y, month + 1, 0, 2));
    const change = last.getTime() - last.getUTCDay() * 86_400_000;
    return from < change + 3_600_000 && from + minutes * 60_000 >= change;
  }));
}

export const clockText = (clock: string) => clock.replace(":", " h ");

export function passageAt(start: string, row: RoadbookRow): string | null {
  if (row.minutes === null) return null;
  const at = passageRange(start, row.minutesLow ?? row.minutes, row.minutes);
  return at && `${at.text}${at.nextDays ? t.laterDay : ""}`;
}

export type HoraireLine = { id: string; title: string; text: string; check: boolean };

type Add = (id: string, title: string, text: string, check?: boolean) => void;

/** Une ligne par jour quand les nuits découpent la trace ; sinon ce qui manque, sans durée d'un bout à l'autre. */
function dayLines(outing: SavedOuting, { rows, schedule }: Horaire, add: Add) {
  const days = parseDays(outing.details.days)!;
  const stages = buildStages(rows, outing.nights);
  if (stages.length !== days) return add("arrivee", t.arrival, dayTexts.unsplit(days, outing.nights.length), true);
  const starts = shownStarts(outing);
  const { date } = outing.details;
  for (const stage of stages) {
    const clock = stageClock(stage, starts[stage.day - 1] ?? "");
    const text = [
      dayTexts.leg(stage.from, stage.to),
      clock.start ? dayTexts.start(clock.start) : dayTexts.noStart,
      // Départ noté et pas d’arrivée : l’horaire ne se calcule pas.
      clock.arrival ? dayTexts.arrival(clock.arrival, clock.nextDay) : clock.start && t.invalid,
    ].filter(Boolean).join(" ").replace(/ h /g, "\u00a0h\u00a0");
    add(`jour-${stage.day}`, dayTexts.day(stage.day), text, !clock.arrival);
  }
  if (date && stages.some(({ day, minutes }) => minutes !== null && clockChange(shiftDay(date, day - 1), starts[day - 1] ?? "", minutes))) add("heure", t.arrival, t.clockChange, true);
  if (schedule) add("calcul", frAtelier.stages.title, `${frAtelier.stages.note} ${ruleLines(schedule.rule, outing.rating.activity, outing.timing.pace)[0]}`);
}

export function horaireLines(outing: SavedOuting): HoraireLine[] {
  const lines: HoraireLine[] = [];
  const add = (id: string, title: string, text: string, check = false) => void lines.push({ id, title, text, check });
  const read = horaireOf(outing);
  const found = read.status === "ok" ? read : null;
  const start = departure(outing);

  if (found?.severalDays) dayLines(outing, found, add);
  else if (found && start) {
    const { schedule, arrival } = found;
    if (!schedule) add("arrivee", t.arrival, t.invalid, true);
    else if (arrival) {
      const rule = ruleLines(schedule.rule, outing.rating.activity, outing.timing.pace)[0];
      add("arrivee", t.arrival, [t.estimated(`${arrival.text}${arrival.nextDays ? t.laterDay : ""}`), oneWayLine(schedule), parseDays(outing.details.days) === null && t.unreadDays, !endsNearStart(found) && t.endAway, outing.prep?.night.planned && t.night, rule].filter(Boolean).join(" "));
      if (outing.details.date && clockChange(outing.details.date, start, schedule.totalMinutes)) add("heure", t.arrival, t.clockChange, true);
    }
  }
  const back = found && returnHome(found, outing);
  const home = homeTimes(start, outing.prep?.travel ?? "", back?.walk ?? null);
  if (home) add("maison", t.home, [t.leave(home.leave.clock, home.leave.dayBefore), home.back ? t.back(home.back.text, home.back.nextDays > 0) : (back?.why ?? t.noBack)].join(" "));

  const view = viewDecisions(readDecisions(outing.prep?.decisions), found?.rows ?? null, outing.main ? trackStamp(outing.main.text) : "", outing.planB);
  // Une comparaison qui n'a pas lieu se dit : le silence se lirait comme « dans la limite ».
  const limited = [view.turnaround, ...view.points].some((entry) => entry?.limit);
  const several = (parseDays(outing.details.days) ?? 1) > 1;
  if (several ? limited || outing.planB.limit : found && limited && (!start || !found.schedule)) add("limites", t.limitsTitle, several ? dayTexts.noComparison : start ? t.notComparedSchedule : t.notComparedStart, true);
  const linked = (entry: Linked) => {
    const { id, row, decision, limit } = entry;
    const words = [limit && t.atLatest(clockText(limit)), decision?.watch.trim() && t.watched(decision.watch), decision?.otherwise.trim() && t.otherwised(decision.otherwise)].filter(Boolean);
    if (words.length) add(`point-${id}`, t.point(row.name), words.join(" · "));
    const at = found && passageAt(found.start, row);
    if (!at || checkTurnaround(limit, found.start, row.minutes).status === "nothing") return;
    const late = checkTurnaround(limit, found.start, row.minutes).status === "late";
    add(`limite-${id}`, t.point(row.name), late ? t.late(clockText(limit), at) : t.beforeStart(clockText(limit)), true);
  };
  if (view.turnaround) linked(view.turnaround);
  view.points.forEach(linked);
  for (const { id, name, limit, watch, otherwise } of view.orphans) {
    const words = [limit && t.atLatest(clockText(limit)), watch.trim() && t.watched(watch), otherwise.trim() && t.otherwised(otherwise)].filter(Boolean);
    add(`sans-point-${id}`, t.point(name), [t.orphan, ...words].join(" · "), true);
  }
  return lines;
}
