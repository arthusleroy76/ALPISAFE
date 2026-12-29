/**
 * Deux écrans écrivent la même sortie en entier, chacun depuis sa copie. La fusion à trois voies compare ce que cet
 * écran a lu ou écrit en dernier (`base`), ce qu'il veut écrire (`mine`) et ce qui est gardé sur l'appareil (`stored`).
 * Un champ que je n'ai pas changé vient du stockage, sinon le mien l'emporte. Sans dialogue de conflit.
 */
import { withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { EMPTY_PREP, PREP_STEPS, TERRAIN_MAX, type Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import { ITEMS_MAX } from "./checklist";
import { HUTS_MAX } from "./huts";
import { mergeChecks } from "./party-check";
import { LINES_MAX } from "./pack";
import { readSavedOuting, type SavedOuting } from "./saved";
import { readNights } from "./stages";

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

/** Ligne à ligne. Ce qui était là et qu'un des deux côtés a retiré reste retiré. */
function mergeRows<T>(key: (row: T) => string, base: T[], mine: T[], stored: T[]): T[] {
  const index = (rows: T[]) => new Map(rows.map((row) => [key(row), row]));
  const [before, here, there] = [index(base), index(mine), index(stored)];
  return [...new Set([...there.keys(), ...here.keys()])].flatMap((id) => {
    const [b, m, s] = [before.get(id), here.get(id), there.get(id)];
    if (b !== undefined && (m === undefined || s === undefined)) return [];
    if (m === undefined) return [s!];
    return [s === undefined ? m : pick(b, m, s)!];
  });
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
  return {
    ...pickFields(b, m, s),
    weather: pickFields(b.weather, m.weather, s.weather),
    bulletins: pickFields(b.bulletins, m.bulletins, s.bulletins),
    terrain: mergeRows((note) => note.id, b.terrain, m.terrain, s.terrain).slice(0, TERRAIN_MAX),
    basis: pickFields(b.basis, m.basis, s.basis),
    checked,
    checkedFor,
  };
}

/** Une version telle qu'elle se relit du stockage, pour comparer ce qui est comparable. */
const asStored = (outing: SavedOuting) => readSavedOuting(outing) ?? outing;

/** Deux versions qui ne diffèrent que par l'heure d'enregistrement. */
export const sameContent = (a: SavedOuting, b: SavedOuting) => sameValue({ ...asStored(a), savedAt: "" }, { ...asStored(b), savedAt: "" });

/** Rend `mine` quand personne d'autre n'a écrit. `savedAt` est celui du moment de l'écriture. */
export function mergeOutings(from: SavedOuting, wanted: SavedOuting, kept: SavedOuting, savedAt: string): SavedOuting {
  const base = asStored(from);
  const stored = asStored(kept);
  if (sameValue(base, stored)) return { ...wanted, savedAt };
  const mine = asStored(wanted);

  const details = pickFields(base.details, mine.details, stored.details);
  // La date et la période s'excluent : elles viennent du même côté.
  const when = (outing: SavedOuting) => [outing.details.date, outing.prep?.period ?? null];
  const dated = sameValue(when(base), when(mine)) ? stored : mine;
  const prep = mergePrep(base.prep, mine.prep, stored.prep);

  const merged: SavedOuting = {
    ...pickFields(base, mine, stored),
    savedAt,
    details: { ...details, date: dated.details.date, checks: mergeChecks(base.details.checks, mine.details.checks, stored.details.checks, details.participants) },
    planB: pickFields(base.planB, mine.planB, stored.planB),
    timing: pickFields(base.timing, mine.timing, stored.timing),
    checklist: mergeRows((row) => row.label.toLocaleLowerCase("fr"), base.checklist, mine.checklist, stored.checklist).slice(0, ITEMS_MAX),
    pack: mergeRows((line) => line.name.toLocaleLowerCase("fr"), base.pack, mine.pack, stored.pack).slice(0, LINES_MAX),
    huts: mergeRows((hut) => String(hut.id), base.huts, mine.huts, stored.huts).slice(0, HUTS_MAX),
    prep: prep && { ...prep, period: dated.prep?.period ?? null },
  };

  // Les points de passage désignent des points du tracé : quand il change d'un côté, tout vient de ce côté.
  const side = !sameValue(base.main, mine.main) ? mine : !sameValue(base.main, stored.main) ? stored : null;
  if (side) {
    const { main, variant, checkpoints, tooFar, nights, dayStarts } = side;
    Object.assign(merged, { main, variant, checkpoints, tooFar, nights, dayStarts, planB: { ...merged.planB, checkpoint: side.planB.checkpoint } });
  }
  merged.nights = readNights(merged.nights, merged.checkpoints);
  // « Relire » n'a ni contenu ni base : cet appel ne fait que retirer les coches qui ne valent plus.
  return merged.prep ? withContent(merged, "relire", {}) : merged;
}
