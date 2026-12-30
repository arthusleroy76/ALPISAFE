/** Les modifications d'une préparation, sans stockage ni écran. Aucune n'efface une note. */
import { withGroup } from "@/features/preparation-sorties/logique/groupe/group";
import { parseGpx } from "@/shared/gpx/parse";
import { AREA_MAX, daysKey, EMPTY_DETAILS, type Details } from "@/features/preparation-sorties/logique/sortie/details";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { SAVED_VERSION, TITLE_MAX, type SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { DEFAULT_TIMING, type Timing } from "@/features/preparation-sorties/logique/sortie/schedule";
import { prepStates } from "./states";
import { applyOutcome, type Outcome } from "@/features/preparation-sorties/logique/sortie/status";
import { EMPTY_PLAN_B, type PlanB } from "@/features/preparation-sorties/logique/sortie/turnaround";
import type { BulletinExtract } from "./bulletin";
import {
  basisOf, CHECKABLE, EMPTY_PREP, isDay, trackStamp, placeKey, PLACE_NAME_MAX, stepContent, checkMark, whenKey,
  type Basis, type Period, type Prep, type PrepPlace, type PrepStepId, type TerrainNote, type WeatherCopy,
} from "./prep";

export function newDraft(place: PrepPlace, now: Date, id: string): SavedOuting {
  return {
    version: SAVED_VERSION,
    id,
    savedAt: now.toISOString(),
    title: place.name.slice(0, TITLE_MAX),
    status: "preparation",
    done: null,
    main: null,
    variant: null,
    timing: DEFAULT_TIMING,
    checkpoints: [],
    tooFar: 0,
    planB: EMPTY_PLAN_B,
    rating: EMPTY_RATING,
    details: { ...EMPTY_DETAILS, area: place.name.slice(0, AREA_MAX) },
    checklist: [],
    pack: [],
    huts: [],
    nights: [],
    dayStarts: [],
    prep: { ...EMPTY_PREP, place, visited: ["lieu"] },
  };
}

function trackStartPlace(outing: SavedOuting): PrepPlace | null {
  try {
    const first = outing.main && parseGpx(outing.main.text).segments[0]?.points[0];
    if (!first) return null;
    const name = (outing.details.area.trim() || outing.title).slice(0, PLACE_NAME_MAX);
    return { kind: "gpx", name, where: "", lat: first.lat, lng: first.lon, zoom: 12, source: "gpx", url: null };
  } catch {
    return null;
  }
}

/** Une sortie d'avant le parcours prend le départ de sa trace comme lieu. */
export function openInPrep(outing: SavedOuting): SavedOuting {
  // Une préparation sans lieu vient de la carte, qui y range les heures d'un point de demi-tour quitté.
  if (outing.prep?.place) return outing;
  const place = trackStartPlace(outing);
  if (outing.prep && !place) return outing;
  const opened = { ...outing, prep: { ...(outing.prep ?? EMPTY_PREP), place, visited: [...new Set(["lieu" as const, ...(outing.prep?.visited ?? [])])] } };
  return place ? withBasis(opened, { ...opened.prep.basis, lieu: basisOf(opened) }) : opened;
}

const prepOf = (outing: SavedOuting): Prep => outing.prep ?? EMPTY_PREP;

/** Ce qui dépend du lieu ou de la date : l'organisation n'en dépend que par l'accès et le refuge. */
function isBound(outing: SavedOuting, step: PrepStepId): boolean {
  if (step === "lieu") return outing.main !== null;
  if (step === "organisation") return !!(prepOf(outing).access.trim() || prepOf(outing).night.hut.trim());
  if (step === "repli") return !!(prepOf(outing).triggers.trim() || outing.planB.note.trim() || outing.planB.limit || prepOf(outing).decisions);
  return (step === "meteo" || step === "conditions") && stepContent(outing, step) !== null;
}

/** Le repli garde aussi la trace et le nombre de jours : ses limites et ses points de décision en dépendent. */
const basisFor = (outing: SavedOuting, step: PrepStepId): Basis =>
  step === "repli" ? { ...basisOf(outing), days: daysKey(outing.details.days), ...(outing.main && { track: trackStamp(outing.main.text) }) } : basisOf(outing);

function withBasis(outing: SavedOuting, basis: Prep["basis"]): SavedOuting {
  return { ...outing, prep: { ...prepOf(outing), basis } };
}

/** Un texte écrit sans base (depuis la carte) prend celle d'avant le changement. */
function anchor(outing: SavedOuting): SavedOuting {
  const basis = { ...prepOf(outing).basis };
  for (const step of ["lieu", "meteo", "conditions", "organisation", "repli"] as const) if (isBound(outing, step)) basis[step] ??= basisFor(outing, step);
  return withBasis(outing, basis);
}

/** Retire les coches qui ne valent plus : elles ne reviennent pas si l'on revient en arrière. */
export function sweep(outing: SavedOuting): SavedOuting {
  const prep = prepOf(outing);
  const checked = { ...prep.checked };
  const checkedFor = { ...prep.checkedFor };
  for (const step of CHECKABLE) {
    if (checked[step] === undefined || checkedFor[step] === checkMark(outing, step)) continue;
    delete checked[step];
    delete checkedFor[step];
  }
  return { ...outing, prep: { ...prep, checked, checkedFor } };
}

export function withPlace(outing: SavedOuting, place: PrepPlace): SavedOuting {
  const before = anchor(outing);
  const old = prepOf(before).place?.name;
  // Le titre et le secteur sont plus courts qu'un nom de lieu : on compare à l'ancien nom coupé à leur taille.
  const follows = (value: string, max: number) => !value.trim() || value === old?.slice(0, max);
  return sweep({
    ...before,
    title: follows(before.title, TITLE_MAX) ? place.name.slice(0, TITLE_MAX) : before.title,
    details: { ...before.details, area: follows(before.details.area, AREA_MAX) ? place.name.slice(0, AREA_MAX) : before.details.area },
    prep: { ...prepOf(before), place },
  });
}

/** Ce qui désignait des points de l'ancienne trace ne vaut plus pour une autre. */
function withMain(outing: SavedOuting, main: SavedOuting["main"]): SavedOuting {
  return { ...outing, main, variant: null, checkpoints: [], tooFar: 0, nights: [], dayStarts: [], planB: { ...outing.planB, checkpoint: "" } };
}

export function withTrack(outing: SavedOuting, main: NonNullable<SavedOuting["main"]>, place: PrepPlace): SavedOuting {
  const next = withMain(withPlace(outing, place), main);
  return sweep(withBasis(next, { ...prepOf(next).basis, lieu: basisOf(next) }));
}

export function withoutTrack(outing: SavedOuting): SavedOuting {
  const basis = { ...prepOf(outing).basis };
  delete basis.lieu;
  return sweep(withBasis(withMain(outing, null), basis));
}

export type When = { date: string } | { period: Period } | null;

export function withWhen(outing: SavedOuting, when: When): SavedOuting {
  const before = anchor(outing);
  const date = when && "date" in when && isDay(when.date) ? when.date : "";
  const period = when && "period" in when && isDay(when.period.from) && isDay(when.period.to) && when.period.from <= when.period.to ? when.period : null;
  const now = whenKey(date, period);
  const basis = { ...prepOf(before).basis };
  // Des notes écrites sans date adoptent la première posée : c'est à la suivante qu'elles seront à revoir.
  if (basis.conditions && !basis.conditions.when) basis.conditions = { ...basis.conditions, when: now };
  if (basis.repli && !basis.repli.when) basis.repli = { ...basis.repli, when: now };
  return sweep({
    ...before,
    status: before.status === "reportee" && now ? applyOutcome("new-date", { status: before.status, date: "" }, date).status : before.status,
    details: { ...before.details, date },
    prep: { ...prepOf(before), period, basis },
  });
}

/** Un report ou une annulation remplace « maintenue » et « à adapter », sans effacer ce que la personne a écrit. */
function dropChoice(outing: SavedOuting): SavedOuting {
  const decision = outing.prep?.decision;
  if (!decision) return outing;
  const prep: Prep = { ...prepOf(outing) };
  delete prep.decision;
  return { ...outing, prep: decision.change.trim() ? { ...prep, decision: { ...decision, choice: null } } : prep };
}

/** Le nombre de jours tel que saisi, même illisible. Rien n'est balayé : en cours de frappe, une coche doit pouvoir revenir. */
export function withDays(outing: SavedOuting, days: string): SavedOuting {
  const before = anchor(outing);
  const basis = { ...prepOf(before).basis };
  // Des limites notées avant que les jours soient gardés valaient pour ceux d'avant ce changement.
  if (basis.repli && basis.repli.days === undefined) basis.repli = { ...basis.repli, days: daysKey(outing.details.days) };
  return withBasis({ ...before, details: { ...before.details, days } }, basis);
}

/** Reporter vide la date ; annuler garde tout. Dans les deux cas la préparation reste modifiable. */
export function withOutcome(outing: SavedOuting, outcome: Outcome, newDate = ""): SavedOuting {
  const { status } = applyOutcome(outcome, { status: outing.status, date: outing.details.date }, newDate);
  if (outcome === "draft") return { ...outing, status };
  const next = dropChoice(outing);
  if (outcome === "no-date") return { ...withWhen(next, null), status };
  if (outcome === "new-date") return { ...withWhen(next, { date: newDate }), status };
  return { ...next, status };
}

export type ContentPatch = { prep?: Partial<Prep>; details?: Partial<Details>; planB?: Partial<PlanB>; timing?: Partial<Timing> };

export function withContent(outing: SavedOuting, step: PrepStepId, patch: ContentPatch): SavedOuting {
  const prep: Prep = { ...prepOf(outing), ...patch.prep };
  const { booking } = prep.night;
  if (booking === "a-faire") prep.night = { ...prep.night, bookedFor: "", bookedHut: "" };
  else if (booking !== prepOf(outing).night.booking) prep.night = { ...prep.night, bookedFor: outing.details.date, bookedHut: prep.night.hut };
  const next: SavedOuting = {
    ...outing,
    details: { ...outing.details, ...patch.details },
    planB: { ...outing.planB, ...patch.planB },
    timing: { ...outing.timing, ...patch.timing },
    prep,
  };
  if (stepContent(next, step) !== null) prep.later = prep.later.filter((id) => id !== step);
  const basis = { ...prep.basis };
  if (isBound(next, step)) basis[step] ??= basisFor(next, step);
  else delete basis[step];
  return sweep(withBasis(patch.details?.participants ? withGroup(next) : next, basis));
}

/** « C'est toujours valable » : ce qui est noté vaut pour le lieu et la date d'aujourd'hui. */
export function confirmStep(outing: SavedOuting, step: PrepStepId): SavedOuting {
  const prep = prepOf(outing);
  const booked = step === "organisation" && (prep.night.booking === "demandee" || prep.night.booking === "confirmee");
  const basis = { ...prep.basis };
  if (isBound(outing, step)) basis[step] = basisFor(outing, step);
  else delete basis[step];
  return sweep({ ...outing, prep: { ...prep, basis, night: booked ? { ...prep.night, bookedFor: outing.details.date } : prep.night } });
}

/** Seulement sur une étape écrite, et jamais sur la météo : une prévision se relit. */
export function checkStep(outing: SavedOuting, step: PrepStepId, at: number): SavedOuting {
  const prep = prepOf(outing);
  if (!CHECKABLE.includes(step) || stepContent(outing, step) === null) return outing;
  if (step === "organisation" && prep.night.planned && prep.night.booking === "complet") return outing;
  return { ...outing, prep: { ...prep, checked: { ...prep.checked, [step]: at }, checkedFor: { ...prep.checkedFor, [step]: checkMark(outing, step) } } };
}

/** Ce que « Valider et continuer » peut valider : une étape remplie, à valider, sans rien à revoir. */
export const canValidate = (outing: SavedOuting, step: PrepStepId) => outing.status !== "faite" && CHECKABLE.includes(step) && prepStates(outing)[step].state === "renseignee";

export function uncheckStep(outing: SavedOuting, step: PrepStepId): SavedOuting {
  const prep = prepOf(outing);
  const checked = { ...prep.checked };
  const checkedFor = { ...prep.checkedFor };
  delete checked[step];
  delete checkedFor[step];
  return { ...outing, prep: { ...prep, checked, checkedFor } };
}

export function withForecastRead(outing: SavedOuting, askedAt: number, day: string, copy: WeatherCopy | null = null): SavedOuting {
  const prep = prepOf(outing);
  const basis = basisOf(outing);
  // La date a pu changer pendant la lecture : la base porte le jour réellement lu.
  const read = outing.details.date && outing.details.date !== day ? { ...basis, when: day } : basis;
  return {
    ...outing,
    prep: {
      ...prep,
      weather: { ...prep.weather, read: { askedAt, day, copy } },
      later: prep.later.filter((id) => id !== "meteo"),
      basis: { ...prep.basis, meteo: read },
    },
  };
}

/** Ne coche rien. Un bulletin lu après « J'ai vérifié » retire la coche : elle ne portait pas sur lui. */
export function withBulletinRead(outing: SavedOuting, extract: BulletinExtract): SavedOuting {
  const prep = prepOf(outing);
  // Le lieu a pu changer pendant la lecture.
  if (extract.place !== placeKey(prep.place)) return outing;
  return sweep({ ...outing, prep: { ...prep, bulletins: { ...prep.bulletins, [extract.service]: extract } } });
}

export function markLater(outing: SavedOuting, step: PrepStepId): SavedOuting {
  const prep = prepOf(outing);
  return {
    ...outing,
    prep: { ...prep, later: prep.later.includes(step) ? prep.later : [...prep.later, step], visited: prep.visited.includes(step) ? prep.visited : [...prep.visited, step] },
  };
}

/** Rend la même sortie quand rien ne change, pour ne pas l'enregistrer pour rien. */
export function visit(outing: SavedOuting, step: PrepStepId): SavedOuting {
  const prep = prepOf(outing);
  const known = prep.visited.includes(step);
  if (known && prep.step === step) return outing;
  return { ...outing, prep: { ...prep, step, visited: known ? prep.visited : [...prep.visited, step] } };
}

const plain = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const letters = (name: string) => plain(name).replace(/\s/g, "");
/** « 2 » dans « Cabane 2 », « B » dans « Refuge B » : là, un seul signe suffit à changer de refuge. */
const marks = (name: string) => plain(name).split(/\s+/).filter((word) => word.length === 1 || /\d/.test(word)).join(" ");

/** Une ou deux lettres changées, ajoutées ou retirées, sans toucher à un numéro ni à une lettre seule. */
function isSmallFix(before: string, after: string): boolean {
  if (marks(before) !== marks(after)) return false;
  const from = letters(before);
  const to = letters(after);
  let row = Array.from({ length: to.length + 1 }, (_, i) => i);
  for (let i = 1; i <= from.length; i++) {
    const next = [i];
    for (let j = 1; j <= to.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1));
    row = next;
  }
  return row[to.length] <= 2;
}

/** Nom écrit à la main, à la sortie du champ : la demande notée pour un autre refuge repasse à « À faire ». */
export function settleHut(outing: SavedOuting): SavedOuting {
  const prep = prepOf(outing);
  const { night } = prep;
  if (night.booking === "a-faire" || !night.hut.trim()) return outing;
  if (!night.bookedHut.trim()) return { ...outing, prep: { ...prep, night: { ...night, bookedHut: night.hut } } };
  return isSmallFix(night.bookedHut, night.hut) ? outing : withContent(outing, "organisation", { prep: { night: { ...night, booking: "a-faire" } } });
}

/** Remet une note supprimée à sa place, avec la base qu'elle avait : ce qui était à revoir le reste. */
export function restoreNote(outing: SavedOuting, note: TerrainNote, at: number, basis?: Basis): SavedOuting {
  const list = prepOf(outing).terrain;
  const next = withContent(outing, "conditions", { prep: { terrain: [...list.slice(0, at), note, ...list.slice(at)] } });
  return list.length || !basis ? next : sweep(withBasis(next, { ...prepOf(next).basis, conditions: basis }));
}

/** Un autre refuge n'a pas la réservation du premier. Deux fiches de même nom sont deux refuges. */
export function chooseHut(outing: SavedOuting, hut: string, hutId?: string): SavedOuting {
  const { night } = prepOf(outing);
  const same = night.hut === hut && (!hutId || !night.hutId || hutId === night.hutId);
  if (same && (!hutId || night.hutId === hutId)) return outing;
  const rest: Partial<typeof night> = { ...night };
  delete rest.hutId;
  const next = { ...(rest as typeof night), hut, ...(hutId && { hutId }) };
  return withContent(outing, "organisation", { prep: { night: same ? next : { ...next, booking: "a-faire", bookedFor: "" } } });
}

/** « Reprendre cette sortie » : seul l'état change, la date et la période restent. */
export const resume = (outing: SavedOuting): SavedOuting => ({ ...outing, status: "preparation" });
