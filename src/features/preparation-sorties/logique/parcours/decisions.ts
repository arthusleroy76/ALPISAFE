/**
 * Les points de décision d'une sortie : type, lecture défensive et modifications. Une décision est attachée à un
 * endroit d'une trace (empreinte et rang du point), jamais à l'identifiant d'un point, qui peut resservir ailleurs.
 * Conception : docs/superpowers/specs/2026-12-29-horaire-et-decisions-design.md.
 */
import { CHECKPOINT_NAME_MAX, type RoadbookRow } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import type { Checkpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import type { PlanB } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { EMPTY_PREP, NOTE_MAX, trackStamp, type Prep } from "./prep";

export type Spot = { name: string; index: number; track: string; km: number };
/** `limit` : l'heure au plus tard à ce point. Pour le point de demi-tour, c'est `planB.limit` qui vaut. */
export type Decision = Spot & { limit: string; watch: string; otherwise: string };
export type Decisions = Record<string, Decision>;

const DECISIONS_MAX = 30;

export const decisionId = (track: string, index: number) => `${track}:${index}`;

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

const note = (value: unknown, max = NOTE_MAX) => (typeof value === "string" ? value.slice(0, max) : "");

export function readDecisions(value: unknown): Decisions {
  const data = record(value);
  if (!data || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(data).slice(0, DECISIONS_MAX).flatMap(([id, item]) => {
    const found = record(item);
    const index = number(found?.index);
    if (!found || index === null || !Number.isInteger(index) || index < 0 || typeof found.name !== "string" || typeof found.track !== "string") return [];
    const limit = note(found.limit, 5);
    return [[id, {
      name: found.name.slice(0, CHECKPOINT_NAME_MAX), index, track: found.track.slice(0, 20), km: number(found.km) ?? 0,
      limit: CLOCK.test(limit) ? limit : "", watch: note(found.watch), otherwise: note(found.otherwise),
    }]];
  }));
}

/** Ce qu'il faut d'une sortie pour toucher à ses décisions : la carte et le parcours n'en tiennent pas la même forme. */
type Held = { main: { text: string } | null; prep: Prep | null; planB: PlanB };

const decisionsOf = (outing: Held) => readDecisions(outing.prep?.decisions);

/** Sans préparation (sortie de la carte jamais ouverte dans le parcours), rien n'est écrit : seul un changement de demi-tour en crée une. */
function withAll<T extends Held>(outing: T, decisions: Decisions): T {
  if (!outing.prep) return outing;
  const prep: Prep = { ...outing.prep, decisions };
  if (!Object.keys(decisions).length) delete prep.decisions;
  return { ...outing, prep };
}

/** La même trace sous une autre empreinte (autres altitudes, mêmes points) : ses décisions la suivent. */
export function moveDecisions<T extends Held>(outing: T, from: string, to: string): T {
  const entries = Object.entries(decisionsOf(outing));
  if (!entries.some(([, decision]) => decision.track === from)) return outing;
  return withAll(outing, Object.fromEntries(entries.map(([id, decision]) =>
    decision.track === from ? [decisionId(to, decision.index), { ...decision, track: to }] : [id, decision])));
}

/** `spot` à `null` : la décision existe déjà. Rend la même sortie quand rien ne peut être écrit. */
export function withDecision<T extends Held>(outing: T, id: string, spot: Spot | null, patch: Partial<Decision>): T {
  const all = decisionsOf(outing);
  const known = all[id] ?? (spot && { ...spot, limit: "", watch: "", otherwise: "" });
  if (!known || (!all[id] && Object.keys(all).length >= DECISIONS_MAX)) return outing;
  return withAll(outing, { ...all, [id]: { ...known, ...patch } });
}

export function withoutDecision<T extends Held>(outing: T, id: string): T {
  const all = decisionsOf(outing);
  delete all[id];
  return withAll(outing, all);
}

export const spotOf = (track: string, row: RoadbookRow): Spot => ({ name: row.name.slice(0, CHECKPOINT_NAME_MAX), index: row.index, track, km: row.distanceM / 1000 });

/** Le départ n'est jamais un point de décision ; `rows` commence par lui. */
const turnRow = (rows: RoadbookRow[], planB: PlanB) => rows.slice(1).find((row) => row.key === planB.checkpoint) ?? null;

/**
 * Changer de point de demi-tour : l'heure de l'ancien reste avec sa décision, celle du nouveau revient avec lui.
 * Une heure posée avant tout choix de point va au point choisi.
 */
export function setTurnaround<T extends Held>(outing: T, key: string, rows: RoadbookRow[]): T {
  if (key === outing.planB.checkpoint) return outing;
  const track = outing.main ? trackStamp(outing.main.text) : "";
  const previous = turnRow(rows, outing.planB);
  const chosen = turnRow(rows, { ...outing.planB, checkpoint: key });
  let next = outing;
  let { limit } = outing.planB;
  if (previous && outing.main) {
    // Une sortie jamais ouverte dans le parcours reçoit une préparation sans lieu : `openInPrep` le posera.
    if (limit && !next.prep) next = { ...next, prep: EMPTY_PREP };
    const id = decisionId(track, previous.index);
    const stored = limit || decisionsOf(next)[id] ? withDecision(next, id, spotOf(track, previous), { limit }) : next;
    // Faute de pouvoir la ranger, l'heure reste à l'écran.
    if (stored !== next) limit = "";
    next = stored;
  }
  if (chosen && !limit) {
    const id = decisionId(track, chosen.index);
    limit = decisionsOf(next)[id]?.limit ?? "";
    if (limit) next = withDecision(next, id, null, { limit: "" });
  }
  return { ...next, planB: { ...next.planB, checkpoint: key, limit } };
}

/** La saisie du demi-tour telle que la carte la rend : un changement de point passe par `setTurnaround`. */
export const withPlanB = <T extends Held>(outing: T, planB: PlanB, rows: RoadbookRow[]): T =>
  planB.checkpoint === outing.planB.checkpoint ? { ...outing, planB } : setTurnaround(outing, planB.checkpoint, rows);

type Removable = Held & { checkpoints: Checkpoint[]; nights: string[] };

/**
 * Retire un point de passage, depuis la carte comme depuis le parcours. Le demi-tour qui le désignait est délié (un
 * point ajouté ensuite reprend souvent le même identifiant) et son heure reste avec la décision de cet endroit.
 */
export function removePoint<T extends Removable>(outing: T, pointId: string): T {
  const next: T = { ...outing, checkpoints: outing.checkpoints.filter((c) => c.id !== pointId), nights: outing.nights.filter((id) => id !== pointId) };
  const point = outing.checkpoints.find((c) => c.id === pointId);
  if (outing.planB.checkpoint !== pointId || !point) return next;
  const unlinked: T = { ...next, planB: { ...next.planB, checkpoint: "" } };
  if (!outing.main || !outing.planB.limit) return unlinked;
  const track = trackStamp(outing.main.text);
  const id = decisionId(track, point.index);
  const km = decisionsOf(outing)[id]?.km ?? 0;
  const stored = withDecision(unlinked, id, { name: point.name, index: point.index, track, km }, { limit: outing.planB.limit });
  return stored === unlinked ? unlinked : { ...stored, planB: { ...stored.planB, limit: "" } };
}

export type Linked = { id: string; row: RoadbookRow; decision: Decision | null; limit: string };
export type DecisionView = { turnaround: Linked | null; points: Linked[]; orphans: (Decision & { id: string })[] };

/** `rows` à `null` : la trace manque ou ne se lit pas, aucune décision n'a alors de point. */
export function viewDecisions(decisions: Decisions, rows: RoadbookRow[] | null, track: string, planB: PlanB): DecisionView {
  const turn = rows && turnRow(rows, planB);
  const turnaround = turn ? { id: decisionId(track, turn.index), row: turn, decision: decisions[decisionId(track, turn.index)] ?? null, limit: planB.limit } : null;
  const points: Linked[] = [];
  const orphans: DecisionView["orphans"] = [];
  for (const [id, decision] of Object.entries(decisions)) {
    if (id === turnaround?.id) continue;
    const row = decision.track === track ? rows?.slice(1).find((item) => item.index === decision.index) : undefined;
    if (row) points.push({ id, row, decision, limit: decision.limit });
    else orphans.push({ ...decision, id });
  }
  points.sort((a, b) => a.row.index - b.row.index);
  return { turnaround, points, orphans };
}
