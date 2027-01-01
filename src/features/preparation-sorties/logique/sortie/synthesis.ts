/**
 * La synthèse d'une sortie : ce qu'AlpiSafe sait déjà, rubrique par rubrique, avec sa source et sa date,
 * et ce qu'il ne sait pas. Calculs purs : les données arrivent déjà chargées (ou absentes), rien n'est demandé ici.
 * Jamais un verdict : le bulletin et la trace sont posés côte à côte, la personne les croise.
 */
import { computeStats } from "@/shared/trace/stats";
import { fromRelief } from "./altitude-source";
import { isDrawn } from "./drawn";
import type { ZoneStanding } from "@/features/preparation-sorties/logique/parcours/zones";
import { synthesisTexts } from "@/shared/i18n/synthesis";
import { BRA_WORDS, type Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { bulletinState, type Bulletin } from "@/features/meteo-avalanches/avalanches/logique/common";
import type { ParsedGpx } from "@/shared/gpx/types";
import { ASPECT_MIN_SLOPE, ASPECTS, ASPECT_WORDS, sectorOf, type Aspect } from "@/features/carte/relief/aspect";
import type { KeptHut } from "./huts";
import { hutSources } from "./huts-texte";

export type AvalancheState = "valable" | "expire" | "a-venir";

/** Un bulletin ramené à ce que la synthèse montre, quelle que soit sa source. */
export type AvalancheEntry = {
  source: string;
  area: string | null;
  state: AvalancheState;
  levels: string[];
  publishedAt: number | null;
  validFrom: number | null;
  validTo: number;
  /** Altitudes citées par le bulletin, telles qu'écrites. */
  elevations: string[];
  /** Orientations citées par le bulletin, telles qu'écrites. */
  aspects: string[];
  timeZone: string;
};

const unique = (list: Array<string | null | undefined>) => [...new Set(list.filter((item): item is string => !!item))];

export function eawsEntry(bulletin: Bulletin, source: string, now: number, timeZone: string): AvalancheEntry {
  return {
    source,
    area: bulletin.regions.join(", ") || null,
    state: bulletinState(bulletin, now),
    levels: bulletin.ratings.map(({ level, word, subdivision }) => (level === null ? word : `Degré ${level}${subdivision} sur 5 : ${word}`)),
    publishedAt: bulletin.publishedAt,
    validFrom: bulletin.validFrom,
    validTo: bulletin.validTo,
    elevations: unique([...bulletin.ratings.map((rating) => rating.elevation), ...bulletin.problems.map((problem) => problem.elevation)]),
    aspects: unique(bulletin.problems.flatMap((problem) => problem.aspects)),
    timeZone,
  };
}

export function braEntry(bra: Bra, now: number): AvalancheEntry {
  return {
    source: "Météo-France (BERA)",
    area: bra.massif,
    state: now < bra.validTo ? "valable" : "expire",
    levels: bra.levels.map(({ level }) => `Degré ${level} sur 5 : ${BRA_WORDS[level]}`),
    publishedAt: bra.publishedAt,
    validFrom: null,
    validTo: bra.validTo,
    elevations: unique(bra.levels.map((level) => level.where)),
    aspects: bra.aspects,
    timeZone: "Europe/Paris",
  };
}

export function trackAltitudes(gpx: ParsedGpx): { min: number; max: number } | null {
  const values = gpx.segments.flatMap((segment) => segment.points.map((point) => point.ele)).filter((ele): ele is number => ele !== null);
  return values.length ? { min: Math.round(Math.min(...values)), max: Math.round(Math.max(...values)) } : null;
}

const SAMPLE_OFFSET_M = 15;
/** Un versant est cité dès qu'un point le porte : un couloir court ne doit pas disparaître du calcul. */
export const MIN_POINTS_PER_ASPECT = 1;

/** Les versants à `ASPECT_MIN_SLOPE` degrés ou plus sous les points de la trace, par la pente de Horn simplifiée (4 voisins). */
export function trackAspects(points: Array<{ lat: number; lon: number }>, sampleAt: (at: { lat: number; lon: number }) => number | null): { aspects: Aspect[]; unreadable: number } {
  const counts = new Map<Aspect, number>();
  let unreadable = 0;
  const minTan = Math.tan((ASPECT_MIN_SLOPE * Math.PI) / 180);
  for (const { lat, lon } of points) {
    const dLat = SAMPLE_OFFSET_M / 111_320;
    const dLon = SAMPLE_OFFSET_M / (111_320 * Math.cos((lat * Math.PI) / 180));
    const [east, west, north, south] = [sampleAt({ lat, lon: lon + dLon }), sampleAt({ lat, lon: lon - dLon }), sampleAt({ lat: lat + dLat, lon }), sampleAt({ lat: lat - dLat, lon })];
    if (east === null || west === null || north === null || south === null) {
      unreadable += 1;
      continue;
    }
    const gradEast = (east - west) / (2 * SAMPLE_OFFSET_M);
    const gradNorth = (north - south) / (2 * SAMPLE_OFFSET_M);
    if (Math.hypot(gradEast, gradNorth) < minTan) continue;
    // Le versant regarde vers où il descend.
    const bearing = (Math.atan2(-gradEast, -gradNorth) * 180) / Math.PI;
    const aspect = sectorOf(bearing);
    counts.set(aspect, (counts.get(aspect) ?? 0) + 1);
  }
  return { aspects: ASPECTS.filter((aspect) => (counts.get(aspect) ?? 0) >= MIN_POINTS_PER_ASPECT), unreadable };
}

/** Lettres d'orientation comme dans les bulletins français : S-O, O, N-O s'écrivent SO, O, NO. */
const FRENCH_LETTERS: Record<Aspect, string> = { N: "N", NE: "NE", E: "E", SE: "SE", S: "S", SW: "SO", W: "O", NW: "NO" };
export const frenchAspect = (aspect: Aspect) => FRENCH_LETTERS[aspect];
export const aspectWord = (aspect: Aspect) => ASPECT_WORDS[aspect];

export type WeatherInput = {
  /** Instant de la demande, en millisecondes. */
  askedAt: number;
  point: string;
  timezone: string;
  /** Dernier calcul de chaque modèle, en secondes Unix, ou `null` si inconnu. */
  runs: Array<{ name: string; initialised: number | null }>;
  passage: { status: "ok"; shown: number; total: number } | { status: "no-date" | "no-start" | "several-days" };
  stale: boolean;
};

export type WebcamsInput =
  | { step: "not-loaded" }
  | { step: "failed" }
  | { step: "outside" }
  | { step: "busy" }
  | { step: "found"; count: number; total: number; receivedAt: number; latestImage: number | null };

export type SynthesisInput = {
  gpx: ParsedGpx;
  now: number;
  /** Un fournisseur éteint ou sans clé : sa rubrique n'existe pas. */
  available: { weather: boolean; webcams: boolean };
  weather: WeatherInput | null;
  avalanche: {
    entries: AvalancheEntry[]; withoutBulletin: string[]; unreachable: string[]; frenchMassifMissing: boolean;
    /** Les zones gardées sous la trace (étape Conditions) : une phrase et son état chacune. */
    zones?: { text: string; standing: ZoneStanding }[];
  };
  aspects: { status: "unknown" | "failed" } | { status: "ok"; aspects: Aspect[]; at: number };
  huts: KeptHut[];
  webcams: WebcamsInput;
  toVerify: string[];
};

export type SynthesisState = "known" | "not-loaded" | "none" | "expired" | "link";
export type SynthesisLine = {
  id: "weather" | "avalanche" | "huts" | "webcams" | "stories";
  title: string;
  state: SynthesisState;
  facts: string[];
  source: string;
  link: { href: string; label: string } | null;
};
export type Synthesis = { lines: SynthesisLine[]; unknown: string[]; toVerify: string[] };

const moment = (value: number, timeZone: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone, weekday: "short", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value);
const deviceMoment = (value: number) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(value);
const dayOf = (value: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T00:00:00Z`));

function weatherLine(weather: WeatherInput | null): SynthesisLine {
  const t = synthesisTexts.weather;
  const base = { id: "weather" as const, title: t.title, source: t.source, link: null };
  if (!weather) return { ...base, state: "not-loaded", facts: [synthesisTexts.notLoaded] };
  const runs = weather.runs.filter((run) => run.initialised !== null);
  return {
    ...base,
    state: weather.stale ? "expired" : "known",
    facts: [
      t.point(weather.point, moment(weather.askedAt, weather.timezone)),
      runs.length ? t.runs(runs.map((run) => `${run.name} le ${moment(run.initialised! * 1000, weather.timezone)}`).join(" ; ")) : t.noRun,
      weather.passage.status === "ok" ? t.passage(weather.passage.shown, weather.passage.total) : t[weather.passage.status],
      ...(weather.stale ? [t.stale] : []),
    ],
  };
}

function avalancheLine(input: SynthesisInput): SynthesisLine {
  const t = synthesisTexts.avalanche;
  const { entries, withoutBulletin, unreachable, frenchMassifMissing, zones = [] } = input.avalanche;
  const asked = withoutBulletin.length > 0 || unreachable.length > 0;
  const facts: string[] = [];
  for (const entry of entries) {
    facts.push(t.line(entry.source, entry.area));
    if (entry.state === "expire") {
      facts.push(t.expired(moment(entry.validTo, entry.timeZone)));
      continue;
    }
    if (entry.state === "a-venir") facts.push(t.upcoming);
    facts.push(...entry.levels);
    facts.push(entry.publishedAt === null ? t.noPublished : t.published(moment(entry.publishedAt, entry.timeZone)));
    facts.push(t.valid(entry.validFrom === null ? null : moment(entry.validFrom, entry.timeZone), moment(entry.validTo, entry.timeZone)));
    facts.push(t.cited(t.elevations, entry.elevations), t.cited(t.aspects, entry.aspects));
  }
  for (const source of withoutBulletin) facts.push(t.none(source));
  for (const source of unreachable) facts.push(t.unreachable(source));
  if (frenchMassifMissing) facts.push(t.noFrance);

  const altitudes = trackAltitudes(input.gpx);
  facts.push(altitudes ? t.track(altitudes.min, altitudes.max, fromRelief(input.gpx, computeStats(input.gpx.segments))) : t.trackNoElevation);
  const { aspects } = input;
  if (aspects.status === "ok") {
    const at = `calculé le ${deviceMoment(aspects.at)}`;
    facts.push(aspects.aspects.length ? t.trackAspects(aspects.aspects.map(frenchAspect), at, ASPECT_MIN_SLOPE) : t.trackAspectsNone(at, ASPECT_MIN_SLOPE));
    facts.push(t.aboveTrack);
  } else {
    facts.push(aspects.status === "failed" ? t.trackAspectsFailed : t.trackAspectsUnknown);
  }
  if (isDrawn("", input.gpx)) facts.push(t.drawn);
  if (entries.length > 0 || asked) facts.push(t.startOnly);
  if (entries.some((entry) => entry.state === "valable")) facts.push(t.cross);

  facts.push(...zones.map((zone) => zone.text));
  const zoneState: SynthesisState = zones.some((zone) => zone.standing === "current") ? "known" : zones.some((zone) => zone.standing === "old") ? "expired" : "none";
  const state: SynthesisState = entries.length === 0 ? (zones.length ? zoneState : asked ? "none" : "not-loaded") : entries.every((entry) => entry.state === "expire") ? "expired" : "known";
  if (state === "not-loaded") facts.unshift(synthesisTexts.notLoaded);
  return { id: "avalanche", title: t.title, state, facts, source: t.source, link: null };
}

function hutsLine(huts: KeptHut[]): SynthesisLine {
  const t = synthesisTexts.huts;
  const present = hutSources(huts);
  const source = [present.refuges && t.source.refuges, present.catalogue && t.source.catalogue].filter(Boolean).join(" ; ") || t.source.none;
  const base = { id: "huts" as const, title: t.title, source, link: null };
  if (huts.length === 0) return { ...base, state: "none", facts: [t.none] };
  const line = (hut: KeptHut) => (typeof hut.id === "number" ? t.one(hut.name, dayOf(hut.keptOn), hut.state) : t.fromCatalogue(hut.name, dayOf(hut.keptOn)));
  return { ...base, state: "known", facts: [t.count(huts.length), ...huts.map(line), t.check] };
}

function webcamsLine(webcams: WebcamsInput): SynthesisLine {
  const t = synthesisTexts.webcams;
  const base = { id: "webcams" as const, title: t.title, source: t.source };
  if (webcams.step === "not-loaded") return { ...base, state: "not-loaded", facts: [synthesisTexts.notLoaded], link: null };
  if (webcams.step === "failed") return { ...base, state: "none", facts: [t.failed], link: null };
  if (webcams.step === "busy") return { ...base, state: "none", facts: [t.busy], link: null };
  if (webcams.step === "outside") return { ...base, state: "none", facts: [t.outside], link: null };
  if (webcams.count === 0) return { ...base, state: "none", facts: [t.zero(deviceMoment(webcams.receivedAt))], link: null };
  return {
    ...base,
    state: "known",
    facts: [t.found(webcams.count, webcams.total, deviceMoment(webcams.receivedAt)), webcams.latestImage === null ? t.lastUnknown : t.last(deviceMoment(webcams.latestImage))],
    link: null,
  };
}

const C2C = "https://www.camptocamp.org";

function storiesLine(gpx: ParsedGpx): SynthesisLine {
  const t = synthesisTexts.stories;
  const origin = gpx.origin;
  const base = { id: "stories" as const, title: t.title, state: "link" as const, source: t.source };
  if (origin?.source === "c2c") return { ...base, facts: [t.note], link: { href: `${C2C}/routes/${origin.id}`, label: t.linkC2c(origin.name) } };
  return { ...base, facts: [t.note, t.noteSearch], link: { href: `${C2C}/outings`, label: t.linkSearch } };
}

export function buildSynthesis(input: SynthesisInput): Synthesis {
  const lines: SynthesisLine[] = [
    ...(input.available.weather ? [weatherLine(input.weather)] : []),
    avalancheLine(input),
    hutsLine(input.huts),
    ...(input.available.webcams ? [webcamsLine(input.webcams)] : []),
    storiesLine(input.gpx),
  ];
  return { lines, unknown: [...synthesisTexts.unknown], toVerify: input.toVerify };
}
