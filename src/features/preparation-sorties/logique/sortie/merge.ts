/**
 * Deux écrans écrivent la même sortie en entier, chacun depuis sa copie. La fusion à trois voies compare ce que cet
 * écran a lu ou écrit en dernier (`base`), ce qu'il veut écrire (`mine`) et ce qui est gardé sur l'appareil (`stored`).
 * Un champ que je n'ai pas changé vient du stockage, sinon le mien l'emporte. Sans dialogue de conflit.
 */
import { dangerNotesField } from "@/features/preparation-sorties/logique/dangers/notes";
import { withGroup, type Group } from "@/features/preparation-sorties/logique/groupe/group";
import { withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { EMPTY_PREP, PREP_STEPS, TERRAIN_MAX, type Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import { ITEMS_MAX, type Item } from "./checklist";
import { departure } from "./departs";
import { parseDays } from "./details";
import { rescueField } from "@/features/preparation-sorties/logique/secours/contact";
import { HUTS_MAX } from "./huts";
import { mergeChecks } from "./party-check";
import { LINES_MAX } from "./pack";
import { readReport } from "./report";
import { readSavedOuting, type Done, type SavedOuting } from "./saved";
import { readNights } from "./stages";
import { restamp } from "@/features/preparation-sorties/logique/parcours/restamp";
import { dropReliefBlock } from "@/shared/gpx/relief-block";

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object";
const keysOf = (...values: object[]) => [...new Set(values.flatMap((value) => Object.keys(value)))];

/** Mêmes valeurs, quel que soit l'ordre des clés ; une clé à `undefined` n'existe pas. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown as unknown[]).length) return false;
  return keysOf(a, b).every((key) => sameValue(a[key], b[key]));
}

const pick = <T>(base: T, mine: T, stored: T): T => (sameValue(base, mine) ? stored : mine);

function pickFields<T extends object>(base: T, mine: T, stored: T): T {
  const out = keysOf(base, mine, stored).map((key) => [key, pick(base[key as keyof T], mine[key as keyof T], stored[key as keyof T])]);
  return Object.fromEntries(out.filter(([, value]) => value !== undefined)) as T;
}

/** La case et chaque porteur viennent de l'écran qui les a changés ; les porteurs suivent l'ordre du groupe. */
const mergeItem = (participants: string[]) => (base: Item | undefined, mine: Item, stored: Item): Item => {
  const holds = (item: Item | undefined, name: string) => !!item?.holders?.includes(name);
  const holders = participants.filter((name) => pick(holds(base, name), holds(mine, name), holds(stored, name)));
  const done = pick(base?.done ?? false, mine.done, stored.done);
  return holders.length ? { label: mine.label, done, holders } : { label: mine.label, done };
};

/** Ligne à ligne. Ce qui était là et qu'un des deux côtés a retiré reste retiré. */
function mergeRows<T>(key: (row: T) => string, base: T[], mine: T[], stored: T[], both = (b: T | undefined, m: T, s: T) => pick(b, m, s) as T): T[] {
  const index = (rows: T[]) => new Map(rows.map((row) => [key(row), row]));
  const [before, here, there] = [index(base), index(mine), index(stored)];
  return [...new Set([...there.keys(), ...here.keys()])].flatMap((id) => {
    const [b, m, s] = [before.get(id), here.get(id), there.get(id)];
    if (b !== undefined && (m === undefined || s === undefined)) return [];
    if (m === undefined) return [s!];
    return [s === undefined ? m : both(b, m, s)];
  });
}

/** Par personne et par critère : chacun vient de l'écran qui l'a changé. */
function mergeGroup(base: Group = {}, mine: Group = {}, stored: Group = {}): Group {
  const of = (group: Group, name: string) => (Object.hasOwn(group, name) ? group[name] : {});
  return Object.fromEntries(keysOf(base, mine, stored).map((name) => [name, pickFields(of(base, name), of(mine, name), of(stored, name))]));
}

function mergePrep(base: Prep | null, mine: Prep | null, stored: Prep | null): Prep | null {
  if (!mine && !stored) return null;
  const [b, m, s] = [base ?? EMPTY_PREP, mine ?? EMPTY_PREP, stored ?? EMPTY_PREP];
  const checked: Prep["checked"] = {};
  const checkedFor: Prep["checkedFor"] = {};
  // Une coche et son empreinte vont ensemble.
  for (const { id } of PREP_STEPS) {
    const from = sameValue([b.checked[id], b.checkedFor[id]], [m.checked[id], m.checkedFor[id]]) ? s : m;
    if (from.checked[id] !== undefined) checked[id] = from.checked[id];
    if (from.checkedFor[id] !== undefined) checkedFor[id] = from.checkedFor[id];
  }
  const fields = pickFields(b, m, s);
  // Rendues note par note plus bas : la version entière d'un écran ferait revenir une note effacée sur l'autre.
  delete fields.dangerNotes;
  delete fields.decisions;
  delete fields.group;
  // Champ par champ, pour qu'un écran ne récrive pas le choix de l'autre ; retirée d'un côté, elle ne revient pas.
  delete fields.decision;
  const decision = m.decision && s.decision ? pickFields<object>(b.decision ?? {}, m.decision, s.decision) as Prep["decision"] : b.decision ? undefined : (m.decision ?? s.decision);
  // Point de décision par point de décision, pour la même raison.
  const points = (prep: Prep) => (prep.decisions ?? {}) as Record<string, object>;
  const decisions = pickFields(points(b), points(m), points(s));
  const zones = pickFields(b.zones ?? {}, m.zones ?? {}, s.zones ?? {});
  delete fields.zones;
  // Écrite des deux côtés, une décision se fusionne champ par champ.
  const unwritten = { limit: "", watch: "", otherwise: "" };
  for (const [id, mineOne] of Object.entries(points(m))) {
    const storedOne = points(s)[id];
    if (storedOne && decisions[id]) decisions[id] = pickFields<object>(points(b)[id] ?? unwritten, mineOne, storedOne);
  }
  delete fields.rescue;
  const group = mergeGroup(b.group, m.group, s.group);
  return {
    ...fields,
    ...(Object.keys(group).length > 0 && { group }),
    // Champ par champ : le numéro changé sur un écran et l'heure changée sur l'autre restent tous les deux.
    ...rescueField(pickFields<object>(b.rescue ?? {}, m.rescue ?? {}, s.rescue ?? {})),
    weather: pickFields(b.weather, m.weather, s.weather),
    bulletins: pickFields(b.bulletins, m.bulletins, s.bulletins),
    ...(Object.keys(zones).length > 0 && { zones }),
    terrain: mergeRows((note) => note.id, b.terrain, m.terrain, s.terrain).slice(0, TERRAIN_MAX),
    basis: pickFields(b.basis, m.basis, s.basis),
    checked,
    checkedFor,
    // Une note par danger : chacune vient de l'écran qui l'a changée.
    ...dangerNotesField(pickFields<Record<string, string>>(b.dangerNotes ?? {}, m.dangerNotes ?? {}, s.dangerNotes ?? {})),
    ...(Object.keys(decisions).length > 0 && { decisions }),
    ...(decision && { decision }),
  };
}

/** La date, la note et chaque champ du compte rendu viennent de l'écran qui les a changés, heure par heure. */
function mergeDone(base: Done | null, mine: Done | null, stored: Done | null): Done | null {
  if (!mine || !stored) return pick(base, mine, stored);
  const [b, m, s] = [base?.report ?? {}, mine.report ?? {}, stored.report ?? {}];
  const times = pickFields<Record<string, object>>(b.times ?? {}, m.times ?? {}, s.times ?? {});
  const report = readReport({ ...pickFields<object>(b, m, s), times });
  const fields: Done = pickFields<Done>(base ?? { on: "", note: "" }, mine, stored);
  delete fields.report;
  return { ...fields, ...(report && { report }) };
}

/** Une version telle qu'elle se relit du stockage, pour comparer ce qui est comparable. */
const asStored = (outing: SavedOuting) => readSavedOuting(outing) ?? outing;

/** Deux versions qui ne diffèrent que par leurs heures. De la marque d'enregistrement, seule la présence compte. */
const timeless = (outing: SavedOuting) => {
  const stored = asStored(outing);
  return { ...stored, savedAt: "", editedAt: undefined, recordedAt: stored.recordedAt ? "oui" : undefined };
};
export const sameContent = (a: SavedOuting, b: SavedOuting) => sameValue(timeless(a), timeless(b));

/** Rend `mine` quand personne d'autre n'a écrit. `savedAt` est celui du moment de l'écriture. */
export function mergeOutings(from: SavedOuting, wanted: SavedOuting, kept: SavedOuting, savedAt: string): SavedOuting {
  const base = asStored(from);
  const stored = asStored(kept);
  if (sameValue(base, stored)) return { ...withGroup(wanted), savedAt };
  return mergeVersions(...underOneStamp(base, asStored(wanted), stored), savedAt);
}

/** La trace sans ses altitudes du relief : en changer n'est pas changer de trace. */
const positions = ({ main }: SavedOuting) => main && { ...main, text: dropReliefBlock(main.text) };

/** Quand seules les altitudes diffèrent, les trois versions passent sous l'empreinte du texte gardé avant la fusion. */
function underOneStamp(base: SavedOuting, mine: SavedOuting, stored: SavedOuting): [SavedOuting, SavedOuting, SavedOuting] {
  const all: [SavedOuting, SavedOuting, SavedOuting] = [base, mine, stored];
  if (!base.main || all.some((outing) => !sameValue(positions(outing), positions(base)))) return all;
  const text = pick(base.main.text, mine.main!.text, stored.main!.text);
  return all.map((outing) => restamp(outing, text)) as typeof all;
}

/** Un côté a échangé les deux traces, l'autre écrit encore pour l'ancienne principale. */
const swappedAway = (base: SavedOuting, side: SavedOuting, other: SavedOuting) =>
  !!base.main && !!side.variant && dropReliefBlock(side.variant.text) === positions(base)!.text && sameValue(positions(other), positions(base));

/** Ce que l'autre côté a saisi (cotation, demi-tour) suit cette trace, devenue variante. */
function keptForVariant(base: SavedOuting, side: SavedOuting, other: SavedOuting, variant: NonNullable<SavedOuting["variant"]>): Partial<SavedOuting> {
  const out: Partial<SavedOuting> = {};
  let next = variant;
  if (!sameValue(base.rating, other.rating)) {
    const { scale, grade, source, year } = other.rating;
    next = { ...next, rating: { scale, grade, source, year } };
    out.rating = side.rating;
  }
  const turn = (outing: SavedOuting) => ({ checkpoint: outing.planB.checkpoint, limit: outing.planB.limit });
  if (!sameValue(turn(base), turn(other))) {
    next = { ...next, prep: { checkpoints: other.checkpoints, tooFar: other.tooFar, turn: turn(other) } };
    out.planB = { ...pickFields(base.planB, side.planB, other.planB), ...turn(side) };
  }
  return { ...out, variant: next };
}

/** Les journées telles qu'un écran les montrait. */
const journeys = (outing: SavedOuting) => [[...outing.nights].sort(), departure(outing), outing.dayStarts.slice(1).join().replace(/,+$/, "")];

/** Une coche Repli ou une décision posée sans avoir vu les nuits ou les départs de l'autre écran ne tient pas. */
function dropUnseenDays(base: SavedOuting, mine: SavedOuting, stored: SavedOuting, merged: SavedOuting) {
  const { prep } = merged;
  if (!prep || (parseDays(merged.details.days) ?? 1) < 2) return;
  const unseen = (of: (prep: Prep | null) => unknown) => !sameValue(journeys(sameValue(of(base.prep), of(mine.prep)) ? stored : mine), journeys(merged));
  if (unseen((p) => p?.checked.repli)) {
    delete prep.checked.repli;
    delete prep.checkedFor.repli;
  }
  if (prep.decision && unseen((p) => p?.decision?.at)) prep.decision = { ...prep.decision, seen: "" };
}

function mergeVersions(base: SavedOuting, mine: SavedOuting, stored: SavedOuting, savedAt: string): SavedOuting {
  const details = pickFields(base.details, mine.details, stored.details);
  // La date et la période s'excluent : elles viennent du même côté.
  const when = (outing: SavedOuting) => [outing.details.date, outing.prep?.period ?? null];
  const dated = sameValue(when(base), when(mine)) ? stored : mine;
  const prep = mergePrep(base.prep, mine.prep, stored.prep);

  const merged: SavedOuting = {
    ...pickFields(base, mine, stored),
    savedAt,
    done: mergeDone(base.done, mine.done, stored.done),
    details: { ...details, date: dated.details.date, checks: mergeChecks(base.details.checks, mine.details.checks, stored.details.checks, details.participants) },
    planB: pickFields(base.planB, mine.planB, stored.planB),
    timing: pickFields(base.timing, mine.timing, stored.timing),
    checklist: mergeRows((row) => row.label.toLocaleLowerCase("fr"), base.checklist, mine.checklist, stored.checklist, mergeItem(details.participants)).slice(0, ITEMS_MAX),
    // Jour par jour : un départ changé sur chaque écran garde les deux.
    dayStarts: Array.from({ length: Math.max(mine.dayStarts.length, stored.dayStarts.length) }, (_, i) => pick(base.dayStarts[i] ?? "", mine.dayStarts[i] ?? "", stored.dayStarts[i] ?? "")),
    pack: mergeRows((line) => line.name.toLocaleLowerCase("fr"), base.pack, mine.pack, stored.pack).slice(0, LINES_MAX),
    huts: mergeRows((hut) => String(hut.id), base.huts, mine.huts, stored.huts).slice(0, HUTS_MAX),
    prep: prep && { ...prep, period: dated.prep?.period ?? null },
  };

  // Les points de passage désignent des points du tracé : quand il change d'un côté, tout vient de ce côté.
  const side = !sameValue(positions(base), positions(mine)) ? mine : !sameValue(positions(base), positions(stored)) ? stored : null;
  if (side) {
    const { main, variant, checkpoints, tooFar, nights, dayStarts } = side;
    Object.assign(merged, { main, variant, checkpoints, tooFar, nights, dayStarts, planB: { ...merged.planB, checkpoint: side.planB.checkpoint } });
    const other = side === mine ? stored : mine;
    if (swappedAway(base, side, other)) Object.assign(merged, keptForVariant(base, side, other, variant!));
  }
  merged.nights = readNights(merged.nights, merged.checkpoints);
  dropUnseenDays(base, mine, stored, merged);
  // Les réponses d'un prénom que la fusion ne garde pas s'effacent.
  const grouped = withGroup(merged);
  // « Relire » n'a ni contenu ni base : cet appel ne fait que retirer les coches qui ne valent plus.
  return grouped.prep ? withContent(grouped, "relire", {}) : grouped;
}
