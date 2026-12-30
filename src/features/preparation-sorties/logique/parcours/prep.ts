/** Ce que le parcours guidé ajoute à une sortie : types, lecture défensive et clés. Conception : docs/refonte/2026-12-23-parcours-guide-design.md. */
import { STRUCTURE_ID } from "@/features/refuges/logique/favoris";
import { groupField, type Group } from "@/features/preparation-sorties/logique/groupe/group";
import { dangerNotesField, type DangerNotes } from "@/features/preparation-sorties/logique/dangers/notes";
import { rescueField, type Rescue } from "@/features/preparation-sorties/logique/secours/contact";
import { decisionField, type FinalDecision } from "./decision-lue";
import { PIECES } from "@/features/preparation-sorties/logique/sortie/party-check";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { daysKey, describeDate } from "@/features/preparation-sorties/logique/sortie/details";
import { isTimezone, number, record } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { ACTIVITIES, type ActivityId } from "@/features/preparation-sorties/logique/sortie/rating";
import { pointKey, readBulletins, type Bulletins } from "./bulletin";

export const PREP_STEPS = [
  { id: "lieu", label: "Lieu et date", title: "Où veux-tu aller ?", phrase: "Un massif suffit pour commencer. La date et le tracé peuvent venir plus tard." },
  { id: "meteo", label: "Météo", title: "Quelle météo surveiller ?", phrase: "La prévision du lieu, de la nuit au soir, en quatre créneaux." },
  { id: "conditions", label: "Conditions", title: "Que sait-on des conditions ?", phrase: "Ce que dit le bulletin, ce qui a été vu sur place, et ce que tu en penses." },
  { id: "organisation", label: "Organisation", title: "Comment s’organise la sortie ?", phrase: "De la veille au départ, avec qui tu pars et ce que tu emportes." },
  { id: "repli", label: "Repli", title: "Qu’est-ce qui ferait changer le plan ?", phrase: "Décide-le maintenant, au calme. Sur place, tu n’auras plus qu’à l’appliquer." },
  { id: "relire", label: "Relire", title: "Relire la préparation", phrase: "Ce que tu as noté, ce qu’il reste à vérifier, et ce qu’AlpiSafe n’évalue pas." },
] as const;

export type PrepStepId = (typeof PREP_STEPS)[number]["id"];
const STEP_IDS: readonly PrepStepId[] = PREP_STEPS.map((step) => step.id);

const KINDS = ["massif", "lieu", "itineraire", "gpx", "carte"] as const;
const SOURCES = ["alpisafe", "ign", "osm", "c2c", "gpx", "carte", "osm-way", "ch", "off"] as const;
export type PrepPlace = {
  kind: (typeof KINDS)[number];
  name: string;
  where: string;
  lat: number;
  lng: number;
  zoom: number;
  source: (typeof SOURCES)[number];
  url: string | null;
};
export type Period = { from: string; to: string };
/** Ce qui valait quand l'étape a été remplie : le lieu, et la date ou la période. */
/** `track` et `days` : l'empreinte de la trace et le nombre de jours, gardés pour le repli, dont les limites dépendent. */
export type Basis = { place: string; placeName: string; when: string; track?: string; days?: string };
/** Signes d'avalanche dits vus par l'auteur d'un retour. Aucune valeur « rien vu » : une liste vide ne dit rien. */
export const SIGNS = ["signe", "recente", "spontanee", "declenchement"] as const;
export type Sign = (typeof SIGNS)[number];
export type TerrainNote = { id: string; kind: "terrain" | "perso"; text: string; observedOn: string; area: string; source: string; addedOn: string; signs: Sign[] };
const BOOKINGS = ["a-faire", "demandee", "confirmee", "complet"] as const;
export type Booking = (typeof BOOKINGS)[number];
/** `planned` à `null` : pas répondu. « Non » est une réponse. `bookedHut` : le nom pour lequel la demande a été notée. */
export type Night = {
  planned: boolean | null; hut: string; booking: Booking; bookedFor: string; bookedHut: string;
  /** La fiche du catalogue, quand le refuge y a été choisi. */
  hutId?: string;
};

export const SLOT_IDS = ["nuit", "matin", "apres-midi", "soir"] as const;
export type SlotId = (typeof SLOT_IDS)[number];
type Reading = { value: number | null; time: number | null };
/** Un créneau de la journée lue, en valeurs brutes. `null` : non fourni. */
export type SlotCopy = {
  id: SlotId;
  missing: number;
  lowestTemperature: number | null;
  highestTemperature: number | null;
  strongestGust: Reading;
  precipitation: number | null;
  snowfall: number | null;
  lowestFreezing: number | null;
  highestFreezing: number | null;
  phenomena: { code: number; label: string; from: number; to: number }[];
};
/** `runAt` : heure de calcul du modèle en secondes, `null` si inconnue. */
export type WeatherCopy = { runAt: number | null; elevation: number | null; timezone: string; slots: SlotCopy[] };
export type WeatherRead = { askedAt: number; day: string; copy: WeatherCopy | null };

export type Prep = {
  place: PrepPlace | null;
  /** Jamais en même temps que `details.date`. */
  period: Period | null;
  step: PrepStepId;
  visited: PrepStepId[];
  later: PrepStepId[];
  weather: { read: WeatherRead | null; note: string };
  terrain: TerrainNote[];
  /** Le dernier extrait lu de chaque service d'avalanche. */
  bulletins: Bulletins;
  /**
   * Les zones de bulletin traversées par la trace, une entrée par service et zone, en plus de `bulletins`. Gardées
   * brutes et relues par `readZones` (zones.ts), pour la même raison que `relief`.
   */
  zones?: Record<string, unknown>;
  /**
   * Le terrain lu sous la trace, absent tant qu'il n'a pas été demandé. Gardé brut ici et relu par `readRelief`
   * là où il sert : son lecteur pèserait sur la carte, qui relit les sorties sans jamais l'afficher.
   */
  relief?: unknown;
  access: string;
  night: Night;
  triggers: string;
  /**
   * Valeurs du modèle aux altitudes de la trace, gardées telles quelles : `readTop` (weather-top.ts) les relit là où
   * elles s'affichent, pour que ce lecteur ne pèse pas sur la carte.
   */
  top?: unknown;
  basis: Partial<Record<PrepStepId, Basis>>;
  /** Heure à laquelle la personne a dit avoir vérifié l'étape. */
  checked: Partial<Record<PrepStepId, number>>;
  /** Empreinte de ce qui était écrit à ce moment : la coche ne vaut que pour ça. */
  checkedFor: Partial<Record<PrepStepId, string>>;
  /** Points de décision, gardés tels quels : `readDecisions` (decisions.ts) les relit là où ils s'affichent. */
  decisions?: unknown;
  /** Minutes de trajet depuis chez soi, telles que saisies. Aucun lieu de domicile n'est gardé. */
  travel?: string;
  /** Absent tant que rien n'est noté à côté d'un danger. */
  dangerNotes?: DangerNotes;
  /** L'activité reprise d'un itinéraire. Différente de celle de la sortie : la personne a choisi. */
  activityFromRoute?: ActivityId;
  /** Proche à prévenir et moyens emportés : absent tant que rien n'est noté. */
  rescue?: Rescue;
  /** « Je la maintiens » ou « Je l'adapte », notée à « Relire ». */
  decision?: FinalDecision;
  /** Ce qui est noté sur chaque membre du groupe. Reste sur l'appareil. */
  group?: Group;
};

export const EMPTY_PREP: Prep = {
  place: null, period: null, step: "lieu", visited: [], later: [], weather: { read: null, note: "" }, terrain: [], bulletins: {}, access: "",
  night: { planned: null, hut: "", booking: "a-faire", bookedFor: "", bookedHut: "" }, triggers: "", basis: {}, checked: {}, checkedFor: {},
};

export const PLACE_NAME_MAX = 120;
export const NOTE_MAX = 600;
export const TERRAIN_TEXT_MAX = 1000;
export const TERRAIN_MAX = 50;
export const TERRAIN_AREA_MAX = 80;
export const TERRAIN_SOURCE_MAX = 200;
export const HUT_MAX = 120;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const oneOf = <T extends string>(values: readonly T[], value: unknown) => values.find((item) => item === value);
export const isDay = (value: unknown): value is string => typeof value === "string" && describeDate(value, "") !== null;
const day = (value: unknown) => (isDay(value) ? value : "");
const within = (value: unknown, min: number, max: number) => {
  const found = number(value);
  return found !== null && found >= min && found <= max ? found : null;
};

function readPlace(value: unknown): PrepPlace | null {
  const data = record(value);
  if (!data) return null;
  const kind = oneOf(KINDS, data.kind);
  const source = oneOf(SOURCES, data.source);
  const name = text(data.name, PLACE_NAME_MAX);
  const lat = within(data.lat, -90, 90);
  const lng = within(data.lng, -180, 180);
  if (!kind || !source || !name.trim() || lat === null || lng === null) return null;
  const url = text(data.url, 500);
  return { kind, name, where: text(data.where, PLACE_NAME_MAX), lat, lng, zoom: within(data.zoom, 0, 22) ?? 11, source, url: url.startsWith("https://") ? url : null };
}

function readPeriod(value: unknown): Period | null {
  const data = record(value);
  return data && isDay(data.from) && isDay(data.to) && data.from <= data.to ? { from: data.from, to: data.to } : null;
}

const nullable = (value: unknown) => value === null || number(value) !== null;

function readSlot(value: unknown, id: SlotId): SlotCopy | null {
  const data = record(value);
  const gust = record(data?.strongestGust);
  const values = ["lowestTemperature", "highestTemperature", "precipitation", "snowfall", "lowestFreezing", "highestFreezing"] as const;
  if (!data || data.id !== id || !gust || number(data.missing) === null || !values.every((key) => nullable(data[key])) || !nullable(gust.value) || !nullable(gust.time)) return null;
  const phenomena = list(data.phenomena).slice(0, 24).flatMap((item) => {
    const { code, label, from, to } = record(item) ?? {};
    return number(code) !== null && number(from) !== null && number(to) !== null ? [{ code: code as number, label: text(label, 60), from: from as number, to: to as number }] : [];
  });
  return {
    id,
    missing: data.missing as number,
    ...(Object.fromEntries(values.map((key) => [key, data[key]])) as Pick<SlotCopy, (typeof values)[number]>),
    strongestGust: { value: gust.value as number | null, time: gust.time as number | null },
    phenomena,
  };
}

function readCopy(value: unknown): WeatherCopy | null {
  const data = record(value);
  if (!data || !isTimezone(data.timezone) || !nullable(data.runAt) || !nullable(data.elevation)) return null;
  const raw = list(data.slots);
  const slots = SLOT_IDS.flatMap((id, i) => readSlot(raw[i], id) ?? []);
  if (raw.length !== SLOT_IDS.length || slots.length !== SLOT_IDS.length) return null;
  return { runAt: data.runAt as number | null, elevation: data.elevation as number | null, timezone: data.timezone, slots };
}

function readWeather(value: unknown): Prep["weather"] {
  const data = record(value);
  const read = record(data?.read);
  const askedAt = number(read?.askedAt);
  return {
    read: askedAt !== null && askedAt > 0 && isDay(read?.day) ? { askedAt, day: read.day, copy: readCopy(read.copy) } : null,
    note: text(data?.note, NOTE_MAX),
  };
}

function readNote(value: unknown, index: number): TerrainNote[] {
  const data = record(value);
  const body = text(data?.text, TERRAIN_TEXT_MAX);
  if (!data || !body.trim()) return [];
  return [{
    id: text(data.id, 40) || `note-${index}`,
    kind: data.kind === "terrain" ? "terrain" : "perso",
    text: body,
    observedOn: day(data.observedOn),
    area: text(data.area, TERRAIN_AREA_MAX),
    source: text(data.source, TERRAIN_SOURCE_MAX),
    addedOn: text(data.addedOn, 30),
    signs: SIGNS.filter((sign) => list(data.signs).includes(sign)),
  }];
}

function readNight(value: unknown): Night {
  const data = record(value);
  const hut = text(data?.hut, HUT_MAX);
  const booking = oneOf(BOOKINGS, data?.booking) ?? "a-faire";
  const hutId = typeof data?.hutId === "string" && STRUCTURE_ID.test(data.hutId) ? data.hutId : null;
  return { planned: typeof data?.planned === "boolean" ? data.planned : null, hut, booking, bookedFor: day(data?.bookedFor), bookedHut: text(data?.bookedHut ?? (booking === "a-faire" ? "" : hut), HUT_MAX), ...(hutId && { hutId }) };
}

const readSteps = (value: unknown) => [...new Set(list(value).flatMap((item) => oneOf(STEP_IDS, item) ?? []))];

function perStep<T>(value: unknown, read: (item: unknown) => T | null): Partial<Record<PrepStepId, T>> {
  const data = record(value);
  return Object.fromEntries(STEP_IDS.flatMap((id) => {
    const item = data?.[id] === undefined ? null : read(data[id]);
    return item === null ? [] : [[id, item]];
  }));
}

function readBasis(value: unknown): Basis | null {
  const { place, placeName, when, track, days } = record(value) ?? {};
  return typeof place === "string" && typeof placeName === "string" && typeof when === "string"
    ? { place: place.slice(0, 40), placeName: placeName.slice(0, PLACE_NAME_MAX), when: when.slice(0, 21), ...(typeof track === "string" && { track: track.slice(0, 20) }), ...(typeof days === "string" && { days: days.slice(0, 4) }) }
    : null;
}

function routeActivityField(value: unknown): { activityFromRoute?: ActivityId } {
  const found = ACTIVITIES.find(({ id }) => id === value)?.id;
  return found ? { activityFromRoute: found } : {};
}

/** `null` : la sortie n'a pas de préparation. Ce qui est abîmé est écarté morceau par morceau. */
export function readPrep(value: unknown): Prep | null {
  const data = record(value);
  if (!data || Array.isArray(value)) return null;
  return {
    ...(record(data.relief) && { relief: data.relief }),
    ...(record(data.zones) && { zones: record(data.zones)! }),
    ...(record(data.top) && { top: data.top }),
    ...(record(data.decisions) && { decisions: data.decisions }),
    ...(typeof data.travel === "string" && { travel: data.travel.slice(0, 6) }),
    place: readPlace(data.place),
    period: readPeriod(data.period),
    step: oneOf(STEP_IDS, data.step) ?? "lieu",
    visited: readSteps(data.visited),
    later: readSteps(data.later),
    weather: readWeather(data.weather),
    terrain: list(data.terrain).flatMap(readNote).slice(0, TERRAIN_MAX),
    bulletins: readBulletins(data.bulletins),
    access: text(data.access, NOTE_MAX),
    night: readNight(data.night),
    triggers: text(data.triggers, NOTE_MAX),
    basis: perStep(data.basis, readBasis),
    checked: perStep(data.checked, number),
    checkedFor: perStep(data.checkedFor, (item) => (typeof item === "string" ? item.slice(0, 20) : null)),
    ...dangerNotesField(data.dangerNotes),
    ...routeActivityField(data.activityFromRoute),
    ...rescueField(data.rescue),
    ...decisionField(data.decision),
    ...groupField(data.group),
  };
}

export const placeKey = (place: PrepPlace | null) => (place ? pointKey(place) : "");

export const whenKey = (date: string, period: Period | null) => (isDay(date) ? date : period ? `${period.from}/${period.to}` : "");

export function basisOf({ prep, details }: SavedOuting): Basis {
  return { place: placeKey(prep?.place ?? null), placeName: prep?.place?.name ?? "", when: whenKey(details.date, prep?.period ?? null) };
}

export function prepHref(step: PrepStepId, id?: string | null): string {
  const path = step === "lieu" ? "/fr/preparer" : `/fr/preparer/${step}`;
  return id ? `${path}?sortie=${encodeURIComponent(id)}` : path;
}

/** Ce que la personne a écrit pour une étape, ou `null` quand elle n'a rien écrit. */
export function stepContent({ prep, details, timing, planB }: SavedOuting, step: PrepStepId): unknown[] | null {
  const { place, weather, terrain, access, night, triggers } = prep ?? EMPTY_PREP;
  switch (step) {
    case "lieu": return place ? [placeKey(place)] : null;
    case "meteo": return weather.read || weather.note.trim() ? [weather.read?.askedAt, weather.note] : null;
    case "conditions": return terrain.length ? terrain.map((n) => [n.id, n.kind, n.text, n.observedOn, n.area, n.source, ...(n.signs.length ? [n.signs] : [])]) : null;
    case "organisation":
      return access.trim() || night.planned !== null || night.hut.trim() || night.booking !== "a-faire" || details.participants.length || timing.start
        ? [access, night.planned, night.hut, night.booking, night.bookedFor, details.participants, timing.start, ...(night.hutId ? [night.hutId] : [])]
        : null;
    // Les décisions ne s'ajoutent que quand il y en a : l'empreinte d'une ancienne sortie ne change pas.
    case "repli": return triggers.trim() || planB.note.trim() || planB.limit || prep?.decisions
      ? [triggers, planB.note, planB.limit, planB.checkpoint, ...(prep?.decisions ? [prep.decisions] : [])]
      : null;
    case "relire": return null;
  }
}

/** Empreinte courte (FNV-1a) d'un texte. */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5;
  for (const char of value) hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193);
  return (hash >>> 0).toString(36);
}

let stamped: { text: string; stamp: string } | null = null;

/** L'empreinte d'une trace, gardée : ce fichier peut peser plusieurs mégaoctets et se demande à chaque rendu. */
export function trackStamp(text: string): string {
  if (stamped?.text !== text) stamped = { text, stamp: fingerprint(text) };
  return stamped.stamp;
}

/** Empreinte du lieu, de la date et du contenu d'une étape ; pour Conditions, des bulletins lus aussi. */
export function stepSignature(outing: SavedOuting, step: PrepStepId): string {
  const { place, when } = basisOf(outing);
  const reads = step === "conditions" ? [...Object.values(outing.prep?.bulletins ?? {}), ...Object.values(outing.prep?.zones ?? {})].map((read) => (read as { readAt?: number }).readAt).sort() : [];
  // Ajoutées seulement quand il y en a : sans déclaration, l'empreinte d'une coche déjà posée ne change pas.
  const { participants, checks } = outing.details;
  const declared = step === "organisation" ? participants.map((name) => PIECES.map((piece) => checks[name]?.[piece.id] ?? "")) : [];
  // Plusieurs jours changent le retour et l'organisation ; un seul jour n'ajoute rien, l'empreinte d'avant tient.
  const several = step === "organisation" || step === "repli" ? daysKey(outing.details.days) : "1";
  const extra = [...(reads.length ? [reads] : []), ...(declared.flat().some(Boolean) ? [declared] : []), ...(several === "1" ? [] : [several])];
  return fingerprint(JSON.stringify([place, when, stepContent(outing, step), ...extra]));
}

/** Ce qu'une coche garde. La marque « j » dit que le nombre de jours y est compté. */
export const checkMark = (outing: SavedOuting, step: PrepStepId) => `${step === "conditions" ? "" : "j"}${stepSignature(outing, step)}`;

/** À la lecture : une coche posée sans le nombre de jours vaut encore, pour les jours notés à ce moment. */
export function upgradeChecks(outing: SavedOuting): SavedOuting {
  if (!outing.prep) return outing;
  const checkedFor = { ...outing.prep.checkedFor };
  const before = { ...outing, details: { ...outing.details, days: "" } };
  for (const step of ["organisation", "repli"] as const) {
    if (checkedFor[step] === stepSignature(before, step)) checkedFor[step] = checkMark(outing, step);
  }
  return { ...outing, prep: { ...outing.prep, checkedFor } };
}

export const CHECKABLE: readonly PrepStepId[] = ["conditions", "organisation", "repli"];
